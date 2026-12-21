import type { NodeDefinition } from "../types";

export const vercelNodeV2: NodeDefinition = {
  description: {
    displayName: "Vercel",
    name: "ovra.vercel",
    icon: "Triangle",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List projects and deployments via Vercel REST API.",
    credentials: [{ name: "vercelApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.vercel.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listDeployments",
        noDataExpression: true,
        options: [
          { name: "List Deployments", value: "listDeployments", routing: { request: { method: "GET", url: "/v6/deployments" } } },
          { name: "List Projects", value: "listProjects", routing: { request: { method: "GET", url: "/v9/projects" } } },
        ],
      },
      {
        displayName: "Project ID",
        name: "projectId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["listDeployments"] } },
        routing: { send: { type: "query", property: "projectId" } },
      },
    ],
  },
};
