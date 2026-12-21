import type { NodeDefinition } from "../types";

export const gupshupNodeV2: NodeDefinition = {
  description: {
    displayName: "Gupshup WhatsApp",
    name: "ovra.gupshup",
    icon: "MessageCircle",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send WhatsApp Business messages via Gupshup India API.",
    credentials: [{ name: "gupshupApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.gupshup.io/wa/api/v1",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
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
          { name: "Send Message", value: "sendMessage", routing: { request: { method: "POST", url: "/msg" } } },
        ],
      },
      { displayName: "Source Number", name: "source", type: "string", default: "", routing: { send: { type: "body", property: "source" } } },
      { displayName: "Destination Number", name: "destination", type: "string", default: "", routing: { send: { type: "body", property: "destination" } } },
      { displayName: "Message JSON", name: "message", type: "string", default: "{\"type\":\"text\",\"text\":\"Hello from OVRA\"}", routing: { send: { type: "body", property: "message" } } },
    ],
  },
};
