import type { NodeDefinition } from "../types";

export const googleVaultNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Vault",
    name: "ovra.googleVault",
    icon: "Archive",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Manage eDiscovery matters and legal holds in Google Vault.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://vault.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listMatters",
        noDataExpression: true,
        options: [
          {
            name: "List Matters",
            value: "listMatters",
            routing: { request: { method: "GET", url: "/matters" } },
          },
          {
            name: "Create Matter",
            value: "createMatter",
            routing: { request: { method: "POST", url: "/matters" } },
          },
          {
            name: "List Holds",
            value: "listHolds",
            routing: { request: { method: "GET", url: "/matters/{{matterId}}/holds" } },
          },
        ],
      },
      {
        displayName: "Matter Name",
        name: "name",
        type: "string",
        default: "OVRA Legal Hold Matter",
        displayOptions: { show: { operation: ["createMatter"] } },
        routing: { send: { type: "body", property: "name" } },
      },
      {
        displayName: "Matter ID",
        name: "matterId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["listHolds"] } },
      },
    ],
  },
};
