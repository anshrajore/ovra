import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import {
  cancelExecution,
  getAuthoritativeExecution,
  orchestrateExecution,
  type ExecutionMode,
} from "@/lib/engine/v2/orchestrator";

const StartExecutionSchema = z.object({
  workflowId: z.string().min(1),
  workspaceId: z.string().optional(),
  triggerType: z.enum(["manual", "webhook", "schedule"]).default("manual"),
  executionMode: z
    .enum(["canvas_test", "published", "api_trigger", "webhook", "scheduled", "testlab"])
    .optional(),
  asyncQueue: z.boolean().optional(),
  idempotencyKey: z.string().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  workflow: z.any().optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = StartExecutionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid execution payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "operator",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  const mode: ExecutionMode =
    parsed.data.executionMode ||
    (parsed.data.triggerType === "webhook"
      ? "webhook"
      : parsed.data.triggerType === "schedule"
      ? "scheduled"
      : parsed.data.workflow
      ? "canvas_test"
      : "published");

  try {
    const out = await orchestrateExecution({
      workspaceId: auth.ctx.workspaceId,
      userId: auth.ctx.userId,
      mode,
      workflowId: parsed.data.workflowId,
      workflow: parsed.data.workflow,
      triggerPayload: parsed.data.payload,
      idempotencyKey: parsed.data.idempotencyKey,
      asyncQueue: parsed.data.asyncQueue,
    });

    return NextResponse.json({
      success: true,
      data: {
        executionId: out.executionId,
        workflowId: out.workflowId,
        workflowVersion: out.workflowVersion,
        executionMode: out.executionMode,
        graphHash: out.graphHash,
        status: out.status,
        queued: out.queued,
        jobId: out.jobId,
        startedAt: new Date().toISOString(),
        nodeResults: {},
      },
      meta: { timestamp: new Date().toISOString(), runtime: "v2-orchestrator" },
    });
  } catch (err: any) {
    const msg = String(err?.message || "Failed to initiate execution");
    const status = msg.startsWith("NOT_FOUND:")
      ? 404
      : msg.startsWith("BAD_REQUEST:") || msg.startsWith("VALIDATION_ERROR:")
      ? 400
      : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "viewer", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const executionId = searchParams.get("id");
  if (!executionId) {
    return NextResponse.json(
      { success: false, error: "Missing execution id parameter" },
      { status: 400 }
    );
  }

  const lookup = await getAuthoritativeExecution(executionId, auth.ctx.workspaceId);
  if (lookup.found && !lookup.authorized) {
    return NextResponse.json(
      { success: false, error: "Forbidden: execution belongs to another workspace" },
      { status: 403 }
    );
  }
  if (!lookup.result) {
    return NextResponse.json(
      { success: false, error: "Execution not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, data: lookup.result });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "operator", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const executionId = searchParams.get("id");
  if (!executionId) {
    return NextResponse.json(
      { success: false, error: "Missing execution id parameter" },
      { status: 400 }
    );
  }

  const res = await cancelExecution(executionId, auth.ctx.workspaceId, auth.ctx.userId);
  if (res.found && !res.authorized) {
    return NextResponse.json(
      { success: false, error: "Forbidden: execution belongs to another workspace" },
      { status: 403 }
    );
  }

  return NextResponse.json({
    success: true,
    data: { executionId, status: "CANCELED", canceled: res.canceled },
  });
}
