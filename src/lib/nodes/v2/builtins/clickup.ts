import type { NodeDefinition } from "../types";

export const clickUpNodeV2: NodeDefinition = {
  description: {
    displayName: "ClickUp",
    name: "ovra.clickup",
    icon: "CheckSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create tasks in ClickUp lists.",
    credentials: [{ name: "clickUpApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.clickup.com/api/v2",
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
          { name: "List Tasks", value: "listTasks", routing: { request: { method: "GET", url: "/list/{{listId}}/task" } } },
          { name: "Create Task", value: "createTask", routing: { request: { method: "POST", url: "/list/{{listId}}/task" } } },
        ],
      },
      { displayName: "List ID", name: "listId", type: "string", required: true, default: "" },
      {
        displayName: "Task Name",
        name: "name",
        type: "string",
        default: "OVRA Task",
        displayOptions: { show: { operation: ["createTask"] } },
        routing: { send: { type: "body", property: "name" } },
      },
    ],
  },
};
