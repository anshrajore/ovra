import crypto from "crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, withTenantContext } from "@/lib/db";
import { webhookEndpoints, workflows, workflowVersions } from "@/lib/db/schema";
import { durableQueue } from "@/lib/engine/v2/durable-queue";

const MAX_WEBHOOK_BYTES = 512 * 1024; // 512 KiB

function verifyHmacSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const cleanSig = signatureHeader.replace(/^sha256=/i, "").trim();
  if (cleanSig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(cleanSig), Buffer.from(expected));
}

async function handleWebhook(
  request: Request,
  { params }: { params: Promise<{ triggerId: string }> }
) {
  const { triggerId } = await params;
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { success: false, error: "Payload Too Large (max 512 KiB)" },
      { status: 413 }
    );
  }

  let parsedPayload: Record<string, unknown> = {};
  try {
    parsedPayload = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
  } catch {
    parsedPayload = { rawBody };
  }

  if (!db) {
    return NextResponse.json(
      { success: false, error: "Database required to resolve production webhook triggers" },
      { status: 503 }
    );
  }

  const endpointRows = await db
    .select()
    .from(webhookEndpoints)
    .where(and(eq(webhookEndpoints.id, triggerId as any), eq(webhookEndpoints.isActive, true)))
    .limit(1)
    .catch(() => []);

  if (!endpointRows.length) {
    return NextResponse.json(
      { success: false, error: "Active webhook endpoint not found" },
      { status: 404 }
    );
  }

  const endpoint = endpointRows[0];
  const secret = process.env.OVRA_WEBHOOK_SECRET || "";
  if (secret) {
    const sig = request.headers.get("x-ovra-signature") || request.headers.get("x-hub-signature-256");
    if (!verifyHmacSignature(rawBody, sig, secret)) {
      return NextResponse.json({ success: false, error: "Invalid webhook signature" }, { status: 401 });
    }
  }

  const resolved = await withTenantContext(endpoint.workspaceId, async (tx: any) => {
    if (!tx) return null;
    const wfRows = await tx
      .select()
      .from(workflows)
      .where(
        and(
          eq(workflows.id, endpoint.workflowId),
          eq(workflows.workspaceId, endpoint.workspaceId),
          eq(workflows.status, "active")
        )
      )
      .limit(1);
    if (!wfRows.length) return null;

    const verRows = await tx
      .select()
      .from(workflowVersions)
      .where(and(eq(workflowVersions.workflowId, wfRows[0].id), eq(workflowVersions.isPublished, true)))
      .orderBy(desc(workflowVersions.versionNumber))
      .limit(1);
    if (!verRows.length) return null;
    return { workflowId: wfRows[0].id, versionNumber: verRows[0].versionNumber };
  });

  if (!resolved) {
    return NextResponse.json(
      { success: false, error: "No active published workflow bound to this webhook" },
      { status: 404 }
    );
  }

  const deliveryId =
    request.headers.get("x-ovra-delivery-id") ||
    request.headers.get("x-request-id") ||
    crypto.createHash("sha256").update(`${triggerId}:${rawBody}`).digest("hex").slice(0, 24);

  const executionId = crypto.randomUUID();
  const { job, deduplicated } = await durableQueue.enqueue({
    workspaceId: endpoint.workspaceId,
    executionId,
    workflowId: resolved.workflowId,
    workflowVersion: resolved.versionNumber,
    idempotencyKey: `webhook:${triggerId}:${deliveryId}`,
    mode: "webhook",
    payload: {
      headers: Object.fromEntries(request.headers.entries()),
      body: parsedPayload,
      triggerId,
    },
  });

  return NextResponse.json({
    success: true,
    queued: true,
    deduplicated,
    executionId: job.executionId,
    jobId: job.id,
  });
}

export const POST = handleWebhook;
export const GET = handleWebhook;
