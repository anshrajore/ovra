import type { NodeDefinition } from "../types";

export const salesforceNodeV2: NodeDefinition = {
  description: {
    displayName: "Salesforce",
    name: "ovra.salesforce",
    icon: "Cloud",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Run SOQL queries and create records in Salesforce CRM.",
    credentials: [{ name: "salesforceOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://{{instanceHost}}/services/data/v61.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "query",
        noDataExpression: true,
        options: [
          { name: "SOQL Query", value: "query", routing: { request: { method: "GET", url: "/query" } } },
        ],
      },
      { displayName: "Instance Host", name: "instanceHost", type: "string", required: true, default: "login.salesforce.com" },
      {
        displayName: "SOQL Query",
        name: "q",
        type: "string",
        default: "SELECT Id, Name FROM Account LIMIT 10",
        routing: { send: { type: "query", property: "q" } },
      },
    ],
  },
};
