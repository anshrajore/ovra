import type { NodeDefinition } from "../types";

export const geminiNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Gemini",
    name: "ovra.gemini",
    icon: "Sparkles",
    group: ["ai"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.model}}",
    description: "Run multimodal generation with Google Gemini REST API.",
    credentials: [{ name: "googleGeminiApi", required: true }],
    requestDefaults: {
      baseURL: "https://generativelanguage.googleapis.com/v1beta",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "generateContent",
        noDataExpression: true,
        options: [
          {
            name: "Generate Content",
            value: "generateContent",
            routing: { request: { method: "POST", url: "/models/{{model}}:generateContent" } },
          },
        ],
      },
      { displayName: "Model", name: "model", type: "string", default: "gemini-2.5-flash" },
      {
        displayName: "Contents (JSON)",
        name: "contents",
        type: "json",
        default: [{ parts: [{ text: "Analyze workflow item" }] }],
        routing: { send: { type: "body", property: "contents" } },
      },
    ],
  },
};
