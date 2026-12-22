import crypto from "crypto";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { withTenantContext } from "@/lib/db";
import {
  credentialConnections,
  executionEvents,
  executions,
  nodeExecutions,
} from "@/lib/db/schema";
import { credentialBroker } from "@/lib/security/credential-broker";
import { safeFetch } from "@/lib/runtime/http-transport";
import { supabaseRealtimeProvider } from "@/lib/providers/supabase-realtime";
import type { ExecutionEventPayload } from "@/lib/providers/realtime";
import type { ExecutionResult, NodeExecutionState } from "@/lib/providers/execution";
import type { WorkflowDefinition } from "@/lib/types/workflow";
import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { executeDAGWorkflow } from "./dag-executor";

const serverExecutionResults = new Map<string, ExecutionResult>();
const executionWorkspaceMap = new Map<string, string>();
const activeControllers = new Map<string, AbortController>();

export function getServerV2ExecutionResult(executionId: string): ExecutionResult | undefined {
  return serverExecutionResults.get(executionId);
}

export function abortServerV2Execution(executionId: string, reason = "Canceled by user"): boolean {
  const controller = activeControllers.get(executionId);
  if (controller) {
    controller.abort(new Error(reason));
    return true;
  }
  return false;
}

export async function getDurableExecutionResult(
  executionId: string,
  workspaceId: string
): Promise<ExecutionResult | null> {
  const mem = serverExecutionResults.get(executionId);
  if (mem) {
    const owner = executionWorkspaceMap.get(executionId);
    if (!owner || owner === workspaceId) return mem;
    return null;
  }
  if (!UUID_RE.test(executionId)) return null;

  return await withTenantContext(workspaceId, async (tx: any) => {
    if (!tx) return null;
    const rows = await tx
      .select()
      .from(executions)
      .where(and(eq(executions.id, executionId as any), eq(executions.workspaceId, workspaceId as any)))
      .limit(1);
    if (!rows.length) return null;

    const ex = rows[0];
    const nodeRows = await tx
      .select()
      .from(nodeExecutions)
      .where(
        and(
          eq(nodeExecutions.executionId, executionId as any),
          eq(nodeExecutions.workspaceId, workspaceId as any)
        )
      )
      .orderBy(asc(nodeExecutions.startedAt));

    const nodeResults: Record<string, NodeExecutionState> = {};
    for (const nr of nodeRows) {
      nodeResults[nr.nodeId] = {
        nodeId: nr.nodeId,
        nodeType: nr.nodeType,
        status: nr.status as NodeExecutionState["status"],
        durationMs: nr.durationMs ?? undefined,
        error: nr.errorMessage ?? undefined,
        outputPayload: nr.outputPayload ?? undefined,
      };
    }

    return {
      executionId: ex.id,
      workflowId: ex.workflowId,
      status: ex.status as ExecutionResult["status"],
      startedAt: ex.startedAt instanceof Date ? ex.startedAt.toISOString() : String(ex.startedAt),
      finishedAt: ex.finishedAt instanceof Date ? ex.finishedAt.toISOString() : ex.finishedAt ?? undefined,
      durationMs: ex.durationMs ?? undefined,
      error: ex.error ?? undefined,
      nodeResults,
    };
  });
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getDurableExecutionOwner(
  executionId: string,
  workspaceId: string
): Promise<{ found: boolean; authorized: boolean }> {
  const memWs = executionWorkspaceMap.get(executionId);
  if (memWs) {
    return { found: true, authorized: memWs === workspaceId };
  }
  if (!UUID_RE.test(executionId)) {
    return { found: false, authorized: false };
  }
  const rows = await withTenantContext(workspaceId, async (tx: any) => {
    if (!tx) return [];
    return await tx
      .select({ id: executions.id, workspaceId: executions.workspaceId })
      .from(executions)
      .where(and(eq(executions.id, executionId as any), eq(executions.workspaceId, workspaceId as any)))
      .limit(1);
  });
  return { found: rows.length > 0, authorized: rows.length > 0 };
}

export async function getDurableExecutionEvents(
  executionId: string,
  workspaceId: string,
  since: number
): Promise<ExecutionEventPayload[]> {
  if (UUID_RE.test(executionId)) {
    const rows = await withTenantContext(workspaceId, async (tx: any) => {
      if (!tx) return [];
      return await tx
        .select()
        .from(executionEvents)
        .where(
          and(
            eq(executionEvents.executionId, executionId as any),
            eq(executionEvents.workspaceId, workspaceId as any),
            gt(executionEvents.sequenceNumber, since)
          )
        )
        .orderBy(asc(executionEvents.sequenceNumber));
    });
    if (rows.length > 0) {
      return rows.map((r: any) => ({
        eventId: r.id,
        sequenceNumber: r.sequenceNumber,
        executionId,
        workflowId: String(r.payload?.workflowId || ""),
        type: r.eventType,
        nodeId: r.payload?.nodeId,
        timestamp: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
        data: r.payload?.data,
      }));
    }
  }
  return supabaseRealtimeProvider.getEventsSince(executionId, since);
}

/**
 * Executes a v2 (`ovra.*`) workflow on the server using real credentials,
 * SSRF-guarded `safeFetch`, isolated `ovra.code` sandbox, and live SSE events.
 */
export async function runServerV2Workflow(params: {
  executionId: string;
  workflow: WorkflowDefinition;
  workspaceId: string;
  userId: string;
  mode?: "manual" | "trigger" | "webhook";
  executionMode?: string;
  graphHash?: string;
  workerId?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  httpRequestOverride?: (req: {
    method?: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }) => Promise<{ statusCode: number; headers: Record<string, string>; body: unknown }>;
  getCredentialsOverride?: (connectorName: string) => Promise<Record<string, string>>;
  triggerPayload?: Record<string, unknown>;
}): Promise<ExecutionResult> {
  registerBuiltinNodesV2();
  const startedAt = new Date().toISOString();
  const controller = new AbortController();
  activeControllers.set(params.executionId, controller);

  if (params.signal) {
    if (params.signal.aborted) controller.abort(params.signal.reason);
    else params.signal.addEventListener("abort", () => controller.abort(params.signal?.reason), { once: true });
  }

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  if (params.timeoutMs && params.timeoutMs > 0) {
    timeoutHandle = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error(`Execution timed out after ${params.timeoutMs}ms`));
    }, params.timeoutMs);
  }

  const initial: ExecutionResult = {
    executionId: params.executionId,
    workflowId: params.workflow.id,
    status: "RUNNING",
    startedAt,
    nodeResults: Object.fromEntries(
      params.workflow.nodes.map((n) => [
        n.id,
        { nodeId: n.id, nodeType: n.type, status: "idle" } satisfies NodeExecutionState,
      ])
    ),
  };
  serverExecutionResults.set(params.executionId, initial);
  executionWorkspaceMap.set(params.executionId, params.workspaceId);

  const dbExecId = UUID_RE.test(params.executionId) ? params.executionId : crypto.randomUUID();
  const dbWfId = UUID_RE.test(params.workflow.id) ? params.workflow.id : null;

  if (dbWfId) {
    await withTenantContext(params.workspaceId, params.userId, async (tx: any) => {
      if (!tx) return;
      await tx.insert(executions).values({
        id: dbExecId as any,
        workspaceId: params.workspaceId as any,
        workflowId: dbWfId as any,
        workflowName: params.workflow.name,
        status: "RUNNING",
        triggerType: params.mode || "manual",
        executionMode: params.executionMode || "canvas_test",
        graphHash: params.graphHash ?? null,
        workerId: params.workerId || "local-worker",
        initiatedByUserId: params.userId,
      }).onConflictDoNothing();
    }).catch(() => {});
  }

  const emit = async (evt: ExecutionEventPayload) => {
    if (dbWfId) {
      await withTenantContext(params.workspaceId, params.userId, async (tx: any) => {
        if (!tx) return;
        await tx.insert(executionEvents).values({
          workspaceId: params.workspaceId as any,
          executionId: dbExecId as any,
          sequenceNumber: evt.sequenceNumber,
          eventType: evt.type,
          payload: { workflowId: evt.workflowId, nodeId: evt.nodeId, data: evt.data },
        });
      }).catch(() => {});
    }
    await supabaseRealtimeProvider.emitEvent(evt);
  };

  await emit({
    eventId: `evt_${Date.now()}_start`,
    sequenceNumber: 1,
    executionId: params.executionId,
    workflowId: params.workflow.id,
    type: "execution.started",
    timestamp: startedAt,
    data: { mode: params.mode || "manual" },
  });

  let dagResult;
  try {
    dagResult = await executeDAGWorkflow(params.workflow, {
      executionId: params.executionId,
      mode: params.mode || "manual",
      signal: controller.signal,
      triggerItems: params.triggerPayload ? [{ json: params.triggerPayload }] : [{ json: {} }],
      getCredentials: params.getCredentialsOverride ?? (async (connectorName: string) => {
        const rows = await withTenantContext(params.workspaceId, async (tx: any) => {
          if (!tx) return [];
          return await tx
            .select({ id: credentialConnections.id })
            .from(credentialConnections)
            .where(
              and(
                eq(credentialConnections.workspaceId, params.workspaceId as any),
                eq(credentialConnections.connectorId, connectorName),
                isNull(credentialConnections.revokedAt)
              )
            )
            .limit(1);
        });
        const credId = rows?.[0]?.id;
        if (!credId) {
          throw new Error(`No active ${connectorName} credential connected in this workspace.`);
        }
        const lease = await credentialBroker.acquireLease(credId, {
          workspaceId: params.workspaceId,
          connectorId: connectorName,
          userId: params.userId,
          executionId: params.executionId,
        });
        return lease.decryptedData;
      }),
      httpRequest: params.httpRequestOverride ?? (async (req) => {
        const res = await safeFetch(req.url, {
          method: req.method,
          headers: req.headers,
          body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
          timeoutMs: 15000,
        });
        return {
          statusCode: res.statusCode,
          headers: res.headers,
          body: res.data,
        };
      }),
    onEvent: async (evt) => {
      const current = serverExecutionResults.get(params.executionId);
      if (current && evt.nodeId) {
        const status =
          evt.type === "node.started"
            ? "running"
            : evt.type === "node.completed"
            ? "success"
            : evt.type === "node.failed"
            ? "failed"
            : "skipped";
        current.nodeResults[evt.nodeId] = {
          nodeId: evt.nodeId,
          nodeType: String(evt.data?.nodeType || ""),
          status,
          durationMs: typeof evt.data?.durationMs === "number" ? evt.data.durationMs : undefined,
          error: typeof evt.data?.error === "string" ? evt.data.error : undefined,
          outputPayload: evt.data?.outputs as Record<string, unknown> | undefined,
        };
      }
      await emit(evt);
    },
  });
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    activeControllers.delete(params.executionId);
  }

  const finishedAt = new Date().toISOString();
  const mappedStatus: ExecutionResult["status"] = timedOut
    ? ("TIMED_OUT" as ExecutionResult["status"])
    : controller.signal.aborted
    ? "CANCELED"
    : dagResult.status === "SUCCEEDED_WITH_ERRORS"
    ? "SUCCESS"
    : dagResult.status;

  const finalResult: ExecutionResult = {
    executionId: params.executionId,
    workflowId: params.workflow.id,
    status: mappedStatus,
    startedAt,
    finishedAt,
    durationMs: dagResult.durationMs,
    error: dagResult.error,
    nodeResults: Object.fromEntries(
      Object.entries(dagResult.nodeResults).map(([id, nr]) => [
        id,
        {
          nodeId: id,
          nodeType: params.workflow.nodes.find((n) => n.id === id)?.type || "",
          status: nr.status,
          durationMs: nr.durationMs,
          error: nr.error,
          outputPayload: { items: nr.outputs?.[0] || [] },
        } satisfies NodeExecutionState,
      ])
    ),
  };
  serverExecutionResults.set(params.executionId, finalResult);

  if (dbWfId) {
    await withTenantContext(params.workspaceId, params.userId, async (tx: any) => {
      if (!tx) return;
      await tx
        .update(executions)
        .set({
          status: mappedStatus,
          finishedAt: new Date(finishedAt),
          durationMs: dagResult.durationMs,
          error: dagResult.error ?? null,
        })
        .where(
          and(
            eq(executions.id, dbExecId as any),
            eq(executions.workspaceId, params.workspaceId as any)
          )
        );
      for (const [nodeId, nr] of Object.entries(dagResult.nodeResults)) {
        const wfNode = params.workflow.nodes.find((n) => n.id === nodeId);
        await tx.insert(nodeExecutions).values({
          workspaceId: params.workspaceId as any,
          executionId: dbExecId as any,
          nodeId,
          nodeType: wfNode?.type || "unknown",
          nodeLabel: wfNode?.label || nodeId,
          status: nr.status,
          outputPayload: { items: nr.outputs?.[0] || [] },
          durationMs: nr.durationMs,
          errorMessage: nr.error ?? null,
          retryCount: Math.max(0, nr.attempts - 1),
          finishedAt: new Date(finishedAt),
        });
      }
    }).catch(() => {});
  }

  await emit({
    eventId: `evt_${Date.now()}_done`,
    sequenceNumber: 99999,
    executionId: params.executionId,
    workflowId: params.workflow.id,
    type: mappedStatus === "FAILED" ? "execution.failed" : "execution.completed",
    timestamp: finishedAt,
    data: { status: finalResult.status, durationMs: finalResult.durationMs, error: finalResult.error },
  });

  return finalResult;
}
