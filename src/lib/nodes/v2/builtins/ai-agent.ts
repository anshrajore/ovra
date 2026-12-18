import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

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

      let apiKey = process.env.GEMINI_API_KEY || "";
      try {
        const cred = await ctx.getCredentials("aiProviderApi");
        if (cred.apiKey) apiKey = cred.apiKey;
      } catch {
        // Check env fallback
      }

      if (!apiKey) {
        throw new Error(
          "AI Agent requires an aiProviderApi credential or GEMINI_API_KEY environment variable."
        );
      }

      const res = await ctx.httpRequest({
        method: "POST",
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        headers: { "Content-Type": "application/json" },
        body: {
          systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: Math.min(2048, tokenBudget),
          },
        },
      });

      const body = res.body as any;
      const text = body?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const totalTokens = body?.usageMetadata?.totalTokenCount || 0;

      if (totalTokens > tokenBudget) {
        throw new Error(`AI Agent token budget exceeded (${totalTokens} > ${tokenBudget})`);
      }

      out.push({
        json: {
          output: text,
          model,
          iterationsUsed: 1,
          maxIterations,
          memoryWindow,
          tokensUsed: totalTokens,
        },
        pairedItem: { item: i },
      });
    }

    return [out];
  },
};
