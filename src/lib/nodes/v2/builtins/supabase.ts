import type { NodeDefinition } from "../types";

export const supabaseNodeV2: NodeDefinition = {
  description: {
    displayName: "Supabase",
    name: "ovra.supabase",
    icon: "Database",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Select and insert rows via Supabase PostgREST API.",
    credentials: [{ name: "supabaseApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{projectRef}}.supabase.co/rest/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "selectRows",
        noDataExpression: true,
        options: [
          { name: "Select Rows", value: "selectRows", routing: { request: { method: "GET", url: "/{{table}}" } } },
          { name: "Insert Row", value: "insertRow", routing: { request: { method: "POST", url: "/{{table}}" } } },
        ],
      },
      { displayName: "Project Ref", name: "projectRef", type: "string", required: true, default: "" },
      { displayName: "Table Name", name: "table", type: "string", required: true, default: "" },
      {
        displayName: "Row Payload (JSON)",
        name: "row",
        type: "json",
        default: {},
        displayOptions: { show: { operation: ["insertRow"] } },
        routing: { request: { body: "={{$parameter.row}}" } },
      },
    ],
  },
};
