import type { NodeDefinition } from "../types";

export const googleAppsScriptNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Apps Script",
    name: "ovra.googleAppsScript",
    icon: "Terminal",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Inspect Apps Script projects and execute deployed Google Workspace scripts.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://script.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "getProject",
        noDataExpression: true,
        options: [
          {
            name: "Get Project",
            value: "getProject",
            routing: { request: { method: "GET", url: "/projects/{{scriptId}}" } },
          },
          {
            name: "List Deployments",
            value: "listDeployments",
            routing: { request: { method: "GET", url: "/projects/{{scriptId}}/deployments" } },
          },
          {
            name: "Run Function",
            value: "runFunction",
            routing: { request: { method: "POST", url: "/scripts/{{scriptId}}:run" } },
          },
        ],
      },
      {
        displayName: "Script ID",
        name: "scriptId",
        type: "string",
        required: true,
        default: "",
      },
      {
        displayName: "Function Name",
        name: "functionName",
        type: "string",
        default: "main",
        displayOptions: { show: { operation: ["runFunction"] } },
        routing: { send: { type: "body", property: "function" } },
      },
    ],
  },
};
