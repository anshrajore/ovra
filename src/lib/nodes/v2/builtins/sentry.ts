import type { NodeDefinition } from "../types";

export const sentryNodeV2: NodeDefinition = {
  description: {
    displayName: "Sentry",
    name: "ovra.sentry",
    icon: "Bug",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List project issues and events via Sentry REST API.",
    credentials: [{ name: "sentryApi", required: true }],
    requestDefaults: {
      baseURL: "https://sentry.io/api/0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listIssues",
        noDataExpression: true,
        options: [
          { name: "List Issues", value: "listIssues", routing: { request: { method: "GET", url: "/projects/{{orgSlug}}/{{projectSlug}}/issues/" } } },
        ],
      },
      { displayName: "Organization Slug", name: "orgSlug", type: "string", required: true, default: "" },
      { displayName: "Project Slug", name: "projectSlug", type: "string", required: true, default: "" },
    ],
  },
};
