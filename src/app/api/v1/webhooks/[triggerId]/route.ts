import { NextResponse } from "next/server";
import { defaultExecutionProvider } from "@/lib/simulator/engine";
import { initialWorkflow } from "@/lib/data/initial-workflow";
import {
  isTimestampWithinReplayWindow,
  verifyWebhookSignature,
  type WebhookProviderType,
} from "@/lib/security/webhook-verify";
import { globalRateLimiter } from "@/lib/security/rate-limit";
import { globalIdempotencyStore } from "@/lib/engine/v2/idempotency";

const MAX_WEBHOOK_BYTES = 1024 * 1024; // 1 MiB

export async function POST(
  request: Request,
  { params }: { params: Promise<{ triggerId: string }> }
) {
  try {
    const { triggerId } = await params;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

    // 1. Per-IP and Per-Webhook 429 rate limiting
    const rate = globalRateLimiter.check(`wh:${triggerId}:${ip}`, 120, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { accepted: false, error: "Rate limit exceeded" },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    // 2. 413 Payload Too Large guard
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
      return NextResponse.json(
        { accepted: false, error: "Payload exceeds 1 MiB limit" },
        { status: 413 }
      );
    }

    // 3. Replay window protection
    const tsHeader = request.headers.get("x-webhook-timestamp");
    if (!isTimestampWithinReplayWindow(tsHeader, 300)) {
      return NextResponse.json(
        { accepted: false, error: "Webhook timestamp outside replay window" },
        { status: 401 }
      );
    }

    // 4. Signature verification when webhook secret is configured
    const secret = process.env.OVRA_WEBHOOK_SECRET || "";
    const provider: WebhookProviderType = request.headers.has("x-razorpay-signature")
      ? "razorpay"
      : request.headers.has("x-hub-signature-256")
      ? "whatsapp"
      : "ovra_hmac";

    if (secret) {
      const valid = verifyWebhookSignature(provider, rawBody, request.headers, secret);
      if (!valid) {
        return NextResponse.json(
          { accepted: false, error: "Invalid webhook signature" },
          { status: 401 }
        );
      }
    }

    let body: Record<string, unknown> = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json(
        { accepted: false, error: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    // 5. Idempotency key deduplication
    const idemKey =
      request.headers.get("x-idempotency-key") ||
      request.headers.get("x-razorpay-event-id");
    const candidateExecId = `exec_${Date.now()}`;
    if (idemKey) {
      const claim = globalIdempotencyStore.checkAndClaim(`${triggerId}:${idemKey}`, candidateExecId);
      if (claim.duplicate) {
        return NextResponse.json(
          {
            accepted: true,
            duplicate: true,
            triggerId,
            executionId: claim.existingExecutionId,
            status: "DEDUPLICATED",
          },
          { status: 200 }
        );
      }
    }

    const execution = await defaultExecutionProvider.startExecution({
      workflowId: initialWorkflow.id,
      workflowVersionId: "v1",
      triggerType: "webhook",
      triggerPayload: body,
      workspaceId: "ws_team_workspace",
      organizationId: "org_default",
    });

    return NextResponse.json(
      {
        accepted: true,
        triggerId,
        executionId: execution.executionId,
        status: "QUEUED",
        receivedAt: new Date().toISOString(),
      },
      { status: 202 }
    );
  } catch {
    return NextResponse.json(
      { accepted: false, error: "Internal webhook dispatch error" },
      { status: 500 }
    );
  }
}
