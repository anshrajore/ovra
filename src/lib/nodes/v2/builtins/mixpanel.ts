import type { NodeDefinition } from "../types";

export const mixpanelNodeV2: NodeDefinition = {
  description: {
    displayName: "Mixpanel",
    name: "ovra.mixpanel",
    icon: "LineChart",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Track analytics events via Mixpanel Ingestion API.",
    credentials: [{ name: "mixpanelApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.mixpanel.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "track",
        noDataExpression: true,
        options: [
          { name: "Track Event", value: "track", routing: { request: { method: "POST", url: "/track" } } },
        ],
      },
      {
        displayName: "Events (JSON Array)",
        name: "events",
        type: "json",
        default: [{ event: "ovra_run" }],
        routing: { request: { body: "={{$parameter.events}}" } },
      },
    ],
  },
};
