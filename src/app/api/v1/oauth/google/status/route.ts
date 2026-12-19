import { NextResponse } from "next/server";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { credentialConnections } from "@/lib/db/schema";
import { and, eq, isNull } from "drizzle-orm";

/**
 * Returns live Google Workspace OAuth2 connection status (never returns tokens).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "viewer", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const workspaceId = auth.ctx.workspaceId;
  const oauthConfigured = Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET
  );

  try {
    const rows = await withTenantContext(workspaceId, async (tx: any) => {
      if (!tx) return [];
      return await tx
        .select({
          id: credentialConnections.id,
          accountLabel: credentialConnections.accountLabel,
          maskedKey: credentialConnections.maskedKey,
          expiresAt: credentialConnections.expiresAt,
          lastTestedAt: credentialConnections.lastTestedAt,
        })
        .from(credentialConnections)
        .where(
          and(
            eq(credentialConnections.workspaceId, workspaceId as any),
            eq(credentialConnections.connectorId, "googleOAuth2Api"),
            isNull(credentialConnections.revokedAt)
          )
        );
    });

    return NextResponse.json({
      success: true,
      oauthConfigured,
      connected: rows.length > 0,
      connections: rows,
    });
  } catch {
    return NextResponse.json({
      success: true,
      oauthConfigured,
      connected: false,
      connections: [],
    });
  }
}
