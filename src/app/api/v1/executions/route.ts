import { NextResponse } from "next/server";
import { z } from "zod";
import { defaultExecutionProvider } from "@/lib/simulator/engine";
import { requireSessionContext } from "@/lib/security/auth-guard";
import {
  getServerV2ExecutionResult,
  getServerV2ExecutionWorkspace,
  runServerV2Workflow,
} from "@/lib/engine/v2/run-server-workflow";
import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";

const StartExecutionSchema = z.object({
  workflowId: z.string().min(1),
  workspaceId: z.string().optional(),
  triggerType: z.enum(["manual", "webhook", "schedule"]).default("manual"),
  payload: z.record(z.unknown()).optional(),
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

  try {
    const workflow = parsed.data.workflow;
    if (Array.isArray(workflow?.nodes)) {
      const validation = validateWorkflowGraph({
        nodes: workflow.nodes,
        edges: Array.isArray(workflow.edges) ? workflow.edges : [],
        requireNonEmpty: true,
      });
      if (!validation.valid) {
        return NextResponse.json(
          {
            success: false,
            error: validation.errors[0]?.message || "Invalid workflow graph",
            validationErrors: validation.errors,
          },
          { status: 400 }
        );
      }
    }

    const isV2Workflow =
      Array.isArray(workflow?.nodes) &&
      workflow.nodes.some((n: { type?: string }) => String(n?.type || "").startsWith("ovra."));

    if (isV2Workflow) {
      const executionId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      // Fire asynchronously so client receives executionId and streams real-time SSE events
      void runServerV2Workflow({
        executionId,
        workflow,
        workspaceId: auth.ctx.workspaceId,
        userId: auth.ctx.userId,
        mode: parsed.data.triggerType === "schedule" ? "trigger" : parsed.data.triggerType,
        triggerPayload: parsed.data.payload,
      }).catch((err) => {
        console.error("[OVRA v2 Execution Error]", err);
      });

      return NextResponse.json({
        success: true,
        data: {
          executionId,
          workflowId: parsed.data.workflowId,
          status: "RUNNING",
          startedAt: new Date().toISOString(),
          nodeResults: {},
        },
        meta: { timestamp: new Date().toISOString(), runtime: "v2" },
      });
    }

    const result = await defaultExecutionProvider.startExecution({
      workflowId: parsed.data.workflowId,
      workflowVersionId: "v1",
      triggerType: parsed.data.triggerType,
      triggerPayload: parsed.data.payload || {},
      workspaceId: auth.ctx.workspaceId,
      organizationId: auth.ctx.orgId,
      workflow,
    } as any);

    return NextResponse.json({
      success: true,
      data: result,
      meta: { timestamp: new Date().toISOString() },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to initiate execution" },
      { status: 500 }
    );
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

  const ownerWorkspaceId = getServerV2ExecutionWorkspace(executionId);
  if (ownerWorkspaceId && ownerWorkspaceId !== auth.ctx.workspaceId) {
    return NextResponse.json(
      { success: false, error: "Forbidden: execution belongs to another workspace" },
      { status: 403 }
    );
  }

  const result =
    getServerV2ExecutionResult(executionId) ||
    (await defaultExecutionProvider.getExecutionStatus(executionId));
  return NextResponse.json({ success: true, data: result });
}
