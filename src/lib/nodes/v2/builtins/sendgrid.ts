import type { NodeDefinition } from "../types";

export const sendGridNodeV2: NodeDefinition = {
  description: {
    displayName: "SendGrid",
    name: "ovra.sendgrid",
    icon: "Mail",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send transactional emails via Twilio SendGrid v3 API.",
    credentials: [{ name: "sendGridApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.sendgrid.com/v3",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendMail",
        noDataExpression: true,
        options: [
          { name: "Send Email", value: "sendMail", routing: { request: { method: "POST", url: "/mail/send" } } },
        ],
      },
      {
        displayName: "Personalizations (JSON)",
        name: "personalizations",
        type: "json",
        default: [{ to: [{ email: "user@example.com" }] }],
        routing: { send: { type: "body", property: "personalizations" } },
      },
      {
        displayName: "Subject",
        name: "subject",
        type: "string",
        default: "OVRA Alert",
        routing: { send: { type: "body", property: "subject" } },
      },
    ],
  },
};
