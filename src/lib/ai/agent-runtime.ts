import {
  inferProviderFromModel,
  invokeModelProvider,
  type AIProviderId,
  type AIProviderMessage,
  type AIToolSchema,
  type TransportFn,
} from "./provider-router";
import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";
import type { WorkflowDefinition } from "@/lib/types/workflow";

export interface AgentToolHandler {
  schema: AIToolSchema;
  requiresApproval?: boolean;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

export interface AgentLoopOptions {
  workspaceId: string;
  sessionId?: string;
  provider?: AIProviderId;
  model: string;
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  maxIterations?: number;
  tokenBudget?: number;
  allowedTools?: string[];
  tools?: Record<string, AgentToolHandler>;
  transport: TransportFn;
}

export interface AgentLoopResult {
  status: "COMPLETED" | "BUDGET_EXHAUSTED" | "MAX_ITERATIONS" | "APPROVAL_REQUIRED" | "PERMISSION_DENIED";
  provider: AIProviderId;
  model: string;
  outputText: string;
  iterationsUsed: number;
  tokensUsed: number;
  toolTrace: Array<{ tool: string; args: Record<string, unknown>; result?: unknown; status: string }>;
  pendingApprovalTool?: { name: string; args: Record<string, unknown> };
}

/**
 * Workspace-isolated agent memory store (`workspaceId:sessionId`).
 */
class WorkspaceAgentMemoryStore {
  private store = new Map<string, AIProviderMessage[]>();

  private key(workspaceId: string, sessionId: string): string {
    return `${workspaceId}:${sessionId}`;
  }

  getHistory(workspaceId: string, sessionId: string): AIProviderMessage[] {
    return [...(this.store.get(this.key(workspaceId, sessionId)) || [])];
  }

  append(workspaceId: string, sessionId: string, messages: AIProviderMessage[]): void {
    const k = this.key(workspaceId, sessionId);
    const existing = this.store.get(k) || [];
    this.store.set(k, [...existing, ...messages].slice(-40));
  }
}

export const workspaceAgentMemory = new WorkspaceAgentMemoryStore();

/**
 * Executes a bounded multi-step tool-calling agent loop with:
 * - Multi-provider routing (OpenAI, Gemini, Anthropic)
 * - Tool allowlist enforcement & human approval gates
 * - Iteration & token budget enforcement
 * - Workspace-isolated memory
 */
export async function runBoundedAgentLoop(options: AgentLoopOptions): Promise<AgentLoopResult> {
  const provider = options.provider || inferProviderFromModel(options.model);
  const maxIterations = Math.min(10, Math.max(1, options.maxIterations ?? 5));
  const tokenBudget = Math.max(256, options.tokenBudget ?? 8192);
  const sessionId = options.sessionId || "default";

  const history = workspaceAgentMemory.getHistory(options.workspaceId, sessionId);
  const messages: AIProviderMessage[] = [
    { role: "system", content: options.systemPrompt },
    ...history,
    { role: "user", content: options.userPrompt },
  ];

  const allowedSet = options.allowedTools ? new Set(options.allowedTools) : null;
  const toolSchemas: AIToolSchema[] = Object.values(options.tools || {})
    .filter((t) => !allowedSet || allowedSet.has(t.schema.name))
    .map((t) => t.schema);

  let iterationsUsed = 0;
  let tokensUsed = 0;
  const toolTrace: AgentLoopResult["toolTrace"] = [];
  let lastOutput = "";

  while (iterationsUsed < maxIterations) {
    iterationsUsed += 1;

    const response = await invokeModelProvider(
      {
        provider,
        model: options.model,
        apiKey: options.apiKey,
        messages,
        tools: toolSchemas,
      },
      options.transport
    );

    tokensUsed += response.tokensUsed;
    lastOutput = response.outputText;

    if (tokensUsed > tokenBudget) {
      return {
        status: "BUDGET_EXHAUSTED",
        provider,
        model: options.model,
        outputText: lastOutput,
        iterationsUsed,
        tokensUsed,
        toolTrace,
      };
    }

    if (response.toolCalls.length === 0) {
      workspaceAgentMemory.append(options.workspaceId, sessionId, [
        { role: "user", content: options.userPrompt },
        { role: "assistant", content: lastOutput },
      ]);
      return {
        status: "COMPLETED",
        provider,
        model: options.model,
        outputText: lastOutput,
        iterationsUsed,
        tokensUsed,
        toolTrace,
      };
    }

    for (const call of response.toolCalls) {
      if (allowedSet && !allowedSet.has(call.name)) {
        toolTrace.push({ tool: call.name, args: call.arguments, status: "PERMISSION_DENIED" });
        return {
          status: "PERMISSION_DENIED",
          provider,
          model: options.model,
          outputText: `Tool "${call.name}" is not authorized for this agent.`,
          iterationsUsed,
          tokensUsed,
          toolTrace,
        };
      }

      const handler = options.tools?.[call.name];
      if (!handler) {
        messages.push({
          role: "tool",
          name: call.name,
          toolCallId: call.id,
          content: JSON.stringify({ error: `Unknown tool: ${call.name}` }),
        });
        continue;
      }

      if (handler.requiresApproval) {
        toolTrace.push({ tool: call.name, args: call.arguments, status: "APPROVAL_REQUIRED" });
        return {
          status: "APPROVAL_REQUIRED",
          provider,
          model: options.model,
          outputText: `Approval required before executing tool "${call.name}".`,
          iterationsUsed,
          tokensUsed,
          toolTrace,
          pendingApprovalTool: { name: call.name, args: call.arguments },
        };
      }

      const toolResult = await handler.execute(call.arguments);
      toolTrace.push({ tool: call.name, args: call.arguments, result: toolResult, status: "EXECUTED" });
      messages.push({
        role: "tool",
        name: call.name,
        toolCallId: call.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    status: "MAX_ITERATIONS",
    provider,
    model: options.model,
    outputText: lastOutput,
    iterationsUsed,
    tokensUsed,
    toolTrace,
  };
}

/**
 * Validates AI-generated workflow patches before they are allowed onto the Studio canvas.
 */
export function validateAiWorkflowPatch(patch: {
  nodes: WorkflowDefinition["nodes"];
  edges: WorkflowDefinition["edges"];
}) {
  return validateWorkflowGraph({
    nodes: patch.nodes,
    edges: patch.edges,
    requireNonEmpty: true,
  });
}
