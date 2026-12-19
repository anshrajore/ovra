import type { NodeDefinition } from "../types";

export const telegramNodeV2: NodeDefinition = {
  description: {
    displayName: "Telegram",
    name: "ovra.telegram",
    icon: "Send",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send messages and inspect updates via the Telegram Bot API.",
    credentials: [{ name: "telegramApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.telegram.org",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendMessage",
        noDataExpression: true,
        options: [
          { name: "Send Message", value: "sendMessage", routing: { request: { method: "POST", url: "/bot{{botToken}}/sendMessage" } } },
          { name: "Get Updates", value: "getUpdates", routing: { request: { method: "GET", url: "/bot{{botToken}}/getUpdates" } } },
        ],
      },
      { displayName: "Bot Token Placeholder", name: "botToken", type: "string", default: "" },
      {
        displayName: "Chat ID",
        name: "chat_id",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["sendMessage"] } },
        routing: { send: { type: "body", property: "chat_id" } },
      },
      {
        displayName: "Text",
        name: "text",
        type: "string",
        default: "Notification from OVRA",
        displayOptions: { show: { operation: ["sendMessage"] } },
        routing: { send: { type: "body", property: "text" } },
      },
    ],
  },
};
