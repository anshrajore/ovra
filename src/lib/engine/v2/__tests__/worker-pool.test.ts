import { describe, expect, it } from "vitest";
import { InMemoryQueueAdapter } from "../durable-queue";
import { startWorkerPool } from "../standalone-worker";

describe("Phase C2 — Worker Pool Concurrency, Crash Recovery & Graceful Shutdown", () => {
  it("prevents duplicate claims across concurrent workers and recovers expired leases after worker crash", async () => {
    const queue = new InMemoryQueueAdapter();
    await queue.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_1",
      workflowId: "wf_1",
      idempotencyKey: "k1",
    });
    await queue.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_2",
      workflowId: "wf_1",
      idempotencyKey: "k2",
    });

    const [c1, c2, c3] = await Promise.all([
      queue.claimNext("worker-A", 500),
      queue.claimNext("worker-B", 500),
      queue.claimNext("worker-C", 500),
    ]);

    expect(c1?.executionId).toBe("exec_1");
    expect(c2?.executionId).toBe("exec_2");
    expect(c3).toBeNull();

    // Simulate worker-A crash: lease expires and worker-C reclaims exec_1 safely
    const reclaimed = await queue.reclaimExpiredLeases(Date.now() + 2000);
    expect(reclaimed).toBe(2);

    const recovered = await queue.claimNext("worker-C", 5000);
    expect(recovered?.executionId).toBe("exec_1");
    expect(recovered?.attempts).toBe(2);
  });

  it("starts and gracefully drains a worker pool", async () => {
    const pool = startWorkerPool({
      workerId: "test_pool_1",
      concurrency: 2,
      pollIntervalMs: 100,
    });
    await new Promise((r) => setTimeout(r, 120));
    await expect(pool.stop()).resolves.toBeUndefined();
  });
});
