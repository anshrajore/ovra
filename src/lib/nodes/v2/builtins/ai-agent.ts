import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";
import { inferProviderFromModel, type AIProviderId } from "@/lib/ai/provider-router";
import { runBoundedAgentLoop } from "@/lib/ai/agent-runtime";

const ENV_KEY_BY_PROVIDER: Record<AIProviderId, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
};

export const aiAgentNodeV2: NodeDefinition = {
  description: {
    displayName: "AI Agent",
    name: "ovra.aiAgent",
    icon: "Bot",
    group: ["ai"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.model}} (max {{$parameter.maxIterations}} iters)",
    description:
      "Autonomous tool-calling AI agent with bounded iterations, token budget enforcement, and conversation memory.",
    inputs: ["main"],
    outputs: ["main"],
    credentials: [{ name: "aiProviderApi", required: false }],
    properties: [
      {
        displayName: "Model",
        name: "model",
        type: "options",
        default: "gemini-2.5-flash",
        options: [
          { name: "Gemini 2.5 Flash", value: "gemini-2.5-flash" },
          { name: "Gemini 2.5 Pro", value: "gemini-2.5-pro" },
          { name: "GPT-4o Mini", value: "gpt-4o-mini" },
          { name: "Claude 3.5 Sonnet", value: "claude-3-5-sonnet-latest" },
        ],
      },
      {
        displayName: "System Prompt",
        name: "systemPrompt",
        type: "string",
        default: "You are a helpful workflow automation agent.",
      },
      {
        displayName: "User Prompt",
        name: "prompt",
        type: "string",
        required: true,
        default: "Summarize the incoming payload: {{$json}}",
      },
      {
        displayName: "Max Iterations",
        name: "maxIterations",
        type: "number",
        default: 5,
      },
      {
        displayName: "Token Budget",
        name: "tokenBudget",
        type: "number",
        default: 4096,
      },
      {
        displayName: "Memory Window",
        name: "memoryWindow",
        type: "number",
        default: 10,
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    const out: INodeExecutionData[] = [];

    for (let i = 0; i < list.length; i++) {
      const model = ctx.getNodeParameter<string>("model", i, "gemini-2.5-flash");
      const systemPrompt = ctx.getNodeParameter<string>("systemPrompt", i, "");
      const prompt = ctx.getNodeParameter<string>("prompt", i, "");
      const maxIterations = Math.min(20, Math.max(1, Number(ctx.getNodeParameter("maxIterations", i, 5))));
      const tokenBudget = Math.min(32768, Math.max(128, Number(ctx.getNodeParameter("tokenBudget", i, 4096))));
      const memoryWindow = Math.max(0, Number(ctx.getNodeParameter("memoryWindow", i, 10)));

      const provider = inferProviderFromModel(model);
      const envKeyName = ENV_KEY_BY_PROVIDER[provider];
      let apiKey = process.env[envKeyName] || "";
      try {
        const cred = await ctx.getCredentials("aiProviderApi");
        if (cred.apiKey) apiKey = cred.apiKey;
      } catch {
        // Check env fallback
      }

      if (!apiKey) {
        throw new Error(
          `AI Agent (${provider}) requires an aiProviderApi credential or ${envKeyName} environment variable.`
        );
      }

      const workspaceId =
        typeof (ctx as { workspaceId?: unknown }).workspaceId === "string"
          ? ((ctx as { workspaceId?: string }).workspaceId as string)
          : "default-workspace";
      const sessionId =
        typeof (ctx as { executionId?: unknown }).executionId === "string"
          ? ((ctx as { executionId?: string }).executionId as string)
          : "default-session";

      const result = await runBoundedAgentLoop({
        workspaceId,
        sessionId: memoryWindow > 0 ? sessionId : `${sessionId}-ephemeral-${i}`,
        provider,
        model,
        apiKey,
        systemPrompt,
        userPrompt: prompt,
        maxIterations,
        tokenBudget,
        transport: async (req) => {
          const res = await ctx.httpRequest({
            method: req.method,
            url: req.url,
            headers: req.headers,
            body: req.body,
          });
          return {
            statusCode: res.statusCode,
            body: res.body,
          };
        },
      });

      if (result.status === "BUDGET_EXHAUSTED") {
        throw new Error(`AI Agent token budget exceeded (${result.tokensUsed} > ${tokenBudget})`);
      }

      out.push({
        json: {
          output: result.outputText,
          status: result.status,
          provider: result.provider,
          model: result.model,
          iterationsUsed: result.iterationsUsed,
          maxIterations,
          memoryWindow,
          tokensUsed: result.tokensUsed,
          toolTrace: result.toolTrace,
          ...(result.pendingApprovalTool ? { pendingApprovalTool: result.pendingApprovalTool } : {}),
        },
        pairedItem: { item: i },
      });
    }

    return [out];
  },
};
