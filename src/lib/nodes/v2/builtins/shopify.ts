import type { NodeDefinition } from "../types";

export const shopifyNodeV2: NodeDefinition = {
  description: {
    displayName: "Shopify",
    name: "ovra.shopify",
    icon: "ShoppingBag",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List orders and products via Shopify Admin REST API.",
    credentials: [{ name: "shopifyApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{shopDomain}}/admin/api/2024-10",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listOrders",
        noDataExpression: true,
        options: [
          { name: "List Orders", value: "listOrders", routing: { request: { method: "GET", url: "/orders.json" } } },
          { name: "List Products", value: "listProducts", routing: { request: { method: "GET", url: "/products.json" } } },
        ],
      },
      { displayName: "Shop Domain", name: "shopDomain", type: "string", required: true, default: "mystore.myshopify.com" },
    ],
  },
};
