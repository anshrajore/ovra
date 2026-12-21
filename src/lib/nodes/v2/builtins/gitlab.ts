import type { NodeDefinition } from "../types";

export const gitLabNodeV2: NodeDefinition = {
  description: {
    displayName: "GitLab",
    name: "ovra.gitlab",
    icon: "GitBranch",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create issues in GitLab projects.",
    credentials: [{ name: "gitLabApi", required: true }],
    requestDefaults: {
      baseURL: "https://gitlab.com/api/v4",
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
          { name: "List Issues", value: "listIssues", routing: { request: { method: "GET", url: "/projects/{{projectId}}/issues" } } },
          { name: "Create Issue", value: "createIssue", routing: { request: { method: "POST", url: "/projects/{{projectId}}/issues" } } },
        ],
      },
      { displayName: "Project ID", name: "projectId", type: "string", required: true, default: "" },
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "New GitLab Issue",
        displayOptions: { show: { operation: ["createIssue"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};
