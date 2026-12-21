import type { NodeDefinition } from "../types";

export const figmaNodeV2: NodeDefinition = {
  description: {
    displayName: "Figma",
    name: "ovra.figma",
    icon: "Layers",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Inspect Figma files and comments via Figma REST API v1.",
    credentials: [{ name: "figmaApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.figma.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "getFile",
        noDataExpression: true,
        options: [
          { name: "Get File", value: "getFile", routing: { request: { method: "GET", url: "/files/{{fileKey}}" } } },
          { name: "List Comments", value: "listComments", routing: { request: { method: "GET", url: "/files/{{fileKey}}/comments" } } },
        ],
      },
      { displayName: "File Key", name: "fileKey", type: "string", required: true, default: "" },
    ],
  },
};
