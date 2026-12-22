import { describe, expect, it } from "vitest";
import { InMemoryQueueAdapter } from "../durable-queue";

describe("Phase 2: Durable Queue, Leases, Crash Recovery & Idempotency", () => {
  it("deduplicates jobs with identical workspace + idempotencyKey", async () => {
    const q = new InMemoryQueueAdapter();
    const first = await q.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_1",
      workflowId: "wf_1",
      idempotencyKey: "razorpay_pay_123",
    });
    const second = await q.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_2",
      workflowId: "wf_1",
      idempotencyKey: "razorpay_pay_123",
    });
    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.job.id).toBe(first.job.id);
  });

  it("reclaims expired worker leases via watchdog and recovers execution on a 2nd worker", async () => {
    const q = new InMemoryQueueAdapter();
    await q.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_crash",
      workflowId: "wf_1",
      maxAttempts: 3,
    });

    const jobW1 = await q.claimNext("worker_1", 10);
    expect(jobW1?.status).toBe("CLAIMED");
    expect(jobW1?.attempts).toBe(1);

    // Simulate worker_1 dying and lease expiring
    const reclaimed = await q.reclaimExpiredLeases(Date.now() + 500);
    expect(reclaimed).toBe(1);

    const jobW2 = await q.claimNext("worker_2", 5000);
    expect(jobW2?.workerId).toBe("worker_2");
    expect(jobW2?.attempts).toBe(2);
    await q.complete(jobW2!.id, "worker_2");
  });

  it("moves jobs to DEAD_LETTER after maxAttempts exhausted", async () => {
    const q = new InMemoryQueueAdapter();
    await q.enqueue({
      workspaceId: "ws_1",
      executionId: "exec_dlq",
      workflowId: "wf_1",
      maxAttempts: 1,
    });

    const job = await q.claimNext("worker_1", 5000);
    const status = await q.fail(job!.id, "worker_1", "Upstream 503");
    expect(status).toBe("DEAD_LETTER");
  });
});
