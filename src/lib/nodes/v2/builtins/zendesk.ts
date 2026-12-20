import type { NodeDefinition } from "../types";

export const zendeskNodeV2: NodeDefinition = {
  description: {
    displayName: "Zendesk",
    name: "ovra.zendesk",
    icon: "Headphones",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create support tickets in Zendesk.",
    credentials: [{ name: "zendeskApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{subdomain}}.zendesk.com/api/v2",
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
          { name: "List Tickets", value: "listTickets", routing: { request: { method: "GET", url: "/tickets.json" } } },
          { name: "Create Ticket", value: "createTicket", routing: { request: { method: "POST", url: "/tickets.json" } } },
        ],
      },
      { displayName: "Zendesk Subdomain", name: "subdomain", type: "string", required: true, default: "" },
      {
        displayName: "Ticket Payload (JSON)",
        name: "ticket",
        type: "json",
        default: { subject: "Support request", comment: { body: "Details" } },
        displayOptions: { show: { operation: ["createTicket"] } },
        routing: { send: { type: "body", property: "ticket" } },
      },
    ],
  },
};
