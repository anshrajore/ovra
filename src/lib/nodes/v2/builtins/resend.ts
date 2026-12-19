import type { NodeDefinition } from "../types";

export const resendNodeV2: NodeDefinition = {
  description: {
    displayName: "Resend Email",
    name: "ovra.resend",
    icon: "Mail",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send transactional emails via Resend REST API.",
    credentials: [{ name: "resendApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.resend.com",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendEmail",
        noDataExpression: true,
        options: [
          { name: "Send Email", value: "sendEmail", routing: { request: { method: "POST", url: "/emails" } } },
        ],
      },
      {
        displayName: "From",
        name: "from",
        type: "string",
        default: "notifications@ovra.in",
        routing: { send: { type: "body", property: "from" } },
      },
      {
        displayName: "To",
        name: "to",
        type: "string",
        default: "",
        routing: { send: { type: "body", property: "to" } },
      },
      {
        displayName: "Subject",
        name: "subject",
        type: "string",
        default: "OVRA Workflow Notification",
        routing: { send: { type: "body", property: "subject" } },
      },
      {
        displayName: "HTML Body",
        name: "html",
        type: "string",
        default: "<p>Workflow completed.</p>",
        routing: { send: { type: "body", property: "html" } },
      },
    ],
  },
};
