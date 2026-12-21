import type { NodeDefinition } from "../types";

export const mondayNodeV2: NodeDefinition = {
  description: {
    displayName: "Monday.com",
    name: "ovra.monday",
    icon: "LayoutGrid",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "GraphQL API v2",
    description: "Query boards and create items via Monday.com GraphQL API.",
    credentials: [{ name: "mondayApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.monday.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "graphql",
        noDataExpression: true,
        options: [
          { name: "Execute GraphQL", value: "graphql", routing: { request: { method: "POST", url: "/v2" } } },
        ],
      },
      {
        displayName: "GraphQL Query",
        name: "query",
        type: "string",
        default: "{ boards(limit:5) { id name } }",
        routing: { send: { type: "body", property: "query" } },
      },
    ],
  },
};
