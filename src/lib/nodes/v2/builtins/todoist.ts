import type { NodeDefinition } from "../types";

export const todoistNodeV2: NodeDefinition = {
  description: {
    displayName: "Todoist",
    name: "ovra.todoist",
    icon: "CheckSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create tasks via Todoist REST API v2.",
    credentials: [{ name: "todoistApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.todoist.com/rest/v2",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listTasks",
        noDataExpression: true,
        options: [
          { name: "List Tasks", value: "listTasks", routing: { request: { method: "GET", url: "/tasks" } } },
          { name: "Create Task", value: "createTask", routing: { request: { method: "POST", url: "/tasks" } } },
        ],
      },
      {
        displayName: "Task Content",
        name: "content",
        type: "string",
        default: "Follow up on OVRA task",
        displayOptions: { show: { operation: ["createTask"] } },
        routing: { send: { type: "body", property: "content" } },
      },
    ],
  },
};
