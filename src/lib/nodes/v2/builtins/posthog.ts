import type { NodeDefinition } from "../types";

export const postHogNodeV2: NodeDefinition = {
  description: {
    displayName: "PostHog",
    name: "ovra.postHog",
    icon: "BarChart3",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Capture product analytics events via PostHog API.",
    credentials: [{ name: "postHogApi", required: true }],
    requestDefaults: {
      baseURL: "https://us.i.posthog.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "capture",
        noDataExpression: true,
        options: [
          { name: "Capture Event", value: "capture", routing: { request: { method: "POST", url: "/capture/" } } },
        ],
      },
      { displayName: "Event Name", name: "event", type: "string", default: "workflow_executed", routing: { send: { type: "body", property: "event" } } },
      { displayName: "Distinct ID", name: "distinct_id", type: "string", default: "user_1", routing: { send: { type: "body", property: "distinct_id" } } },
    ],
  },
};
