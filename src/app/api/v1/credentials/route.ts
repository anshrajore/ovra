import { NextResponse } from "next/server";
import { z } from "zod";
import { credentialBroker } from "@/lib/security/credential-broker";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { credentialConnections } from "@/lib/db/schema";
import { eq, and, isNull } from "drizzle-orm";

const CreateCredentialSchema = z.object({
  workspaceId: z.string().min(1),
  connectorId: z.string().min(1),
  accountLabel: z.string().min(1).max(120),
  authType: z.enum(["oauth2", "api_key", "bearer", "basic"]).default("api_key"),
  secret: z
    .record(z.string(), z.string())
    .refine((s) => Object.keys(s).length > 0, "Secret payload cannot be empty"),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;

  const auth = await requireSessionContext(request, {
    minRole: "operator",
    requestedWorkspaceId,
  });
  if (!auth.ok) return auth.response;

  try {
    const rows = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
      if (!tx) return [];
      return await tx
        .select({
          id: credentialConnections.id,
          connectorId: credentialConnections.connectorId,
          accountLabel: credentialConnections.accountLabel,
          authType: credentialConnections.authType,
          maskedKey: credentialConnections.maskedKey,
          createdAt: credentialConnections.createdAt,
          lastTestedAt: credentialConnections.lastTestedAt,
          expiresAt: credentialConnections.expiresAt,
        })
        .from(credentialConnections)
        .where(
          and(
            eq(credentialConnections.workspaceId, auth.ctx.workspaceId as any),
            isNull(credentialConnections.revokedAt)
          )
        );
    });

    return NextResponse.json({ success: true, data: rows });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to fetch credentials" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreateCredentialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid credential payload" },
        { status: 400 }
      );
    }

    const auth = await requireSessionContext(request, {
      minRole: "editor",
      requestedWorkspaceId: parsed.data.workspaceId,
    });
    if (!auth.ok) return auth.response;

    const { id, maskedKey } = await credentialBroker.storeCredential({
      workspaceId: auth.ctx.workspaceId,
      connectorId: parsed.data.connectorId,
      accountLabel: parsed.data.accountLabel,
      authType: parsed.data.authType,
      secret: parsed.data.secret,
      userId: auth.ctx.userId,
    });

    // Never return plaintext secret to client after save
    return NextResponse.json(
      {
        success: true,
        data: {
          id,
          connectorId: parsed.data.connectorId,
          accountLabel: parsed.data.accountLabel,
          authType: parsed.data.authType,
          maskedKey,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to store credential" },
      { status: 500 }
    );
  }
}
