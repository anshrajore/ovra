import type { NodeDefinition } from "../types";

export const typeformNodeV2: NodeDefinition = {
  description: {
    displayName: "Typeform",
    name: "ovra.typeform",
    icon: "FileCheck2",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Fetch form submissions via Typeform Responses API.",
    credentials: [{ name: "typeformApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.typeform.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listResponses",
        noDataExpression: true,
        options: [
          { name: "List Responses", value: "listResponses", routing: { request: { method: "GET", url: "/forms/{{formId}}/responses" } } },
        ],
      },
      { displayName: "Form ID", name: "formId", type: "string", required: true, default: "" },
    ],
  },
};
