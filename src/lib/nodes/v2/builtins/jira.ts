import type { NodeDefinition } from "../types";

export const jiraNodeV2: NodeDefinition = {
  description: {
    displayName: "Jira Cloud",
    name: "ovra.jira",
    icon: "ClipboardList",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Search issues and create tickets in Atlassian Jira Cloud.",
    credentials: [{ name: "jiraApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.atlassian.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "searchIssues",
        noDataExpression: true,
        options: [
          {
            name: "Search Issues",
            value: "searchIssues",
            routing: { request: { method: "GET", url: "/ex/jira/{{cloudId}}/rest/api/3/search" } },
          },
          {
            name: "Create Issue",
            value: "createIssue",
            routing: { request: { method: "POST", url: "/ex/jira/{{cloudId}}/rest/api/3/issue" } },
          },
        ],
      },
      { displayName: "Atlassian Cloud ID", name: "cloudId", type: "string", required: true, default: "" },
      {
        displayName: "JQL",
        name: "jql",
        type: "string",
        default: "ORDER BY updated DESC",
        displayOptions: { show: { operation: ["searchIssues"] } },
        routing: { send: { type: "query", property: "jql" } },
      },
      {
        displayName: "Fields (JSON)",
        name: "fields",
        type: "json",
        default: {},
        displayOptions: { show: { operation: ["createIssue"] } },
        routing: { send: { type: "body", property: "fields" } },
      },
    ],
  },
};
