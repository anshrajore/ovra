import type { NodeDefinition } from "../types";

export const hubspotNodeV2: NodeDefinition = {
  description: {
    displayName: "HubSpot",
    name: "ovra.hubspot",
    icon: "Users",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create CRM contacts in HubSpot.",
    credentials: [{ name: "hubspotApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.hubapi.com/crm/v3",
      headers: { "Content-Type": "application/json" },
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
          { name: "List Contacts", value: "listContacts", routing: { request: { method: "GET", url: "/objects/contacts" } } },
          { name: "Create Contact", value: "createContact", routing: { request: { method: "POST", url: "/objects/contacts" } } },
        ],
      },
      {
        displayName: "Properties (JSON)",
        name: "properties",
        type: "json",
        default: { email: "" },
        displayOptions: { show: { operation: ["createContact"] } },
        routing: { send: { type: "body", property: "properties" } },
      },
    ],
  },
};
