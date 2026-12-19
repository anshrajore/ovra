import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { credentialBroker } from "@/lib/security/credential-broker";

const DisconnectSchema = z.object({
  credentialId: z.string().min(1),
  workspaceId: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = DisconnectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }

  const auth = await requireSessionContext(request, {
    minRole: "admin",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  const ok = await credentialBroker.revokeCredential(
    parsed.data.credentialId,
    auth.ctx.workspaceId
  );

  return NextResponse.json({ success: ok, revokedAt: new Date().toISOString() });
}
