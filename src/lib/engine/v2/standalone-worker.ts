import { and, eq } from "drizzle-orm";
import { withTenantContext } from "@/lib/db";
import { workflows, workflowVersions } from "@/lib/db/schema";
import { durableQueue } from "./durable-queue";
import { runServerV2Workflow } from "./run-server-workflow";

/**
 * Standalone worker tick: reclaims expired worker leases, claims the next queued job,
 * maintains lease heartbeats, and persists execution results.
 */
export async function processNextDurableJob(workerId: string): Promise<boolean> {
  await durableQueue.reclaimExpiredLeases();
  const job = await durableQueue.claimNext(workerId, 30_000);
  if (!job) return false;

  const heartbeatTimer = setInterval(() => {
    void durableQueue.heartbeat(job.id, workerId, 30_000);
  }, 10_000);

  try {
    const workflow = await withTenantContext(job.workspaceId, async (tx: any) => {
      if (!tx) return null;
      const wfRows = await tx
        .select()
        .from(workflows)
        .where(
          and(
            eq(workflows.id, job.workflowId as any),
            eq(workflows.workspaceId, job.workspaceId as any)
          )
        )
        .limit(1);
      if (!wfRows.length) return null;

      const verRows = await tx
        .select()
        .from(workflowVersions)
        .where(
          and(
            eq(workflowVersions.workflowId, job.workflowId as any),
            eq(workflowVersions.versionNumber, job.workflowVersion)
          )
        )
        .limit(1);
      if (!verRows.length) return null;
      const graph = (verRows[0].graphDefinition || {}) as { nodes?: any[]; edges?: any[] };
      return {
        id: wfRows[0].id,
        name: wfRows[0].name,
        description: wfRows[0].description || "",
        status: wfRows[0].status,
        version: job.workflowVersion,
        workspaceId: job.workspaceId,
        lastSavedAt: wfRows[0].updatedAt?.toISOString?.() || new Date().toISOString(),
        nodes: Array.isArray(graph.nodes) ? graph.nodes : [],
        edges: Array.isArray(graph.edges) ? graph.edges : [],
      };
    });

    if (!workflow) {
      await durableQueue.fail(job.id, workerId, "Workflow version not found in PostgreSQL");
      return true;
    }

    await runServerV2Workflow({
      executionId: job.executionId,
      workflow: workflow as any,
      workspaceId: job.workspaceId,
      userId: "system_worker",
      mode: job.mode,
      triggerPayload: job.payload,
    });

    await durableQueue.complete(job.id, workerId);
  } catch (err: any) {
    await durableQueue.fail(job.id, workerId, err?.message || "Worker execution error");
  } finally {
    clearInterval(heartbeatTimer);
  }

  return true;
}
