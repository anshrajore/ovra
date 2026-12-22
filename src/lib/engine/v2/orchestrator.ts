import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { withTenantContext } from "@/lib/db";
import { executions, workflows, workflowVersions } from "@/lib/db/schema";
import type { ExecutionResult } from "@/lib/providers/execution";
import type { WorkflowDefinition } from "@/lib/types/workflow";
import { durableQueue } from "./durable-queue";
import { validateWorkflowGraph } from "./graph-validator";
import {
  abortServerV2Execution,
  getDurableExecutionOwner,
  getDurableExecutionResult,
  runServerV2Workflow,
} from "./run-server-workflow";

export type ExecutionMode =
  | "canvas_test"
  | "published"
  | "api_trigger"
  | "webhook"
  | "scheduled"
  | "testlab";

export type ExecutionLifecycleStatus =
  | "CREATED"
  | "QUEUED"
  | "RUNNING"
  | "RETRYING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELED"
  | "TIMED_OUT";

const VALID_TRANSITIONS: Record<ExecutionLifecycleStatus, ExecutionLifecycleStatus[]> = {
  CREATED: ["QUEUED", "RUNNING", "CANCELED", "FAILED"],
  QUEUED: ["RUNNING", "CANCELED", "TIMED_OUT", "FAILED"],
  RUNNING: ["RETRYING", "SUCCESS", "FAILED", "CANCELED", "TIMED_OUT"],
  RETRYING: ["RUNNING", "FAILED", "CANCELED", "TIMED_OUT"],
  SUCCESS: [],
  FAILED: [],
  CANCELED: [],
  TIMED_OUT: [],
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function canTransitionExecutionState(
  from: ExecutionLifecycleStatus,
  to: ExecutionLifecycleStatus
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isTerminalSuccess(status: string | undefined | null): boolean {
  return status === "SUCCESS";
}

export function computeGraphHash(workflow: Pick<WorkflowDefinition, "nodes" | "edges">): string {
  const canonical = JSON.stringify({
    nodes: (workflow.nodes || []).map((n) => ({ id: n.id, type: n.type, config: n.config || {} })),
    edges: (workflow.edges || []).map((e) => ({
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle || null,
      targetHandle: e.targetHandle || null,
    })),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex").slice(0, 16);
}

export interface OrchestrateExecutionInput {
  workspaceId: string;
  userId: string;
  mode: ExecutionMode;
  workflowId: string;
  workflow?: WorkflowDefinition;
  triggerPayload?: Record<string, unknown>;
  idempotencyKey?: string;
  asyncQueue?: boolean;
  waitForCompletion?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  httpRequestOverride?: (req: {
    method?: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }) => Promise<{ statusCode: number; headers: Record<string, string>; body: unknown }>;
  getCredentialsOverride?: (connectorName: string) => Promise<Record<string, string>>;
}

export interface OrchestrateExecutionOutput {
  executionId: string;
  workflowId: string;
  workflowVersion: number;
  executionMode: ExecutionMode;
  graphHash: string;
  status: ExecutionLifecycleStatus;
  queued: boolean;
  deduplicated?: boolean;
  jobId?: string;
  result?: ExecutionResult;
}

/**
 * Single authoritative Execution Orchestrator for OVRA.
 * All entry points (Studio canvas_test, published workflows, API triggers,
 * webhooks, schedules, and TestLab) route through this service.
 */
export async function orchestrateExecution(
  input: OrchestrateExecutionInput
): Promise<OrchestrateExecutionOutput> {
  let targetWorkflow = input.workflow;
  let workflowVersion = targetWorkflow?.version || 1;

  // Production modes MUST resolve the immutable published snapshot from PostgreSQL.
  const requiresPublishedSnapshot =
    input.mode === "published" ||
    input.mode === "api_trigger" ||
    input.mode === "webhook" ||
    input.mode === "scheduled";

  if (UUID_RE.test(input.workflowId) && (requiresPublishedSnapshot || !targetWorkflow)) {
    const persisted = await withTenantContext(input.workspaceId, input.userId, async (tx: any) => {
      if (!tx) return null;
      const wfRows = await tx
        .select()
        .from(workflows)
        .where(
          and(
            eq(workflows.id, input.workflowId as any),
            eq(workflows.workspaceId, input.workspaceId as any)
          )
        )
        .limit(1);
      if (!wfRows.length) return { notFound: true };

      const wfRow = wfRows[0];
      const verRows = await tx
        .select()
        .from(workflowVersions)
        .where(
          requiresPublishedSnapshot
            ? and(eq(workflowVersions.workflowId, wfRow.id), eq(workflowVersions.isPublished, true))
            : eq(workflowVersions.workflowId, wfRow.id)
        )
        .orderBy(desc(workflowVersions.versionNumber))
        .limit(1);
      if (!verRows.length) return { notFound: true };

      const graph = (verRows[0].graphDefinition || {}) as { nodes?: any[]; edges?: any[] };
      return {
        versionNumber: verRows[0].versionNumber,
        workflow: {
          id: wfRow.id,
          name: wfRow.name,
          description: wfRow.description || "",
          status: wfRow.status,
          version: verRows[0].versionNumber,
          workspaceId: wfRow.workspaceId,
          lastSavedAt: wfRow.updatedAt?.toISOString?.() || new Date().toISOString(),
          nodes: Array.isArray(graph.nodes) ? graph.nodes : [],
          edges: Array.isArray(graph.edges) ? graph.edges : [],
        } satisfies WorkflowDefinition,
      };
    });

    if (persisted?.notFound) {
      throw new Error("NOT_FOUND: Workflow or published version not found in workspace");
    }
    if (persisted?.workflow) {
      targetWorkflow = persisted.workflow;
      workflowVersion = persisted.versionNumber;
    }
  } else if (requiresPublishedSnapshot && process.env.NODE_ENV === "production") {
    throw new Error("BAD_REQUEST: Production triggers require a database-persisted workflow UUID");
  }

  if (!targetWorkflow || !Array.isArray(targetWorkflow.nodes)) {
    throw new Error("BAD_REQUEST: Missing workflow graph definition");
  }

  const validation = validateWorkflowGraph({
    nodes: targetWorkflow.nodes,
    edges: Array.isArray(targetWorkflow.edges) ? targetWorkflow.edges : [],
    requireNonEmpty: true,
  });
  if (!validation.valid) {
    throw new Error(`VALIDATION_ERROR: ${validation.errors[0]?.message || "Invalid workflow graph"}`);
  }

  const executionId = crypto.randomUUID();
  const graphHash = computeGraphHash(targetWorkflow);

  // Enqueue durable job for async / production queue modes
  if (input.asyncQueue) {
    const queueMode =
      input.mode === "webhook"
        ? "webhook"
        : input.mode === "scheduled" || input.mode === "api_trigger"
        ? "trigger"
        : "manual";
    const { job, deduplicated } = await durableQueue.enqueue({
      workspaceId: input.workspaceId,
      executionId,
      workflowId: targetWorkflow.id || input.workflowId,
      workflowVersion,
      idempotencyKey: input.idempotencyKey,
      mode: queueMode,
      payload: input.triggerPayload ?? {},
    });
    return {
      executionId: job.executionId,
      workflowId: targetWorkflow.id || input.workflowId,
      workflowVersion,
      executionMode: input.mode,
      graphHash,
      status: "QUEUED",
      queued: true,
      deduplicated,
      jobId: job.id,
    };
  }

  const runtimeMode =
    input.mode === "webhook"
      ? "webhook"
      : input.mode === "scheduled"
      ? "trigger"
      : "manual";

  const runPromise = runServerV2Workflow({
    executionId,
    workflow: targetWorkflow,
    workspaceId: input.workspaceId,
    userId: input.userId,
    mode: runtimeMode,
    executionMode: input.mode,
    graphHash,
    timeoutMs: input.timeoutMs,
    signal: input.signal,
    httpRequestOverride: input.httpRequestOverride,
    getCredentialsOverride: input.getCredentialsOverride,
    triggerPayload: input.triggerPayload,
  });

  if (input.waitForCompletion) {
    const result = await runPromise;
    return {
      executionId,
      workflowId: targetWorkflow.id || input.workflowId,
      workflowVersion,
      executionMode: input.mode,
      graphHash,
      status: (result.status as ExecutionLifecycleStatus) || "FAILED",
      queued: false,
      result,
    };
  }

  void runPromise.catch((err) => {
    console.error("[OVRA Orchestrator Execution Error]", err);
  });

  return {
    executionId,
    workflowId: targetWorkflow.id || input.workflowId,
    workflowVersion,
    executionMode: input.mode,
    graphHash,
    status: "RUNNING",
    queued: false,
  };
}

export async function cancelExecution(
  executionId: string,
  workspaceId: string,
  userId: string
): Promise<{ found: boolean; authorized: boolean; canceled: boolean }> {
  const ownership = await getDurableExecutionOwner(executionId, workspaceId);
  if (ownership.found && !ownership.authorized) {
    return { found: true, authorized: false, canceled: false };
  }
  const aborted = abortServerV2Execution(executionId, "Canceled by user");
  if (UUID_RE.test(executionId)) {
    await withTenantContext(workspaceId, userId, async (tx: any) => {
      if (!tx) return;
      await tx
        .update(executions)
        .set({
          status: "CANCELED",
          finishedAt: new Date(),
          error: "Canceled by user",
        })
        .where(
          and(
            eq(executions.id, executionId as any),
            eq(executions.workspaceId, workspaceId as any)
          )
        );
    }).catch(() => {});
  }
  return { found: ownership.found || aborted, authorized: true, canceled: true };
}

export async function getAuthoritativeExecution(
  executionId: string,
  workspaceId: string
): Promise<{ found: boolean; authorized: boolean; result: ExecutionResult | null }> {
  const ownership = await getDurableExecutionOwner(executionId, workspaceId);
  if (ownership.found && !ownership.authorized) {
    return { found: true, authorized: false, result: null };
  }
  const result = await getDurableExecutionResult(executionId, workspaceId);
  return { found: Boolean(result) || ownership.found, authorized: true, result };
}
