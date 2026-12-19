import type { NodeDefinition } from "../types";

export const openAiNodeV2: NodeDefinition = {
  description: {
    displayName: "OpenAI",
    name: "ovra.openai",
    icon: "Sparkles",
    group: ["ai"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Generate chat completions and embeddings via the OpenAI API.",
    credentials: [{ name: "openAiApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.openai.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "chatCompletion",
        noDataExpression: true,
        options: [
          { name: "Chat Completion", value: "chatCompletion", routing: { request: { method: "POST", url: "/chat/completions" } } },
          { name: "Create Embedding", value: "createEmbedding", routing: { request: { method: "POST", url: "/embeddings" } } },
        ],
      },
      {
        displayName: "Model",
        name: "model",
        type: "string",
        default: "gpt-4o-mini",
        routing: { send: { type: "body", property: "model" } },
      },
      {
        displayName: "Messages (JSON)",
        name: "messages",
        type: "json",
        default: [{ role: "user", content: "Summarize input" }],
        displayOptions: { show: { operation: ["chatCompletion"] } },
        routing: { send: { type: "body", property: "messages" } },
      },
      {
        displayName: "Input Text",
        name: "input",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["createEmbedding"] } },
        routing: { send: { type: "body", property: "input" } },
      },
    ],
  },
};
