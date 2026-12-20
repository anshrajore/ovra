import type { NodeDefinition } from "../types";

export const twilioNodeV2: NodeDefinition = {
  description: {
    displayName: "Twilio",
    name: "ovra.twilio",
    icon: "Phone",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send SMS and WhatsApp messages via Twilio REST API.",
    credentials: [{ name: "twilioApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.twilio.com/2010-04-01",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendSms",
        noDataExpression: true,
        options: [
          { name: "Send SMS", value: "sendSms", routing: { request: { method: "POST", url: "/Accounts/{{accountSid}}/Messages.json" } } },
        ],
      },
      { displayName: "Account SID", name: "accountSid", type: "string", required: true, default: "" },
      { displayName: "From", name: "From", type: "string", default: "", routing: { send: { type: "body", property: "From" } } },
      { displayName: "To", name: "To", type: "string", default: "", routing: { send: { type: "body", property: "To" } } },
      { displayName: "Body", name: "Body", type: "string", default: "Hello from OVRA", routing: { send: { type: "body", property: "Body" } } },
    ],
  },
};
