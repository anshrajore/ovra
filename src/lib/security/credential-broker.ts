/**
 * OVRA Enterprise Credential Broker
 * Provides AES-256-GCM Envelope Encryption, Scoped Ephemeral Leases,
 * Key Rotation, and Audit Logging.
 */

import crypto from "crypto";
import { CredentialLease, CredentialProvider } from "../providers/credential";
import { db, withTenantContext } from "../db";
import { credentialConnections, credentialAudit } from "../db/schema";
import { eq, and, isNull } from "drizzle-orm";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96-bit standard for GCM
const TAG_LENGTH = 16; // 128-bit auth tag

interface EncryptedEnvelope {
  version: number;
  encryptedDek: string; // DEK encrypted with KEK
  dekIv: string;
  dekTag: string;
  iv: string; // IV for payload
  tag: string; // Tag for payload
  ciphertext: string; // Payload encrypted with DEK
}

class CredentialBrokerImpl implements CredentialProvider {
  private kekVersion = 1;
  private refreshLocks = new Map<string, Promise<Record<string, string>>>();
  // Local in-memory fallback store for offline/dev/test modes
  private memoryVault = new Map<string, {
    credentialId: string;
    workspaceId: string;
    connectorId: string;
    accountLabel: string;
    authType: string;
    maskedKey: string;
    envelope: EncryptedEnvelope;
    expiresAt?: string;
    revokedAt?: string;
  }>();

  /**
   * Derive the Key Encryption Key (KEK) from environment.
   * Fails fast in production if OVRA_CREDENTIAL_KEK is not configured.
   */
  private getKek(overrideRaw?: string): Buffer {
    const raw =
      overrideRaw ||
      process.env.OVRA_CREDENTIAL_KEK ||
      (process.env.NODE_ENV !== "production" ? "ovra-dev-only-ephemeral-kek-32b!" : "");

    if (!raw) {
      throw new Error("SECURITY_CONFIG_ERROR: OVRA_CREDENTIAL_KEK must be configured in production.");
    }
    return crypto.createHash("sha256").update(raw).digest();
  }

  /**
   * Envelope encrypt secret data:
   * 1. Generate random 256-bit DEK
   * 2. Encrypt plaintext secret with DEK using AES-256-GCM
   * 3. Encrypt DEK with KEK using AES-256-GCM
   */
  public async encryptSecret(
    secret: Record<string, string>,
    metadata: { organizationId?: string; workspaceId: string }
  ): Promise<{ ciphertext: string; dekCiphertext: string; maskedKey: string }> {
    const kek = this.getKek();

    // 1. Generate DEK & DEK IV
    const dek = crypto.randomBytes(32);
    const dekIv = crypto.randomBytes(IV_LENGTH);

    const dekCipher = crypto.createCipheriv(ALGORITHM, kek, dekIv);
    const encryptedDek = Buffer.concat([dekCipher.update(dek), dekCipher.final()]);
    const dekTag = dekCipher.getAuthTag();

    // 2. Encrypt secret with DEK
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, dek, iv);
    const plaintext = Buffer.from(JSON.stringify(secret), "utf8");
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();

    const envelope: EncryptedEnvelope = {
      version: this.kekVersion,
      encryptedDek: encryptedDek.toString("hex"),
      dekIv: dekIv.toString("hex"),
      dekTag: dekTag.toString("hex"),
      iv: iv.toString("hex"),
      tag: tag.toString("hex"),
      ciphertext: ciphertext.toString("hex"),
    };

    // Calculate a safe masked key display (e.g., "sk-live-...9A2F")
    const primaryValue = Object.values(secret)[0] || "";
    const maskedKey = primaryValue.length > 8
      ? `${primaryValue.slice(0, 4)}...${primaryValue.slice(-4)}`
      : "••••••••";

