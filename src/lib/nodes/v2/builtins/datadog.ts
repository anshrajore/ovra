import type { NodeDefinition } from "../types";

export const datadogNodeV2: NodeDefinition = {
  description: {
    displayName: "Datadog",
    name: "ovra.datadog",
    icon: "Activity",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List monitors and submit events via Datadog API.",
    credentials: [{ name: "datadogApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.datadoghq.com/api/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listMonitors",
        noDataExpression: true,
        options: [
          { name: "List Monitors", value: "listMonitors", routing: { request: { method: "GET", url: "/monitor" } } },
          { name: "Post Event", value: "postEvent", routing: { request: { method: "POST", url: "/events" } } },
        ],
      },
      {
        displayName: "Event Title",
        name: "title",
        type: "string",
        default: "OVRA Workflow Event",
        displayOptions: { show: { operation: ["postEvent"] } },
        routing: { send: { type: "body", property: "title" } },
      },
      {
        displayName: "Event Text",
        name: "text",
        type: "string",
        default: "Triggered by OVRA",
        displayOptions: { show: { operation: ["postEvent"] } },
        routing: { send: { type: "body", property: "text" } },
      },
    ],
  },
};
