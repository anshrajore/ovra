import { NextResponse } from "next/server";
import { z } from "zod";
import { defaultExecutionProvider } from "@/lib/simulator/engine";
import { requireSessionContext } from "@/lib/security/auth-guard";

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
    const result = await defaultExecutionProvider.startExecution({
      workflowId: parsed.data.workflowId,
      workflowVersionId: "v1",
      triggerType: parsed.data.triggerType,
      triggerPayload: parsed.data.payload || {},
      workspaceId: auth.ctx.workspaceId,
      organizationId: auth.ctx.orgId,
      workflow: parsed.data.workflow,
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
  const auth = await requireSessionContext(request, { minRole: "viewer" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const executionId = searchParams.get("id");

  if (!executionId) {
    return NextResponse.json(
      { success: false, error: "Missing execution id parameter" },
      { status: 400 }
    );
  }

  const result = await defaultExecutionProvider.getExecutionStatus(executionId);
  return NextResponse.json({ success: true, data: result });
}
