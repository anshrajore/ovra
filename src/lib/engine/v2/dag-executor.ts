import type { WorkflowDefinition, WorkflowNodeData } from "@/lib/types/workflow";
import { v2NodeRegistry } from "@/lib/nodes/v2/registry";
import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { executeDeclarativeNode } from "@/lib/nodes/v2/declarative-compiler";
import { resolvePinnedVersion } from "@/lib/nodes/v2/versioning";
import { ExpressionEngine } from "@/lib/node-platform/expression-engine";
import type { INodeExecutionContext, INodeExecutionData } from "@/lib/nodes/v2/types";
import type { ExecutionEventPayload } from "@/lib/providers/realtime";

export interface RetryConfig {
  maxTries?: number;
  waitBetweenTriesMs?: number;
  backoffMultiplier?: number;
}

export interface DAGExecutionOptions {
  executionId: string;
  mode: "manual" | "trigger" | "webhook" | "internal";
  triggerItems?: INodeExecutionData[];
  startFromNodeId?: string;
  pinData?: Record<string, INodeExecutionData[]>;
  timeoutMs?: number;
  signal?: AbortSignal;
  getCredentials?: (name: string) => Promise<Record<string, string>>;
  httpRequest?: INodeExecutionContext["httpRequest"];
  onEvent?: (event: ExecutionEventPayload) => void | Promise<void>;
}

export interface DAGNodeRunResult {
  nodeId: string;
  status: "success" | "failed" | "skipped";
  attempts: number;
  durationMs: number;
  outputs: INodeExecutionData[][];
  error?: string;
}

export interface DAGExecutionResult {
  executionId: string;
  workflowId: string;
  status: "SUCCESS" | "SUCCEEDED_WITH_ERRORS" | "FAILED" | "CANCELED";
  nodeResults: Record<string, DAGNodeRunResult>;
  durationMs: number;
  error?: string;
}

/**
 * Server-side Pin Data guard:
 * Pin data is strictly restricted to manual/dev test runs (`mode === "manual"`).
 * Live/published triggers (`webhook`, `trigger`) MUST NEVER be overridden by pinned data.
 */
export function resolvePinnedDataForNode(
  mode: DAGExecutionOptions["mode"],
  nodeId: string,
  pinData?: Record<string, INodeExecutionData[]>
): INodeExecutionData[] | null {
  if (mode !== "manual") {
    return null;
  }
  const pinned = pinData?.[nodeId];
  return Array.isArray(pinned) && pinned.length > 0 ? pinned : null;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Execution canceled"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("Execution canceled"));
      },
      { once: true }
    );
  });
}