    return {
      ciphertext: JSON.stringify(envelope),
      dekCiphertext: envelope.encryptedDek,
      maskedKey,
    };
  }

  /**
   * Decrypt envelope ciphertext back to plaintext secret
   */
  public decryptEnvelope(envelopeJson: string): Record<string, string> {
    const kek = this.getKek();
    const envelope: EncryptedEnvelope = JSON.parse(envelopeJson);

    // 1. Decrypt DEK using KEK
    const dekDecipher = crypto.createDecipheriv(
      ALGORITHM,
      kek,
      Buffer.from(envelope.dekIv, "hex")
    );
    dekDecipher.setAuthTag(Buffer.from(envelope.dekTag, "hex"));
    const dek = Buffer.concat([
      dekDecipher.update(Buffer.from(envelope.encryptedDek, "hex")),
      dekDecipher.final(),
    ]);

    // 2. Decrypt secret payload using DEK
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      dek,
      Buffer.from(envelope.iv, "hex")
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, "hex"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "hex")),
      decipher.final(),
    ]);

    return JSON.parse(plaintext.toString("utf8"));
  }

  /**
   * Acquire an ephemeral, scoped credential lease with audit trail
   */
  public async acquireLease(
    credentialId: string,
    context: {
      executionId?: string;
      nodeId?: string;
      workspaceId?: string;
      connectorId?: string;
      userId?: string;
    }
  ): Promise<CredentialLease> {
    if (!context.workspaceId) {
      throw new Error("CREDENTIAL_ACCESS_DENIED: workspaceId is required to lease credentials.");
    }

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15-minute lease
    let decryptedData: Record<string, string> = {};

    // 1. Check in-memory vault first (strictly scoped by workspaceId & connectorId)
    const mem = this.memoryVault.get(credentialId);
    if (mem) {
      if (mem.workspaceId !== context.workspaceId) {
        throw new Error(`CREDENTIAL_ACCESS_DENIED: Credential ${credentialId} does not belong to workspace.`);
      }
      if (context.connectorId && mem.connectorId !== context.connectorId) {
        throw new Error(`CREDENTIAL_CONNECTOR_MISMATCH: Expected ${context.connectorId}, got ${mem.connectorId}.`);
      }
      if (mem.revokedAt) {
        throw new Error(`Credential ${credentialId} has been revoked.`);
      }
      decryptedData = this.decryptEnvelope(JSON.stringify(mem.envelope));
    } else {
      // 2. Query from database (fail closed on missing DB, missing record, or decryption failure)
      if (!db) {
        throw new Error(`Credential ${credentialId} not found in workspace ${context.workspaceId}.`);
      }

      const rows = await db
        .select()
        .from(credentialConnections)
        .where(
          and(
            eq(credentialConnections.id, credentialId as any),
            eq(credentialConnections.workspaceId, context.workspaceId as any),
            isNull(credentialConnections.revokedAt)
          )
        )
        .limit(1);

      if (!rows.length) {
        throw new Error(`Credential ${credentialId} not found, revoked, or belongs to another workspace.`);
      }

      const cred = rows[0];
      if (context.connectorId && cred.connectorId !== context.connectorId) {
        throw new Error(`CREDENTIAL_CONNECTOR_MISMATCH: Expected ${context.connectorId}, got ${cred.connectorId}.`);
      }

      decryptedData = this.decryptEnvelope(cred.encryptedPayload);

      // Record audit trail in database
      await db.insert(credentialAudit).values({
        workspaceId: cred.workspaceId,
        credentialId: cred.id,
        action: "leased",
        executionId: context.executionId as any,
        nodeId: context.nodeId,
        accessedBy: context.userId as any,
      });
    }

    return {
      credentialId,
      decryptedData,
      expiresAt,
    };
  }

  /**
   * Store a new credential connection securely
   */
  public async storeCredential(params: {
    id?: string;
    workspaceId: string;
    connectorId: string;
    accountLabel: string;
    authType: string;
    secret: Record<string, string>;
    userId?: string;
  }): Promise<{ id: string; maskedKey: string }> {
    const credId = params.id || crypto.randomUUID();
    const { ciphertext, maskedKey } = await this.encryptSecret(params.secret, {
      workspaceId: params.workspaceId,
    });

    // Save to memory cache
    this.memoryVault.set(credId, {
      credentialId: credId,
      workspaceId: params.workspaceId,
      connectorId: params.connectorId,
      accountLabel: params.accountLabel,
      authType: params.authType,
      maskedKey,
      envelope: JSON.parse(ciphertext),
    });

    // Save to DB (fail closed in production or whenever DB write fails)
    if (!db && process.env.NODE_ENV === "production") {
      this.memoryVault.delete(credId);
      throw new Error("CREDENTIAL_STORAGE_ERROR: Durable database is required to store credentials in production.");
    }

    if (db) {
      try {
        await db.insert(credentialConnections).values({
          id: credId as any,
          workspaceId: params.workspaceId as any,
          connectorId: params.connectorId,
          accountLabel: params.accountLabel,
          authType: params.authType,
          maskedKey,
          encryptedPayload: ciphertext,
          encryptionKeyVersion: this.kekVersion,
          createdById: params.userId as any,
        });

        await db.insert(credentialAudit).values({
          workspaceId: params.workspaceId as any,
          credentialId: credId as any,
          action: "created",
          accessedBy: params.userId as any,
        });
      } catch (e: any) {
        this.memoryVault.delete(credId);
        throw new Error(`CREDENTIAL_STORAGE_ERROR: Failed to persist credential: ${e?.message || "unknown error"}`);
      }
    }

    return { id: credId, maskedKey };
  }

  /**
   * Revoke an active credential
   */
  public async revokeCredential(credentialId: string, workspaceId: string): Promise<boolean> {
    const mem = this.memoryVault.get(credentialId);
    if (mem) {
      mem.revokedAt = new Date().toISOString();
    }

    try {
      if (db) {
        await db
          .update(credentialConnections)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(credentialConnections.id, credentialId as any),
              eq(credentialConnections.workspaceId, workspaceId as any)
            )
          );
      }
      return true;
    } catch {
      return Boolean(mem);
    }
  }

  /**
   * Re-wrap DEK under a rotated KEK without re-encrypting the secret payload.
   */
  public rotateEnvelopeKek(
    envelopeJson: string,
    newKekRaw: string,
    newVersion: number
  ): string {
    const oldKek = this.getKek();
    const newKek = this.getKek(newKekRaw);
    const envelope: EncryptedEnvelope = JSON.parse(envelopeJson);

    const dekDecipher = crypto.createDecipheriv(ALGORITHM, oldKek, Buffer.from(envelope.dekIv, "hex"));
    dekDecipher.setAuthTag(Buffer.from(envelope.dekTag, "hex"));
    const dek = Buffer.concat([
      dekDecipher.update(Buffer.from(envelope.encryptedDek, "hex")),
      dekDecipher.final(),
    ]);

    const newDekIv = crypto.randomBytes(IV_LENGTH);
    const dekCipher = crypto.createCipheriv(ALGORITHM, newKek, newDekIv);
    const newEncryptedDek = Buffer.concat([dekCipher.update(dek), dekCipher.final()]);

    const rotated: EncryptedEnvelope = {
      ...envelope,
      version: newVersion,
      encryptedDek: newEncryptedDek.toString("hex"),
      dekIv: newDekIv.toString("hex"),
      dekTag: dekCipher.getAuthTag().toString("hex"),
    };
    return JSON.stringify(rotated);
  }

  /**
   * Single-flight OAuth2 token refresh with per-credential mutex locking.
   */
  public async refreshOAuthWithLock(
    credentialId: string,
    refresher: () => Promise<Record<string, string>>
  ): Promise<Record<string, string>> {
    const inflight = this.refreshLocks.get(credentialId);
    if (inflight) return inflight;

    const task = refresher().finally(() => {
      this.refreshLocks.delete(credentialId);
    });
    this.refreshLocks.set(credentialId, task);
    return task;
  }
}

export function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
      .replace(/(xoxb-|sk-live-|sk_test_|AIza)[A-Za-z0-9_-]+/g, "[REDACTED]");
  }
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (/secret|token|password|apiKey|authorization|dek|ciphertext/i.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return value;
}

export const credentialBroker = new CredentialBrokerImpl();
