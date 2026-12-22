import { describe, expect, it } from "vitest";
import {
  canTransitionExecutionState,
  computeGraphHash,
  getAuthoritativeExecution,
  isTerminalSuccess,
  orchestrateExecution,
} from "../orchestrator";
import { durableQueue } from "../durable-queue";

describe("Gate 1 — Unified Execution Orchestrator & State Machine", () => {
  it("enforces valid execution lifecycle transitions and strict SUCCESS interpretation", () => {
    expect(canTransitionExecutionState("CREATED", "QUEUED")).toBe(true);
    expect(canTransitionExecutionState("QUEUED", "RUNNING")).toBe(true);
    expect(canTransitionExecutionState("RUNNING", "SUCCESS")).toBe(true);
    expect(canTransitionExecutionState("RUNNING", "CANCELED")).toBe(true);
    expect(canTransitionExecutionState("RUNNING", "TIMED_OUT")).toBe(true);
    expect(canTransitionExecutionState("SUCCESS", "RUNNING")).toBe(false);
    expect(canTransitionExecutionState("CANCELED", "SUCCESS")).toBe(false);

    expect(isTerminalSuccess("SUCCESS")).toBe(true);
    expect(isTerminalSuccess("FAILED")).toBe(false);
    expect(isTerminalSuccess("CANCELED")).toBe(false);
    expect(isTerminalSuccess("TIMED_OUT")).toBe(false);
  });

  it("computes deterministic graph hashes and executes canvas_test through unified runtime", async () => {
    const workflow = {
      id: "wf_canvas_1",
      name: "Canvas Test",
      status: "draft" as const,
      version: 1,
      workspaceId: "ws_1",
      lastSavedAt: new Date().toISOString(),
      nodes: [
        { id: "n1", type: "ovra.webhook" as const, label: "Start", config: {} },
        { id: "n2", type: "ovra.editFields" as const, label: "Set", config: { fields: [{ name: "ok", value: true }] } },
      ],
      edges: [{ id: "e1", source: "n1", target: "n2" }],
    };

    const h1 = computeGraphHash(workflow);
    const h2 = computeGraphHash(workflow);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(16);

    const out = await orchestrateExecution({
      workspaceId: "ws_1",
      userId: "usr_1",
      mode: "canvas_test",
      workflowId: workflow.id,
      workflow,
      waitForCompletion: true,
    });

    expect(out.status).toBe("SUCCESS");
    expect(out.executionMode).toBe("canvas_test");
    expect(out.graphHash).toBe(h1);
    expect(out.result?.nodeResults["n2"]?.status).toBe("success");

    const authoritative = await getAuthoritativeExecution(out.executionId, "ws_1");
    expect(authoritative.found).toBe(true);
    expect(authoritative.authorized).toBe(true);
    expect(authoritative.result?.status).toBe("SUCCESS");
  });

  it("enqueues async production executions into durableQueue with idempotency", async () => {
    const workflow = {
      id: "wf_async_1",
      name: "Async Queue Test",
      status: "active" as const,
      version: 2,
      workspaceId: "ws_async",
      lastSavedAt: new Date().toISOString(),
      nodes: [{ id: "n1", type: "ovra.webhook" as const, label: "Start", config: {} }],
      edges: [],
    };

    const first = await orchestrateExecution({
      workspaceId: "ws_async",
      userId: "usr_1",
      mode: "published",
      workflowId: workflow.id,
      workflow,
      idempotencyKey: "idem-gate1-1",
      asyncQueue: true,
    });

    expect(first.queued).toBe(true);
    expect(first.status).toBe("QUEUED");
    expect(first.jobId).toBeTruthy();

    const second = await orchestrateExecution({
      workspaceId: "ws_async",
      userId: "usr_1",
      mode: "published",
      workflowId: workflow.id,
      workflow,
      idempotencyKey: "idem-gate1-1",
      asyncQueue: true,
    });
    expect(second.deduplicated).toBe(true);
    expect(second.jobId).toBe(first.jobId);

    const claimed = await durableQueue.claimNext("worker-test-1", 10_000);
    expect(claimed?.id).toBe(first.jobId);
  });
});
