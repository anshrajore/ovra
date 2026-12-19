import type { NodeDefinition } from "../types";

export const slackNodeV2: NodeDefinition = {
  description: {
    displayName: "Slack",
    name: "ovra.slack",
    icon: "MessageSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Post messages and list channels using the Slack Web API.",
    credentials: [{ name: "slackApi", required: true }],
    requestDefaults: {
      baseURL: "https://slack.com/api",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "postMessage",
        noDataExpression: true,
        options: [
          { name: "Post Message", value: "postMessage", routing: { request: { method: "POST", url: "/chat.postMessage" } } },
          { name: "List Channels", value: "listChannels", routing: { request: { method: "GET", url: "/conversations.list" } } },
        ],
      },
      {
        displayName: "Channel",
        name: "channel",
        type: "string",
        default: "#general",
        displayOptions: { show: { operation: ["postMessage"] } },
        routing: { send: { type: "body", property: "channel" } },
      },
      {
        displayName: "Text",
        name: "text",
        type: "string",
        default: "OVRA workflow notification",
        displayOptions: { show: { operation: ["postMessage"] } },
        routing: { send: { type: "body", property: "text" } },
      },
    ],
  },
};
