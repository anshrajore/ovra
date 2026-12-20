import type { NodeDefinition } from "../types";

export const intercomNodeV2: NodeDefinition = {
  description: {
    displayName: "Intercom",
    name: "ovra.intercom",
    icon: "MessageCircle",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Search contacts and create conversations in Intercom.",
    credentials: [{ name: "intercomApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.intercom.io",
      headers: {
        "Content-Type": "application/json",
        "Intercom-Version": "2.11",
      },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listContacts",
        noDataExpression: true,
        options: [
          { name: "List Contacts", value: "listContacts", routing: { request: { method: "GET", url: "/contacts" } } },
          { name: "Create Contact", value: "createContact", routing: { request: { method: "POST", url: "/contacts" } } },
        ],
      },
      {
        displayName: "Email",
        name: "email",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["createContact"] } },
        routing: { send: { type: "body", property: "email" } },
      },
    ],
  },
};