export async function executeDAGWorkflow(
  workflow: WorkflowDefinition,
  options: DAGExecutionOptions
): Promise<DAGExecutionResult> {
  registerBuiltinNodesV2();
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 60_000;
  const timeoutTimer = setTimeout(() => controller.abort(new Error("Workflow timeout")), timeoutMs);

  if (options.signal) {
    if (options.signal.aborted) controller.abort(options.signal.reason);
    else options.signal.addEventListener("abort", () => controller.abort(options.signal?.reason), { once: true });
  }

  const nodeMap = new Map<string, WorkflowNodeData>(workflow.nodes.map((n) => [n.id, n]));
  const incomingEdges = new Map<string, typeof workflow.edges>();
  const outgoingEdges = new Map<string, typeof workflow.edges>();
  for (const n of workflow.nodes) {
    incomingEdges.set(n.id, []);
    outgoingEdges.set(n.id, []);
  }
  for (const e of workflow.edges) {
    incomingEdges.get(e.target)?.push(e);
    outgoingEdges.get(e.source)?.push(e);
  }

  const nodeResults: Record<string, DAGNodeRunResult> = {};
  const nodeOutputs = new Map<string, INodeExecutionData[][]>();

  // Determine start nodes (partial execution or root triggers)
  const rootNodes = options.startFromNodeId && nodeMap.has(options.startFromNodeId)
    ? [nodeMap.get(options.startFromNodeId)!]
    : workflow.nodes.filter((n) => (incomingEdges.get(n.id)?.length || 0) === 0);

  const queue: string[] = rootNodes.map((n) => n.id);
  const visited = new Set<string>();
  const resolvedIncomingByTarget = new Map<string, Set<string>>();
  let hasFatalError = false;
  let hasHandledError = false;
  let seq = 0;

  const resolveSourcePortIndex = (
    sourceNodeId: string,
    sourceHandle?: string
  ): number => {
    if (!sourceHandle || sourceHandle === "main" || sourceHandle === "true" || sourceHandle === "yes") {
      return 0;
    }
    if (sourceHandle === "false" || sourceHandle === "no") {
      return 1;
    }
    const srcNode = nodeMap.get(sourceNodeId);
    const srcDef = srcNode ? v2NodeRegistry.get(srcNode.type) : undefined;
    if (srcDef) {
      const idx = srcDef.description.outputs.indexOf(sourceHandle);
      if (idx >= 0) return idx;
    }
    const numeric = Number(sourceHandle);
    if (Number.isInteger(numeric) && numeric >= 0) {
      return numeric;
    }
    return 0;
  };

  const emit = async (
    type: ExecutionEventPayload["type"],
    nodeId?: string,
    data?: Record<string, unknown>
  ) => {
    if (!options.onEvent) return;
    seq += 1;
    await options.onEvent({
      eventId: `${options.executionId}_evt_${seq}`,
      sequenceNumber: seq,
      executionId: options.executionId,
      workflowId: workflow.id,
      type,
      nodeId,
      timestamp: new Date().toISOString(),
      data,
    });
  };

  await emit("execution.started", undefined, { mode: options.mode });

  try {
    while (queue.length > 0) {
      if (controller.signal.aborted) {
        return {
          executionId: options.executionId,
          workflowId: workflow.id,
          status: "CANCELED",
          nodeResults,
          durationMs: Date.now() - startedAt,
          error: "Execution canceled or timed out",
        };
      }

      const nodeId = queue.shift()!;
      if (visited.has(nodeId)) continue;
      const node = nodeMap.get(nodeId);
      if (!node) continue;
      visited.add(nodeId);

      const nodeStart = Date.now();
      await emit("node.started", nodeId, { nodeType: node.type });
      const pinned = resolvePinnedDataForNode(options.mode, nodeId, options.pinData);

      if (pinned) {
        nodeOutputs.set(nodeId, [pinned]);
        nodeResults[nodeId] = {
          nodeId,
          status: "success",
          attempts: 0,
          durationMs: 0,
          outputs: [pinned],
        };
        await emit("node.completed", nodeId, { pinned: true, itemCount: pinned.length });
      } else {
        // Gather inputs by port from upstream edges
        const inEdges = incomingEdges.get(nodeId) || [];
        const inputPorts: INodeExecutionData[][] = [[]];
        if (inEdges.length === 0 || nodeId === options.startFromNodeId) {
          inputPorts[0] = options.triggerItems || [{ json: {} }];
        } else {
          inEdges.forEach((edge, edgeIdx) => {
            const srcOutputs = nodeOutputs.get(edge.source);
            if (!srcOutputs) return;
            const srcPortIdx = resolveSourcePortIndex(edge.source, edge.sourceHandle);
            const items = srcOutputs[srcPortIdx] || [];
            if (!inputPorts[edgeIdx]) inputPorts[edgeIdx] = [];
            inputPorts[edgeIdx].push(...items);
          });
        }

        const def = v2NodeRegistry.get(node.type);
        if (!def) {
          throw new Error(`Node definition not found in v2 registry: ${node.type}`);
        }

        const pinnedVersion = resolvePinnedVersion(def.description, (node.config as any)?.nodeVersion);
        const retryCfg = ((node.config as any)?.retry || {}) as RetryConfig;
        const maxTries = Math.min(5, Math.max(1, retryCfg.maxTries ?? 1));
        const baseWait = retryCfg.waitBetweenTriesMs ?? 200;
        const multiplier = retryCfg.backoffMultiplier ?? 2;

        let attempts = 0;
        let lastErr: Error | null = null;
        let outputs: INodeExecutionData[][] = [[]];

        while (attempts < maxTries) {
          attempts++;
          try {
            const ctx: INodeExecutionContext = {
              executionId: options.executionId,
              workflowId: workflow.id,
              workspaceId: workflow.workspaceId,
              nodeId,
              nodeVersion: pinnedVersion,
              mode: options.mode,
              signal: controller.signal,
              getInputData: (idx = 0) => inputPorts[idx] || [],
              getNodeParameter: <T = unknown>(name: string, itemIdx = 0, fallback?: T): T => {
                const raw = (node.config as Record<string, unknown>)?.[name] ?? fallback;
                if (typeof raw === "string" && raw.includes("{{")) {
                  const prop = def.description.properties.find((p) => p.name === name);
                  if (!prop?.noDataExpression) {
                    return ctx.evaluateExpression(raw, itemIdx) as T;
                  }
                }
                return raw as T;
              },
              getCredentials: options.getCredentials || (async () => ({})),
              evaluateExpression: (expr, itemIdx = 0) => {
                const flatInputs = inputPorts.flat();
                const currentJson = flatInputs[itemIdx]?.json || {};
                const nodeCtx: Record<string, { json?: Record<string, unknown> }> = {};
                for (const [nId, outs] of nodeOutputs.entries()) {
                  const nObj = nodeMap.get(nId);
                  const firstJson = outs[0]?.[0]?.json;
                  if (nObj?.label) nodeCtx[nObj.label] = { json: firstJson };
                  nodeCtx[nId] = { json: firstJson };
                }
                return ExpressionEngine.evaluateExpression(expr, {
                  $json: currentJson,
                  $input: { all: () => flatInputs },
                  $node: nodeCtx,
                });
              },
              httpRequest:
                options.httpRequest ||
                (async () => {
                  throw new Error("httpRequest transport not provided in execution context");
                }),
              isNodeFeatureEnabled: () => true,
              logger: {
                info: () => {},
                warn: () => {},
                error: () => {},
              },
            };

            outputs = def.execute
              ? await def.execute(ctx)
              : await executeDeclarativeNode(def.description, ctx);
            lastErr = null;
            break;
          } catch (err: any) {
            lastErr = err instanceof Error ? err : new Error(String(err));
            if (attempts < maxTries) {
              const jitter = Math.floor(Math.random() * 50);
              const delay = baseWait * Math.pow(multiplier, attempts - 1) + jitter;
              await sleep(delay, controller.signal);
            }
          }
        }

        if (lastErr) {
          const onError = (node.config as any)?.onError || "stopWorkflow";
          nodeResults[nodeId] = {
            nodeId,
            status: "failed",
            attempts,
            durationMs: Date.now() - nodeStart,
            outputs: [[{ json: { error: lastErr.message } }]],
            error: lastErr.message,
          };
          await emit("node.failed", nodeId, { error: lastErr.message, attempts });

          if (onError === "stopWorkflow") {
            hasFatalError = true;
            break;
          } else {
            hasHandledError = true;
            nodeOutputs.set(nodeId, [[{ json: { error: lastErr.message } }]]);
          }
        } else {
          nodeOutputs.set(nodeId, outputs);
          nodeResults[nodeId] = {
            nodeId,
            status: "success",
            attempts,
            durationMs: Date.now() - nodeStart,
            outputs,
          };
          const itemCount = outputs.reduce((acc, port) => acc + port.length, 0);
          await emit("node.completed", nodeId, {
            attempts,
            durationMs: Date.now() - nodeStart,
            itemCount,
          });
        }
      }

      // Enqueue downstream nodes whose active output port produced items,
      // respecting barrier synchronization on multi-input nodes (e.g. Merge).
      const outs = nodeOutputs.get(nodeId) || [[]];
      for (const edge of outgoingEdges.get(nodeId) || []) {
        const portIdx = resolveSourcePortIndex(nodeId, edge.sourceHandle);
        const portItems = outs[portIdx] || [];
        const targetEdges = incomingEdges.get(edge.target) || [];

        if (!resolvedIncomingByTarget.has(edge.target)) {
          resolvedIncomingByTarget.set(edge.target, new Set());
        }
        resolvedIncomingByTarget.get(edge.target)!.add(edge.id || `${edge.source}->${edge.target}`);

        const targetNode = nodeMap.get(edge.target);
        const requiresBarrier =
          targetEdges.length > 1 && targetNode?.type === "ovra.merge";
        const allUpstreamResolved =
          resolvedIncomingByTarget.get(edge.target)!.size >= targetEdges.length;

        if (portItems.length > 0 && !visited.has(edge.target)) {
          if (!requiresBarrier || allUpstreamResolved) {
            if (!queue.includes(edge.target)) {
              queue.push(edge.target);
            }
          }
        }
      }
    }
  } finally {
    clearTimeout(timeoutTimer);
  }

  const finalStatus = hasFatalError ? "FAILED" : hasHandledError ? "SUCCEEDED_WITH_ERRORS" : "SUCCESS";
  const totalDurationMs = Date.now() - startedAt;
  await emit(hasFatalError ? "execution.failed" : "execution.completed", undefined, {
    status: finalStatus,
    durationMs: totalDurationMs,
  });

  return {
    executionId: options.executionId,
    workflowId: workflow.id,
    status: finalStatus,
    nodeResults,
    durationMs: totalDurationMs,
  };
}
