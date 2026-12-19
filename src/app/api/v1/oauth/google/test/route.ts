import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { credentialBroker } from "@/lib/security/credential-broker";
import { safeFetch } from "@/lib/runtime/http-transport";

const TestSchema = z.object({
  credentialId: z.string().min(1),
  workspaceId: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = TestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }

  const auth = await requireSessionContext(request, {
    minRole: "operator",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  try {
    const lease = await credentialBroker.acquireLease(parsed.data.credentialId, {
      workspaceId: auth.ctx.workspaceId,
      userId: auth.ctx.userId,
    });
    const accessToken = lease.decryptedData.accessToken || lease.decryptedData.access_token;
    if (!accessToken) {
      return NextResponse.json({ success: false, error: "Missing access token" }, { status: 400 });
    }

    const res = await safeFetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      timeoutMs: 8000,
    });

    const profile = (res.data || {}) as { email?: string; name?: string };
    return NextResponse.json({
      success: true,
      email: profile.email,
      name: profile.name,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Google Workspace token test failed" },
      { status: 502 }
    );
  }
}
