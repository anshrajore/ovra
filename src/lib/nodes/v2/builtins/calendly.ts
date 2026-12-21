import type { NodeDefinition } from "../types";

export const calendlyNodeV2: NodeDefinition = {
  description: {
    displayName: "Calendly",
    name: "ovra.calendly",
    icon: "Calendar",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List scheduled events via Calendly API v2.",
    credentials: [{ name: "calendlyApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.calendly.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listEvents",
        noDataExpression: true,
        options: [
          { name: "List Scheduled Events", value: "listEvents", routing: { request: { method: "GET", url: "/scheduled_events" } } },
        ],
      },
      {
        displayName: "User URI",
        name: "user",
        type: "string",
        default: "",
        routing: { send: { type: "query", property: "user" } },
      },
    ],
  },
};
