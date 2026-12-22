import type { ExecutionResult } from "@/lib/providers/execution";
import { redactSecrets } from "@/lib/security/credential-broker";
import type { TestAssertionRule } from "@/lib/testlab/assertions";

export interface FailureAnalysisReport {
  executionId: string;
  status: string;
  failingNodeId: string | null;
  category: "CREDENTIALS" | "TIMEOUT" | "RATE_LIMIT" | "VALIDATION" | "NETWORK" | "UNKNOWN";
  summary: string;
  recommendedRetryPolicy: { maxRetries: number; backoffMs: number };
  recommendedTimeoutMs: number;
  suggestedActions: string[];
  generatedRegressionAssertions: TestAssertionRule[];
  requiresUserApproval: true;
}

/**
 * Analyzes a failed/timed-out/canceled execution with automatic secret redaction.
 * Produces reviewable repair guidance and regression assertions (never auto-applies).
 */
export function analyzeExecutionFailure(result: ExecutionResult): FailureAnalysisReport {
  const safeError = redactSecrets(result.error || "");
  let failingNodeId: string | null = null;
  let nodeError = safeError;

  for (const [nodeId, nr] of Object.entries(result.nodeResults || {})) {
    if (nr.status === "failed" || nr.error) {
      failingNodeId = nodeId;
      nodeError = redactSecrets(nr.error || safeError);
      break;
    }
  }

  const lower = `${result.status} ${nodeError}`.toLowerCase();
  let category: FailureAnalysisReport["category"] = "UNKNOWN";
  let summary = `Execution ${result.executionId} ended with status ${result.status}.`;
  let recommendedRetryPolicy = { maxRetries: 2, backoffMs: 1000 };
  let recommendedTimeoutMs = 15000;
  const suggestedActions: string[] = [];

  if (lower.includes("credential") || lower.includes("unauthorized") || lower.includes("401")) {
    category = "CREDENTIALS";
    summary = `Node "${failingNodeId || "unknown"}" failed due to missing or expired workspace credentials.`;
    recommendedRetryPolicy = { maxRetries: 0, backoffMs: 0 };
    suggestedActions.push("Verify and reconnect the required credential in Workspace Credentials.");
  } else if (lower.includes("timed out") || result.status === "TIMED_OUT") {
    category = "TIMEOUT";
    summary = `Execution exceeded its deadline (${nodeError || "timeout"}).`;
    recommendedTimeoutMs = 30000;
    suggestedActions.push("Increase node/execution timeoutMs and verify upstream response latency.");
  } else if (lower.includes("429") || lower.includes("rate limit")) {
    category = "RATE_LIMIT";
    summary = `Upstream API rate-limited node "${failingNodeId || "unknown"}" (HTTP 429).`;
    recommendedRetryPolicy = { maxRetries: 4, backoffMs: 2500 };
    suggestedActions.push("Enable exponential backoff retries and reduce per-workspace concurrency.");
  } else if (lower.includes("econnrefused") || lower.includes("network") || lower.includes("fetch")) {
    category = "NETWORK";
    summary = `Network connectivity failure on node "${failingNodeId || "unknown"}": ${nodeError}`;
    recommendedRetryPolicy = { maxRetries: 3, backoffMs: 1500 };
    suggestedActions.push("Check endpoint reachability, DNS resolution, and SSRF allowlists.");
  } else if (lower.includes("validation") || lower.includes("schema")) {
    category = "VALIDATION";
    summary = `Configuration or payload validation failed: ${nodeError}`;
    recommendedRetryPolicy = { maxRetries: 0, backoffMs: 0 };
    suggestedActions.push("Inspect node input mapping and required schema properties.");
  } else {
    suggestedActions.push(`Inspect node "${failingNodeId || "root"}" output and logs: ${nodeError || "no details"}`);
  }

  const generatedRegressionAssertions: TestAssertionRule[] = [
    {
      id: "reg_status_success",
      path: "status",
      operator: "eq",
      expected: "SUCCESS",
    },
  ];
  if (failingNodeId) {
    generatedRegressionAssertions.push({
      id: `reg_node_${failingNodeId}`,
      path: `nodeResults.${failingNodeId}.status`,
      operator: "eq",
      expected: "success",
    });
  }

  return {
    executionId: result.executionId,
    status: result.status,
    failingNodeId,
    category,
    summary,
    recommendedRetryPolicy,
    recommendedTimeoutMs,
    suggestedActions,
    generatedRegressionAssertions,
    requiresUserApproval: true,
  };
}
