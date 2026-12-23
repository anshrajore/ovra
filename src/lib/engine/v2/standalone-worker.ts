import { and, eq, sql } from "drizzle-orm";
import { db, withTenantContext } from "@/lib/db";
import { workerHeartbeats, workflows, workflowVersions } from "@/lib/db/schema";
import { durableQueue } from "./durable-queue";
import { runServerV2Workflow } from "./run-server-workflow";

export async function registerWorkerHeartbeat(params: {
  workerId: string;
  status: "ACTIVE" | "DRAINING" | "OFFLINE";
  concurrency: number;
  activeJobs: number;
  processedDelta?: number;
  failedDelta?: number;
}): Promise<void> {
  if (!db) return;
  try {
    await db
      .insert(workerHeartbeats)
      .values({
        workerId: params.workerId,
        status: params.status,
        concurrency: params.concurrency,
        activeJobs: params.activeJobs,
        processedCount: params.processedDelta ?? 0,
        failedCount: params.failedDelta ?? 0,
        lastHeartbeatAt: new Date(),
      })
      .onConflictDoUpdate({
        target: workerHeartbeats.workerId,
        set: {
          status: params.status,
          concurrency: params.concurrency,
          activeJobs: params.activeJobs,
          processedCount: sql`${workerHeartbeats.processedCount} + ${params.processedDelta ?? 0}`,
          failedCount: sql`${workerHeartbeats.failedCount} + ${params.failedDelta ?? 0}`,
          lastHeartbeatAt: new Date(),
        },
      });
  } catch {
    // Non-fatal if DB unavailable in unit tests
  }
}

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
      executionMode: job.mode === "webhook" ? "webhook" : job.mode === "trigger" ? "scheduled" : "published",
      workerId,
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

/**
 * Starts a bounded concurrent worker pool with heartbeat registration and graceful shutdown.
 */
export function startWorkerPool(options: {
  workerId: string;
  concurrency?: number;
  pollIntervalMs?: number;
}) {
  const concurrency = Math.max(1, Math.min(32, options.concurrency ?? 4));
  const pollIntervalMs = Math.max(100, options.pollIntervalMs ?? 1500);
  let stopping = false;
  let activeJobs = 0;

  const heartbeatInterval = setInterval(() => {
    void registerWorkerHeartbeat({
      workerId: options.workerId,
      status: stopping ? "DRAINING" : "ACTIVE",
      concurrency,
      activeJobs,
    });
  }, 10_000);

  void registerWorkerHeartbeat({
    workerId: options.workerId,
    status: "ACTIVE",
    concurrency,
    activeJobs: 0,
  });

  const runSlot = async (slotIndex: number) => {
    const slotWorkerId = `${options.workerId}#${slotIndex}`;
    while (!stopping) {
      activeJobs += 1;
      let worked = false;
      try {
        worked = await processNextDurableJob(slotWorkerId);
      } catch (err) {
        console.error(`[OVRA Worker ${slotWorkerId}] Tick error:`, err);
      } finally {
        activeJobs = Math.max(0, activeJobs - 1);
      }
      if (!worked && !stopping) {
        await new Promise((r) => setTimeout(r, pollIntervalMs));
      }
    }
  };

  const slotsPromise = Promise.all(Array.from({ length: concurrency }, (_, i) => runSlot(i)));

  return {
    stop: async () => {
      stopping = true;
      clearInterval(heartbeatInterval);
      await registerWorkerHeartbeat({
        workerId: options.workerId,
        status: "DRAINING",
        concurrency,
        activeJobs,
      });
      await slotsPromise;
      await registerWorkerHeartbeat({
        workerId: options.workerId,
        status: "OFFLINE",
        concurrency,
        activeJobs: 0,
      });
    },
  };
}
