import type { NodeDefinition } from "../types";

export const discordNodeV2: NodeDefinition = {
  description: {
    displayName: "Discord",
    name: "ovra.discord",
    icon: "MessageCircle",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send messages to Discord channels via Bot API.",
    credentials: [{ name: "discordApi", required: true }],
    requestDefaults: {
      baseURL: "https://discord.com/api/v10",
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
          { name: "Send Message", value: "sendMessage", routing: { request: { method: "POST", url: "/channels/{{channelId}}/messages" } } },
        ],
      },
      { displayName: "Channel ID", name: "channelId", type: "string", required: true, default: "" },
      {
        displayName: "Content",
        name: "content",
        type: "string",
        default: "Hello from OVRA",
        routing: { send: { type: "body", property: "content" } },
      },
    ],
  },
};
