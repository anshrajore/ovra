import type { NodeDefinition } from "../types";

export const anthropicNodeV2: NodeDefinition = {
  description: {
    displayName: "Anthropic Claude",
    name: "ovra.anthropic",
    icon: "Sparkles",
    group: ["ai"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.model}}",
    description: "Generate completions with Anthropic Claude Messages API.",
    credentials: [{ name: "anthropicApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.anthropic.com/v1",
      headers: {
        "Content-Type": "application/json",
        "anthropic-version": "2023-06-01",
      },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "createMessage",
        noDataExpression: true,
        options: [
          { name: "Create Message", value: "createMessage", routing: { request: { method: "POST", url: "/messages" } } },
        ],
      },
      {
        displayName: "Model",
        name: "model",
        type: "string",
        default: "claude-3-5-sonnet-latest",
        routing: { send: { type: "body", property: "model" } },
      },
      {
        displayName: "Max Tokens",
        name: "max_tokens",
        type: "number",
        default: 1024,
        routing: { send: { type: "body", property: "max_tokens" } },
      },
      {
        displayName: "Messages (JSON)",
        name: "messages",
        type: "json",
        default: [{ role: "user", content: "Hello Claude" }],
        routing: { send: { type: "body", property: "messages" } },
      },
    ],
  },
};
