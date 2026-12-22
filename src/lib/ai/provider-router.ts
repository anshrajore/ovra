export type AIProviderId = "openai" | "gemini" | "anthropic";

export interface AIToolSchema {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface AIToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AIProviderMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
  name?: string;
}

export interface AIProviderRequest {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  messages: AIProviderMessage[];
  tools?: AIToolSchema[];
  structuredOutputSchema?: Record<string, unknown>;
  temperature?: number;
}

export interface AIProviderResponse {
  provider: AIProviderId;
  model: string;
  outputText: string;
  toolCalls: AIToolCall[];
  tokensUsed: number;
}

export type TransportFn = (req: {
  method: "POST";
  url: string;
  headers: Record<string, string>;
  body: unknown;
}) => Promise<{ statusCode: number; body: unknown }>;

export function inferProviderFromModel(model: string): AIProviderId {
  const m = model.toLowerCase();
  if (m.includes("claude") || m.includes("anthropic")) return "anthropic";
  if (m.includes("gpt") || m.includes("o1") || m.includes("o3") || m.includes("o4") || m.includes("openai")) {
    return "openai";
  }
  return "gemini";
}

/**
 * Unified model-provider router for OpenAI (Responses API), Google Gemini, and Anthropic Claude.
 */
export async function invokeModelProvider(
  req: AIProviderRequest,
  transport: TransportFn
): Promise<AIProviderResponse> {
  if (!req.apiKey) {
    throw new Error(`Missing API key for provider "${req.provider}".`);
  }

  if (req.provider === "openai") {
    const body: Record<string, unknown> = {
      model: req.model || "gpt-4o-mini",
      input: req.messages.map((m) => ({
        role: m.role === "tool" ? "user" : m.role,
        content: m.role === "tool" ? `Tool (${m.name}) result: ${m.content}` : m.content,
      })),
      temperature: req.temperature ?? 0.2,
    };

    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({
        type: "function",
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      }));
    }
    if (req.structuredOutputSchema) {
      body.text = {
        format: {
          type: "json_schema",
          name: "ovra_structured_output",
          schema: req.structuredOutputSchema,
        },
      };
    }

    const res = await transport({
      method: "POST",
      url: "https://api.openai.com/v1/responses",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${req.apiKey}`,
      },
      body,
    });

    const data = (res.body || {}) as any;
    const outputItems = Array.isArray(data.output) ? data.output : [];
    const toolCalls: AIToolCall[] = outputItems
      .filter((o: any) => o.type === "function_call")
      .map((o: any) => ({
        id: String(o.call_id || o.id || `call_${Date.now()}`),
        name: String(o.name || ""),
        arguments:
          typeof o.arguments === "string"
            ? JSON.parse(o.arguments || "{}")
            : (o.arguments as Record<string, unknown>) || {},
      }));

    const outputText =
      data.output_text ||
      outputItems
        .filter((o: any) => o.type === "message")
        .flatMap((o: any) => o.content || [])
        .map((c: any) => c.text || "")
        .join("") ||
      "";

    const tokensUsed =
      Number(data.usage?.total_tokens) ||
      Number(data.usage?.input_tokens || 0) + Number(data.usage?.output_tokens || 0) ||
      0;

    return { provider: "openai", model: req.model, outputText, toolCalls, tokensUsed };
  }

  if (req.provider === "anthropic") {
    const systemMsg = req.messages.find((m) => m.role === "system")?.content;
    const nonSystem = req.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.role === "tool" ? `Tool (${m.name}) result: ${m.content}` : m.content,
      }));

    const body: Record<string, unknown> = {
      model: req.model || "claude-3-5-sonnet-latest",
      max_tokens: 1024,
      ...(systemMsg ? { system: systemMsg } : {}),
      messages: nonSystem,
    };

    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }

    const res = await transport({
      method: "POST",
      url: "https://api.anthropic.com/v1/messages",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": req.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body,
    });

    const data = (res.body || {}) as any;
    const blocks = Array.isArray(data.content) ? data.content : [];
    const toolCalls: AIToolCall[] = blocks
      .filter((b: any) => b.type === "tool_use")
      .map((b: any) => ({
        id: String(b.id || `tool_${Date.now()}`),
        name: String(b.name || ""),
        arguments: (b.input as Record<string, unknown>) || {},
      }));
    const outputText = blocks
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text || "")
      .join("");
    const tokensUsed =
      Number(data.usage?.input_tokens || 0) + Number(data.usage?.output_tokens || 0);

    return { provider: "anthropic", model: req.model, outputText, toolCalls, tokensUsed };
  }

  // Default: Google Gemini
  const systemText = req.messages.find((m) => m.role === "system")?.content;
  const userText = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");

  const body: Record<string, unknown> = {
    contents: [
      {
        parts: [{ text: systemText ? `${systemText}\n\n${userText}` : userText }],
      },
    ],
    generationConfig: {
      temperature: req.temperature ?? 0.2,
    },
  };

  if (req.tools?.length) {
    body.tools = [
      {
        functionDeclarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
    ];
  }

  const modelId = req.model || "gemini-2.5-flash";
  const res = await transport({
    method: "POST",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": req.apiKey,
    },
    body,
  });

  const data = (res.body || {}) as any;
  const parts = data.candidates?.[0]?.content?.parts || [];
  const toolCalls: AIToolCall[] = parts
    .filter((p: any) => p.functionCall)
    .map((p: any, idx: number) => ({
      id: `gem_call_${idx}`,
      name: String(p.functionCall.name || ""),
      arguments: (p.functionCall.args as Record<string, unknown>) || {},
    }));
  const outputText = parts
    .filter((p: any) => typeof p.text === "string")
    .map((p: any) => p.text)
    .join("");
  const tokensUsed = Number(data.usageMetadata?.totalTokenCount || 0);

  return { provider: "gemini", model: modelId, outputText, toolCalls, tokensUsed };
}
