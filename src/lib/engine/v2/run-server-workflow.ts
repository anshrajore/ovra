import { and, eq, isNull } from "drizzle-orm";
import { withTenantContext } from "@/lib/db";
import { credentialConnections } from "@/lib/db/schema";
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

export function getServerV2ExecutionResult(executionId: string): ExecutionResult | undefined {
  return serverExecutionResults.get(executionId);
}

export function getServerV2ExecutionWorkspace(executionId: string): string | undefined {
  return executionWorkspaceMap.get(executionId);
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
  triggerPayload?: Record<string, unknown>;
}): Promise<ExecutionResult> {
  registerBuiltinNodesV2();
  const startedAt = new Date().toISOString();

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

  const emit = async (evt: ExecutionEventPayload) => {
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

  const dagResult = await executeDAGWorkflow(params.workflow, {
    executionId: params.executionId,
    mode: params.mode || "manual",
    triggerItems: params.triggerPayload ? [{ json: params.triggerPayload }] : [{ json: {} }],
    getCredentials: async (connectorName: string) => {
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
    },
    httpRequest: async (req) => {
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
    },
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

  const finishedAt = new Date().toISOString();
  const mappedStatus: ExecutionResult["status"] =
    dagResult.status === "SUCCEEDED_WITH_ERRORS" ? "SUCCESS" : dagResult.status;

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
