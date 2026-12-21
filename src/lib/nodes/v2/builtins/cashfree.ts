import type { NodeDefinition } from "../types";

export const cashfreeNodeV2: NodeDefinition = {
  description: {
    displayName: "Cashfree Payments",
    name: "ovra.cashfree",
    icon: "CreditCard",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Create payment orders and check status via Cashfree PG API.",
    credentials: [{ name: "cashfreeApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.cashfree.com/pg",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
      },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "createOrder",
        noDataExpression: true,
        options: [
          { name: "Create Order", value: "createOrder", routing: { request: { method: "POST", url: "/orders" } } },
          { name: "Get Order", value: "getOrder", routing: { request: { method: "GET", url: "/orders/{{orderId}}" } } },
        ],
      },
      { displayName: "Order ID", name: "orderId", type: "string", default: "", displayOptions: { show: { operation: ["getOrder"] } } },
      {
        displayName: "Order Amount (INR)",
        name: "order_amount",
        type: "number",
        default: 499,
        displayOptions: { show: { operation: ["createOrder"] } },
        routing: { send: { type: "body", property: "order_amount" } },
      },
      {
        displayName: "Order Currency",
        name: "order_currency",
        type: "string",
        default: "INR",
        displayOptions: { show: { operation: ["createOrder"] } },
        routing: { send: { type: "body", property: "order_currency" } },
      },
    ],
  },
};
