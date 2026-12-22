import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext, db } from "@/lib/db";
import { executionJobs, executions, testRuns, workerHeartbeats } from "@/lib/db/schema";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "viewer", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const execMetrics = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
    if (!tx) {
      return {
        totalExecutions: 0,
        successCount: 0,
        failedCount: 0,
        canceledCount: 0,
        timedOutCount: 0,
        avgDurationMs: 0,
        queueDepth: 0,
        deadLetterCount: 0,
        testRunsCount: 0,
      };
    }

    const execRows = await tx
      .select({
        status: executions.status,
        count: sql<number>`count(*)::int`,
        avgDuration: sql<number>`coalesce(avg(${executions.durationMs}), 0)::int`,
      })
      .from(executions)
      .where(eq(executions.workspaceId, auth.ctx.workspaceId as any))
      .groupBy(executions.status);

    const jobRows = await tx
      .select({
        status: executionJobs.status,
        count: sql<number>`count(*)::int`,
      })
      .from(executionJobs)
      .where(eq(executionJobs.workspaceId, auth.ctx.workspaceId as any))
      .groupBy(executionJobs.status);

    const testCountRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(testRuns)
      .where(eq(testRuns.workspaceId, auth.ctx.workspaceId as any));

    let totalExecutions = 0;
    let successCount = 0;
    let failedCount = 0;
    let canceledCount = 0;
    let timedOutCount = 0;
    let weightedDur = 0;

    for (const r of execRows) {
      totalExecutions += r.count;
      weightedDur += r.avgDuration * r.count;
      if (r.status === "SUCCESS") successCount += r.count;
      else if (r.status === "FAILED") failedCount += r.count;
      else if (r.status === "CANCELED") canceledCount += r.count;
      else if (r.status === "TIMED_OUT") timedOutCount += r.count;
    }

    let queueDepth = 0;
    let deadLetterCount = 0;
    for (const j of jobRows) {
      if (j.status === "QUEUED" || j.status === "CLAIMED") queueDepth += j.count;
      if (j.status === "DEAD_LETTER") deadLetterCount += j.count;
    }

    return {
      totalExecutions,
      successCount,
      failedCount,
      canceledCount,
      timedOutCount,
      avgDurationMs: totalExecutions > 0 ? Math.round(weightedDur / totalExecutions) : 0,
      queueDepth,
      deadLetterCount,
      testRunsCount: testCountRows[0]?.count ?? 0,
    };
  });

  const activeWorkers = db
    ? await db
        .select()
        .from(workerHeartbeats)
        .limit(20)
        .catch(() => [])
    : [];

  return NextResponse.json({
    success: true,
    data: {
      workspaceId: auth.ctx.workspaceId,
      executions: execMetrics,
      workers: activeWorkers,
      measuredAt: new Date().toISOString(),
    },
  });
}
