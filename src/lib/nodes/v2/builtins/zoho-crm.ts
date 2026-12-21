import type { NodeDefinition } from "../types";

export const zohoCrmNodeV2: NodeDefinition = {
  description: {
    displayName: "Zoho CRM",
    name: "ovra.zohoCrm",
    icon: "Briefcase",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create leads/contacts in Zoho CRM (India & Global).",
    credentials: [{ name: "zohoOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://www.zohoapis.in/crm/v6",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listLeads",
        noDataExpression: true,
        options: [
          { name: "List Leads", value: "listLeads", routing: { request: { method: "GET", url: "/Leads" } } },
          { name: "Create Lead", value: "createLead", routing: { request: { method: "POST", url: "/Leads" } } },
        ],
      },
      {
        displayName: "Records (JSON Array)",
        name: "data",
        type: "json",
        default: [{ Last_Name: "Sharma", Email: "lead@company.in" }],
        displayOptions: { show: { operation: ["createLead"] } },
        routing: { send: { type: "body", property: "data" } },
      },
    ],
  },
};
