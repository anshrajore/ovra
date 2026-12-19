import type { NodeDefinition } from "../types";

export const githubNodeV2: NodeDefinition = {
  description: {
    displayName: "GitHub",
    name: "ovra.github",
    icon: "GitPullRequest",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Inspect repositories, list issues, and create GitHub issues.",
    credentials: [{ name: "githubApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.github.com",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
      },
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
          { name: "Get Repository", value: "getRepo", routing: { request: { method: "GET", url: "/repos/{{owner}}/{{repo}}" } } },
          { name: "List Issues", value: "listIssues", routing: { request: { method: "GET", url: "/repos/{{owner}}/{{repo}}/issues" } } },
          { name: "Create Issue", value: "createIssue", routing: { request: { method: "POST", url: "/repos/{{owner}}/{{repo}}/issues" } } },
        ],
      },
      { displayName: "Owner", name: "owner", type: "string", required: true, default: "" },
      { displayName: "Repository", name: "repo", type: "string", required: true, default: "" },
      {
        displayName: "Issue Title",
        name: "title",
        type: "string",
        default: "Automated Issue",
        displayOptions: { show: { operation: ["createIssue"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};
