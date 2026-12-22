import { NextResponse } from "next/server";
import { requireSessionContext } from "@/lib/security/auth-guard";

/**
 * Test Webhook URL endpoint (`/api/v1/webhooks/test/[triggerId]`).
 * Requires an authenticated session and echoes captured test payload without triggering live production side effects.
 */
async function handleTestWebhook(
  request: Request,
  { params }: { params: Promise<{ triggerId: string }> }
) {
  const { triggerId } = await params;
  const auth = await requireSessionContext(request, { minRole: "operator" });
  if (!auth.ok) return auth.response;

  const rawBody = await request.text();
  let body: unknown = {};
  try {
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    body = rawBody;
  }

  return NextResponse.json({
    success: true,
    mode: "test_webhook",
    triggerId,
    workspaceId: auth.ctx.workspaceId,
    receivedAt: new Date().toISOString(),
    payload: body,
  });
}

export const POST = handleTestWebhook;
export const GET = handleTestWebhook;
