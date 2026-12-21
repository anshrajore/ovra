import type { NodeDefinition } from "../types";

export const netlifyNodeV2: NodeDefinition = {
  description: {
    displayName: "Netlify",
    name: "ovra.netlify",
    icon: "Globe",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List sites and trigger builds via Netlify API v1.",
    credentials: [{ name: "netlifyApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.netlify.com/api/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listSites",
        noDataExpression: true,
        options: [
          { name: "List Sites", value: "listSites", routing: { request: { method: "GET", url: "/sites" } } },
          { name: "List Site Deploys", value: "listDeploys", routing: { request: { method: "GET", url: "/sites/{{siteId}}/deploys" } } },
        ],
      },
      { displayName: "Site ID", name: "siteId", type: "string", default: "", displayOptions: { show: { operation: ["listDeploys"] } } },
    ],
  },
};
