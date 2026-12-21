import type { NodeDefinition } from "../types";

export const digitalOceanNodeV2: NodeDefinition = {
  description: {
    displayName: "DigitalOcean",
    name: "ovra.digitalOcean",
    icon: "Server",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List droplets and databases via DigitalOcean API v2.",
    credentials: [{ name: "digitalOceanApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.digitalocean.com/v2",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listDroplets",
        noDataExpression: true,
        options: [
          { name: "List Droplets", value: "listDroplets", routing: { request: { method: "GET", url: "/droplets" } } },
          { name: "List Databases", value: "listDatabases", routing: { request: { method: "GET", url: "/databases" } } },
        ],
      },
    ],
  },
};
