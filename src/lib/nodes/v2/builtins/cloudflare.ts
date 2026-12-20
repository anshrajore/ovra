import type { NodeDefinition } from "../types";

export const cloudflareNodeV2: NodeDefinition = {
  description: {
    displayName: "Cloudflare",
    name: "ovra.cloudflare",
    icon: "Globe",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Manage zones and purge cache via the Cloudflare v4 API.",
    credentials: [{ name: "cloudflareApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.cloudflare.com/client/v4",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listZones",
        noDataExpression: true,
        options: [
          { name: "List Zones", value: "listZones", routing: { request: { method: "GET", url: "/zones" } } },
          { name: "Purge Cache", value: "purgeCache", routing: { request: { method: "POST", url: "/zones/{{zoneId}}/purge_cache" } } },
        ],
      },
      { displayName: "Zone ID", name: "zoneId", type: "string", default: "", displayOptions: { show: { operation: ["purgeCache"] } } },
      {
        displayName: "Purge Everything",
        name: "purge_everything",
        type: "boolean",
        default: true,
        displayOptions: { show: { operation: ["purgeCache"] } },
        routing: { send: { type: "body", property: "purge_everything" } },
      },
    ],
  },
};
