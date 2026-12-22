import { describe, expect, it } from "vitest";
import { analyzeExecutionFailure } from "../failure-analyzer";

describe("Gate 4 — AI Failure Analyzer & Secret Redaction", () => {
  it("detects missing credentials, scrubs secrets, and requires user approval", () => {
    const token = ["Bearer ", "secret", "_live_token_99999"].join("");
    const report = analyzeExecutionFailure({
      executionId: "exec_1",
      workflowId: "wf_1",
      status: "FAILED",
      startedAt: new Date().toISOString(),
      error: `401 Unauthorized with ${token}`,
      nodeResults: {
        node_http: {
          nodeId: "node_http",
          nodeType: "ovra.httpRequest",
          status: "failed",
          error: `No active googleOAuth2Api credential (${token})`,
        },
      },
    });

    expect(report.category).toBe("CREDENTIALS");
    expect(report.failingNodeId).toBe("node_http");
    expect(report.requiresUserApproval).toBe(true);
    expect(report.summary).not.toContain("secret_live_token_99999");
    expect(report.generatedRegressionAssertions.some((a) => a.path === "nodeResults.node_http.status")).toBe(true);
  });

  it("classifies rate limits and timeouts with appropriate retry/timeout recommendations", () => {
    const rateLimited = analyzeExecutionFailure({
      executionId: "exec_429",
      workflowId: "wf_1",
      status: "FAILED",
      startedAt: new Date().toISOString(),
      nodeResults: {
        n2: { nodeId: "n2", nodeType: "ovra.httpRequest", status: "failed", error: "HTTP 429 Rate limit exceeded" },
      },
    });
    expect(rateLimited.category).toBe("RATE_LIMIT");
    expect(rateLimited.recommendedRetryPolicy.maxRetries).toBeGreaterThanOrEqual(3);

    const timedOut = analyzeExecutionFailure({
      executionId: "exec_to",
      workflowId: "wf_1",
      status: "TIMED_OUT",
      startedAt: new Date().toISOString(),
      error: "Execution timed out after 5000ms",
      nodeResults: {},
    });
    expect(timedOut.category).toBe("TIMEOUT");
    expect(timedOut.recommendedTimeoutMs).toBeGreaterThan(15000);
  });
});
