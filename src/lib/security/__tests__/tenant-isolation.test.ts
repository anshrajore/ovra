import { describe, expect, it, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import { credentialBroker, redactSecrets } from "../credential-broker";
import { redactPII, classifyPII } from "../dpdp";
import { hasRequiredRole } from "../auth-guard";

// Mock Supabase server client to simulate Org A vs Org B sessions
let mockUser: any = null;
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: mockUser },
        error: mockUser ? null : new Error("No session"),
      }),
    },
  }),
}));

import { GET as getCredentials, POST as postCredentials } from "@/app/api/v1/credentials/route";
import { GET as getWorkflows, POST as postWorkflows } from "@/app/api/v1/workflows/route";
import { POST as postExecution } from "@/app/api/v1/executions/route";

describe("Phase 4: Cross-Tenant Isolation, RBAC, Envelope Encryption & DPDP", () => {
  beforeEach(() => {
    mockUser = null;
  });

  it("rejects unauthenticated requests with 401 across credentials, workflows, and executions", async () => {
    const r1 = await getCredentials(new Request("http://localhost/api/v1/credentials?workspaceId=ws_org_b"));
    expect(r1.status).toBe(401);

    const r2 = await getWorkflows(new Request("http://localhost/api/v1/workflows?workspaceId=ws_org_b"));
    expect(r2.status).toBe(401);

    const r3 = await postExecution(
      new Request("http://localhost/api/v1/executions", {
        method: "POST",
        body: JSON.stringify({ workflowId: "wf_1", workspaceId: "ws_org_b" }),
      })
    );
    expect(r3.status).toBe(401);
  });

  it("denies Org A user from reading/modifying/executing anything in Org B (403)", async () => {
    mockUser = {
      id: "usr_org_a",
      email: "alice@orga.in",
      app_metadata: { org_id: "org_a", workspace_id: "ws_org_a", role: "owner" },
    };

    const credRes = await getCredentials(
      new Request("http://localhost/api/v1/credentials?workspaceId=ws_org_b")
    );
    expect(credRes.status).toBe(403);

    const wfRes = await postWorkflows(
      new Request("http://localhost/api/v1/workflows", {
        method: "POST",
        body: JSON.stringify({ name: "Hijack", workspaceId: "ws_org_b" }),
      })
    );
    expect(wfRes.status).toBe(403);

    const execRes = await postExecution(
      new Request("http://localhost/api/v1/executions", {
        method: "POST",
        body: JSON.stringify({ workflowId: "wf_b", workspaceId: "ws_org_b" }),
      })
    );
    expect(execRes.status).toBe(403);
  });

  it("enforces RBAC role hierarchy (viewer cannot write credentials)", async () => {
    expect(hasRequiredRole("owner", "admin")).toBe(true);
    expect(hasRequiredRole("viewer", "editor")).toBe(false);

    mockUser = {
      id: "usr_viewer",
      email: "viewer@orga.in",
      app_metadata: { org_id: "org_a", workspace_id: "ws_org_a", role: "viewer" },
    };

    const res = await postCredentials(
      new Request("http://localhost/api/v1/credentials", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "ws_org_a",
          connectorId: "slack",
          accountLabel: "Bot",
          authType: "api_key",
          secret: { token: "xoxb-secret-12345" },
        }),
      })
    );
    expect(res.status).toBe(403);
  });

  it("encrypts credentials with per-DEK AES-256-GCM, rotates KEK, and redacts secrets + DPDP PII", async () => {
    const enc = await credentialBroker.encryptSecret(
      { apiKey: "rzp_live_secret_987654" },
      { workspaceId: "ws_org_a" }
    );
    expect(enc.ciphertext).not.toContain("rzp_live_secret_987654");
    expect(enc.maskedKey).toBe("rzp_...7654");

    const decrypted = credentialBroker.decryptEnvelope(enc.ciphertext);
    expect(decrypted.apiKey).toBe("rzp_live_secret_987654");

    const rotated = credentialBroker.rotateEnvelopeKek(
      enc.ciphertext,
      "new-rotated-kek-32-chars-minimum!",
      2
    );
    expect(JSON.parse(rotated).version).toBe(2);

    const redacted = redactSecrets({ authorization: "Bearer my_tok", token: "xoxb-12345" }) as any;
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.token).toBe("[REDACTED]");

    expect(classifyPII("Contact +91 9820112345 or aarav@ovra.in PAN ABCDE1234F")).toEqual(
      expect.arrayContaining(["EMAIL", "PHONE_IN", "PAN"])
    );
    const piiClean = redactPII({ email: "aarav@ovra.in", note: "PAN ABCDE1234F" }) as any;
    expect(piiClean.email).toBe("[PII_REDACTED]");
    expect(piiClean.note).toContain("[PAN_REDACTED]");
  });

  it("verifies PostgreSQL RLS SQL migrations enforce tenant isolation & app.current_tenant_id", () => {
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "src/lib/db/migrations/0001_ovra_rls_policies.sql"),
      "utf8"
    );
    const gucSql = fs.readFileSync(
      path.join(process.cwd(), "src/lib/db/migrations/0002_tenant_guc_and_dpdp.sql"),
      "utf8"
    );

    expect(rlsSql).toContain("ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;");
    expect(rlsSql).toContain("ALTER TABLE public.credential_connections ENABLE ROW LEVEL SECURITY;");
    expect(rlsSql).toContain("ALTER TABLE public.executions ENABLE ROW LEVEL SECURITY;");
    expect(gucSql).toContain("current_setting('app.current_tenant_id', true)");
  });
});
