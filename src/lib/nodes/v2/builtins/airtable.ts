import type { NodeDefinition } from "../types";

export const airtableNodeV2: NodeDefinition = {
  description: {
    displayName: "Airtable",
    name: "ovra.airtable",
    icon: "Table",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create records in Airtable bases.",
    credentials: [{ name: "airtableApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.airtable.com/v0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listRecords",
        noDataExpression: true,
        options: [
          { name: "List Records", value: "listRecords", routing: { request: { method: "GET", url: "/{{baseId}}/{{tableId}}" } } },
          { name: "Create Record", value: "createRecord", routing: { request: { method: "POST", url: "/{{baseId}}/{{tableId}}" } } },
        ],
      },
      { displayName: "Base ID", name: "baseId", type: "string", required: true, default: "" },
      { displayName: "Table ID or Name", name: "tableId", type: "string", required: true, default: "" },
      {
        displayName: "Fields (JSON)",
        name: "fields",
        type: "json",
        default: {},
        displayOptions: { show: { operation: ["createRecord"] } },
        routing: { send: { type: "body", property: "fields" } },
      },
    ],
  },
};
