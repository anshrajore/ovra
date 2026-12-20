import type { NodeDefinition } from "../types";

export const asanaNodeV2: NodeDefinition = {
  description: {
    displayName: "Asana",
    name: "ovra.asana",
    icon: "CheckCircle2",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create tasks in Asana workspaces.",
    credentials: [{ name: "asanaApi", required: true }],
    requestDefaults: {
      baseURL: "https://app.asana.com/api/1.0",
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
        displayName: "Project GID",
        name: "project",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["listTasks"] } },
        routing: { send: { type: "query", property: "project" } },
      },
      {
        displayName: "Task Data (JSON)",
        name: "data",
        type: "json",
        default: { name: "New Asana Task" },
        displayOptions: { show: { operation: ["createTask"] } },
        routing: { send: { type: "body", property: "data" } },
      },
    ],
  },
};
