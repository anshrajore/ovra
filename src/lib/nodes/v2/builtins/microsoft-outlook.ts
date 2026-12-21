import type { NodeDefinition } from "../types";

export const microsoftOutlookNodeV2: NodeDefinition = {
  description: {
    displayName: "Microsoft Outlook",
    name: "ovra.microsoftOutlook",
    icon: "Mail",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and send emails via Microsoft Graph Mail API.",
    credentials: [{ name: "microsoftOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://graph.microsoft.com/v1.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listMessages",
        noDataExpression: true,
        options: [
          { name: "List Messages", value: "listMessages", routing: { request: { method: "GET", url: "/me/messages" } } },
          { name: "Send Mail", value: "sendMail", routing: { request: { method: "POST", url: "/me/sendMail" } } },
        ],
      },
      {
        displayName: "Message Payload (JSON)",
        name: "message",
        type: "json",
        default: { subject: "OVRA Notification" },
        displayOptions: { show: { operation: ["sendMail"] } },
        routing: { send: { type: "body", property: "message" } },
      },
    ],
  },
};
