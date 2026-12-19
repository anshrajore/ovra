import type { NodeDefinition } from "../types";

export const stripeNodeV2: NodeDefinition = {
  description: {
    displayName: "Stripe",
    name: "ovra.stripe",
    icon: "CreditCard",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List customers and inspect charges via the Stripe REST API.",
    credentials: [{ name: "stripeApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.stripe.com/v1",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listCustomers",
        noDataExpression: true,
        options: [
          { name: "List Customers", value: "listCustomers", routing: { request: { method: "GET", url: "/customers" } } },
          { name: "List Charges", value: "listCharges", routing: { request: { method: "GET", url: "/charges" } } },
        ],
      },
      {
        displayName: "Limit",
        name: "limit",
        type: "number",
        default: 10,
        routing: { send: { type: "query", property: "limit" } },
      },
    ],
  },
};
