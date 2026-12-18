import { describe, expect, it } from "vitest";
import crypto from "crypto";
import { executeDAGWorkflow, resolvePinnedDataForNode } from "../dag-executor";
import { BoundedWorkerQueue } from "../worker-queue";
import { IdempotencyStore } from "../idempotency";
import { verifyWebhookSignature, isTimestampWithinReplayWindow } from "@/lib/security/webhook-verify";
import { runIsolatedCode } from "@/lib/security/code-sandbox";
import type { WorkflowDefinition } from "@/lib/types/workflow";

function makeWorkflow(overrides: Partial<WorkflowDefinition> = {}): WorkflowDefinition {
  return {
    id: "wf_eng_test",
    name: "Engine Test Workflow",
    status: "draft",
    version: 1,
    workspaceId: "ws_team_workspace",
    lastSavedAt: "2026-12-18T00:00:00Z",
    nodes: [
      {
        id: "n1",
        type: "ovra.webhook" as any,
        label: "Webhook",
        status: "idle",
        config: {},
      },
      {
        id: "n2",
        type: "ovra.if" as any,
        label: "IF High",
        status: "idle",
        config: { field: "amount", operator: "greater_than", value: 100 },
      },
    ],
    edges: [{ id: "e1", source: "n1", target: "n2" }],
    ...overrides,
  };
}

describe("Phase 2: Execution Engine, Pin Data Guard, Webhooks & Code Sandbox", () => {
  it("runs DAG with partial execution from a selected node", async () => {
    const wf = makeWorkflow();
    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_partial",
      mode: "manual",
      startFromNodeId: "n2",
      triggerItems: [{ json: { amount: 250 } }, { json: { amount: 20 } }],
    });
    expect(res.status).toBe("SUCCESS");
    expect(res.nodeResults["n1"]).toBeUndefined();
    expect(res.nodeResults["n2"].outputs[0]).toHaveLength(1);
    expect(res.nodeResults["n2"].outputs[1]).toHaveLength(1);
  });

  it("enforces Pin Data ONLY in manual mode and NEVER overrides live/webhook triggers", async () => {
    const pin = { n1: [{ json: { injected: true, amount: 999 } }] };
    expect(resolvePinnedDataForNode("manual", "n1", pin)).toEqual(pin.n1);
    expect(resolvePinnedDataForNode("webhook", "n1", pin)).toBeNull();
    expect(resolvePinnedDataForNode("trigger", "n1", pin)).toBeNull();

    const wf = makeWorkflow();
    const liveRes = await executeDAGWorkflow(wf, {
      executionId: "exec_live",
      mode: "webhook",
      pinData: pin,
      triggerItems: [{ json: { injected: false, amount: 50 } }],
    });
    expect(liveRes.nodeResults["n1"].outputs[0][0].json.injected).toBe(false);
    expect(liveRes.nodeResults["n2"].outputs[1]).toHaveLength(1);
  });

  it("retries failed nodes with backoff and supports continueOnFail", async () => {
    let calls = 0;
    const wf = makeWorkflow({
      nodes: [
        {
          id: "n_http",
          type: "ovra.httpRequest" as any,
          label: "Flaky HTTP",
          status: "idle",
          config: {
            method: "GET",
            url: "https://example.com",
            retry: { maxTries: 3, waitBetweenTriesMs: 5, backoffMultiplier: 2 },
            onError: "continueErrorOutput",
          },
        },
      ],
      edges: [],
    });

    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_retry",
      mode: "manual",
      httpRequest: async () => {
        calls++;
        throw new Error("Upstream 503");
      },
    });
    expect(calls).toBe(3);
    expect(res.nodeResults["n_http"].attempts).toBe(3);
    expect(res.nodeResults["n_http"].status).toBe("failed");
    expect(res.status).toBe("SUCCEEDED_WITH_ERRORS");
  });

  it("supports execution cancellation via AbortSignal", async () => {
    const ac = new AbortController();
    const wf = makeWorkflow({
      nodes: [
        { id: "n_wait", type: "ovra.wait" as any, label: "Wait", status: "idle", config: { waitMs: 5000 } },
      ],
      edges: [],
    });
    setTimeout(() => ac.abort(), 30);
    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_cancel",
      mode: "manual",
      signal: ac.signal,
    });
    expect(["CANCELED", "FAILED"]).toContain(res.status);
  });

  it("routes exhausted jobs to DLQ and triggers errorWorkflowId in BoundedWorkerQueue", async () => {
    const triggered: string[] = [];
    const queue = new BoundedWorkerQueue({
      maxConcurrencyPerOrg: 2,
      onErrorWorkflowTrigger: async (errWfId) => {
        triggered.push(errWfId);
      },
    });

    await queue.enqueue({
      executionId: "exec_1",
      workflowId: "wf_1",
      orgId: "org_1",
      workspaceId: "ws_1",
      payload: {},
      maxAttempts: 2,
      errorWorkflowId: "wf_err_handler",
    });

    await queue.processNext(async () => { throw new Error("fail 1"); });
    expect(await queue.getQueueDepth("org_1")).toBe(1);
    await queue.processNext(async () => { throw new Error("fail 2"); });
    expect((await queue.getDeadLetters()).length).toBe(1);
    expect(triggered).toEqual(["wf_err_handler"]);
  });

  it("deduplicates idempotency keys and verifies Razorpay + WhatsApp webhook signatures", () => {
    const idem = new IdempotencyStore(60_000);
    expect(idem.checkAndClaim("pay_123", "exec_1").duplicate).toBe(false);
    expect(idem.checkAndClaim("pay_123", "exec_2").duplicate).toBe(true);

    const secret = "whsec_test_india_123";
    const body = JSON.stringify({ event: "payment.captured" });
    const rzpSig = crypto.createHmac("sha256", secret).update(body).digest("hex");
    const rzpHeaders = new Headers({ "x-razorpay-signature": rzpSig });
    expect(verifyWebhookSignature("razorpay", body, rzpHeaders, secret)).toBe(true);
    expect(verifyWebhookSignature("razorpay", body, new Headers({ "x-razorpay-signature": "bad" }), secret)).toBe(false);

    const waSig = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyWebhookSignature("whatsapp", body, new Headers({ "x-hub-signature-256": waSig }), secret)).toBe(true);
    expect(isTimestampWithinReplayWindow(String(Math.floor(Date.now() / 1000)))).toBe(true);
    expect(isTimestampWithinReplayWindow("1000000")).toBe(false);
  });

  it("blocks Code node sandbox escape attempts (process, require, eval, Function, fetch)", async () => {
    const escapes = [
      "return process.env;",
      "return require('fs').readFileSync('/etc/passwd', 'utf8');",
      "return eval('1+1');",
      "return Function('return 42')();",
      "return globalThis.process;",
      "return fetch('http://169.254.169.254/latest/meta-data');",
    ];

    for (const code of escapes) {
      await expect(runIsolatedCode({ code, items: [{}] })).rejects.toThrow();
    }
  });
});
