import type { NodeDefinition } from "../types";

export const pipedriveNodeV2: NodeDefinition = {
  description: {
    displayName: "Pipedrive",
    name: "ovra.pipedrive",
    icon: "Briefcase",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create sales deals via Pipedrive API v1.",
    credentials: [{ name: "pipedriveApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.pipedrive.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listDeals",
        noDataExpression: true,
        options: [
          { name: "List Deals", value: "listDeals", routing: { request: { method: "GET", url: "/deals" } } },
          { name: "Create Deal", value: "createDeal", routing: { request: { method: "POST", url: "/deals" } } },
        ],
      },
      {
        displayName: "Deal Title",
        name: "title",
        type: "string",
        default: "Enterprise Deal",
        displayOptions: { show: { operation: ["createDeal"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};
