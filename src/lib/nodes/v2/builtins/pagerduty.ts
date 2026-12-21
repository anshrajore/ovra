import type { NodeDefinition } from "../types";

export const pagerDutyNodeV2: NodeDefinition = {
  description: {
    displayName: "PagerDuty",
    name: "ovra.pagerDuty",
    icon: "Bell",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create incidents via PagerDuty REST API v2.",
    credentials: [{ name: "pagerDutyApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.pagerduty.com",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/vnd.pagerduty+json;version=2",
      },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listIncidents",
        noDataExpression: true,
        options: [
          { name: "List Incidents", value: "listIncidents", routing: { request: { method: "GET", url: "/incidents" } } },
          { name: "Create Incident", value: "createIncident", routing: { request: { method: "POST", url: "/incidents" } } },
        ],
      },
      {
        displayName: "Incident (JSON)",
        name: "incident",
        type: "json",
        default: { type: "incident", title: "OVRA Alert" },
        displayOptions: { show: { operation: ["createIncident"] } },
        routing: { send: { type: "body", property: "incident" } },
      },
    ],
  },
};
