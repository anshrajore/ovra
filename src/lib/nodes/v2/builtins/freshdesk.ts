import type { NodeDefinition } from "../types";

export const freshdeskNodeV2: NodeDefinition = {
  description: {
    displayName: "Freshdesk",
    name: "ovra.freshdesk",
    icon: "Headphones",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create customer support tickets in Freshdesk.",
    credentials: [{ name: "freshdeskApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{domain}}.freshdesk.com/api/v2",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listTickets",
        noDataExpression: true,
        options: [
          { name: "List Tickets", value: "listTickets", routing: { request: { method: "GET", url: "/tickets" } } },
          { name: "Create Ticket", value: "createTicket", routing: { request: { method: "POST", url: "/tickets" } } },
        ],
      },
      { displayName: "Freshdesk Domain", name: "domain", type: "string", required: true, default: "" },
      {
        displayName: "Subject",
        name: "subject",
        type: "string",
        default: "Support Ticket",
        displayOptions: { show: { operation: ["createTicket"] } },
        routing: { send: { type: "body", property: "subject" } },
      },
    ],
  },
};
