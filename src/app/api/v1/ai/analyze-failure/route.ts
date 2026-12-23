import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { analyzeExecutionFailure } from "@/lib/ai/failure-analyzer";
import type { ExecutionResult } from "@/lib/providers/execution";

const AnalyzeSchema = z.object({
  workspaceId: z.string().optional(),
  result: z.object({
    executionId: z.string(),
    workflowId: z.string(),
    status: z.enum(["QUEUED", "RUNNING", "SUCCESS", "FAILED", "CANCELED", "TIMED_OUT"]),
    startedAt: z.string(),
    finishedAt: z.string().optional(),
    durationMs: z.number().optional(),
    error: z.string().optional(),
    nodeResults: z.record(z.string(), z.any()).default({}),
  }),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = AnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid failure analysis payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "viewer",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  const report = analyzeExecutionFailure(parsed.data.result as ExecutionResult);
  return NextResponse.json({
    success: true,
    data: report,
  });
}
