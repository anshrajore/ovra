import type { NodeDefinition } from "../types";

export const linearNodeV2: NodeDefinition = {
  description: {
    displayName: "Linear",
    name: "ovra.linear",
    icon: "CheckSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "GraphQL Query / Mutation",
    description: "Query issues and create tasks in Linear via GraphQL API.",
    credentials: [{ name: "linearApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.linear.app",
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
          { name: "Execute GraphQL", value: "graphql", routing: { request: { method: "POST", url: "/graphql" } } },
        ],
      },
      {
        displayName: "GraphQL Query",
        name: "query",
        type: "string",
        default: "{ viewer { id name } }",
        routing: { send: { type: "body", property: "query" } },
      },
    ],
  },
};
