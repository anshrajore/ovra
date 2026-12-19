import type { NodeDefinition } from "../types";

export const notionNodeV2: NodeDefinition = {
  description: {
    displayName: "Notion",
    name: "ovra.notion",
    icon: "FileText",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Search workspaces, inspect pages, and query Notion databases.",
    credentials: [{ name: "notionApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.notion.com/v1",
      headers: {
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28",
      },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "search",
        noDataExpression: true,
        options: [
          { name: "Search", value: "search", routing: { request: { method: "POST", url: "/search" } } },
          { name: "Get Page", value: "getPage", routing: { request: { method: "GET", url: "/pages/{{pageId}}" } } },
          { name: "Query Database", value: "queryDatabase", routing: { request: { method: "POST", url: "/databases/{{databaseId}}/query" } } },
        ],
      },
      {
        displayName: "Query",
        name: "query",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["search"] } },
        routing: { send: { type: "body", property: "query" } },
      },
      { displayName: "Page ID", name: "pageId", type: "string", default: "", displayOptions: { show: { operation: ["getPage"] } } },
      { displayName: "Database ID", name: "databaseId", type: "string", default: "", displayOptions: { show: { operation: ["queryDatabase"] } } },
    ],
  },
};
