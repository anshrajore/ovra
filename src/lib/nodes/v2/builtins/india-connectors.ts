import type { NodeDefinition } from "../types";

export const whatsAppCloudNodeV2: NodeDefinition = {
  description: {
    displayName: "WhatsApp Business Cloud",
    name: "ovra.whatsAppCloud",
    icon: "MessageCircle",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send template or text messages via Meta WhatsApp Business Cloud API.",
    credentials: [{ name: "whatsAppCloudApi", required: true }],
    requestDefaults: {
      baseURL: "https://graph.facebook.com/v20.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendMessage",
        noDataExpression: true,
        options: [
          {
            name: "Send Text Message",
            value: "sendMessage",
            routing: {
              request: {
                method: "POST",
                url: "/{{phoneNumberId}}/messages",
                qs: {},
              },
            },
          },
        ],
      },
      { displayName: "Phone Number ID", name: "phoneNumberId", type: "string", required: true, default: "" },
      {
        displayName: "Messaging Product",
        name: "messaging_product",
        type: "string",
        default: "whatsapp",
        routing: { send: { type: "body", property: "messaging_product" } },
      },
      {
        displayName: "Recipient Phone (E.164)",
        name: "to",
        type: "string",
        required: true,
        default: "",
        routing: { send: { type: "body", property: "to" } },
      },
      {
        displayName: "Text Body",
        name: "text",
        type: "json",
        default: { body: "Hello from OVRA" },
        routing: { send: { type: "body", property: "text" } },
      },
    ],
  },
};

export const razorpayNodeV2: NodeDefinition = {
  description: {
    displayName: "Razorpay",
    name: "ovra.razorpay",
    icon: "IndianRupee",
    group: ["india", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Create payment links, fetch payments, and verify orders via Razorpay API.",
    credentials: [{ name: "razorpayApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.razorpay.com/v1",
      headers: { "Content-Type": "application/json" },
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
          {
            name: "Create Order",
            value: "createOrder",
            routing: { request: { method: "POST", url: "/orders" } },
          },
          {
            name: "Fetch Payment",
            value: "fetchPayment",
            routing: { request: { method: "GET", url: "/payments/{{paymentId}}" } },
          },
          {
            name: "Create Payment Link",
            value: "createPaymentLink",
            routing: { request: { method: "POST", url: "/payment_links" } },
          },
        ],
      },
      {
        displayName: "Payment ID",
        name: "paymentId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["fetchPayment"] } },
      },
      {
        displayName: "Amount (Paise)",
        name: "amount",
        type: "number",
        default: 50000,
        displayOptions: { show: { operation: ["createOrder", "createPaymentLink"] } },
        routing: { send: { type: "body", property: "amount" } },
      },
      {
        displayName: "Currency",
        name: "currency",
        type: "string",
        default: "INR",
        displayOptions: { show: { operation: ["createOrder", "createPaymentLink"] } },
        routing: { send: { type: "body", property: "currency" } },
      },
    ],
  },
};

export const upiNodeV2: NodeDefinition = {
  description: {
    displayName: "UPI Intent / VPA",
    name: "ovra.upi",
    icon: "QrCode",
    group: ["india"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.vpa}}",
    description: "Generate NPCI-compliant UPI deep-link intents and validate VPA handles.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Payee VPA", name: "vpa", type: "string", required: true, default: "merchant@upi" },
      { displayName: "Payee Name", name: "payeeName", type: "string", required: true, default: "OVRA Merchant" },
      { displayName: "Amount (INR)", name: "amount", type: "number", required: true, default: 100 },
      { displayName: "Transaction Ref", name: "tr", type: "string", default: "OVRA_TXN_001" },
    ],
  },
  async execute(ctx) {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    return [
      list.map((_, i) => {
        const vpa = String(ctx.getNodeParameter("vpa", i, "")).trim();
        if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(vpa)) {
          throw new Error(`Invalid UPI VPA format: ${vpa}`);
        }
        const payeeName = String(ctx.getNodeParameter("payeeName", i, "Merchant"));
        const amount = Number(ctx.getNodeParameter("amount", i, 0));
        const tr = String(ctx.getNodeParameter("tr", i, `TXN_${Date.now()}`));
        const upiUri = `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(payeeName)}&am=${amount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(tr)}`;
        return {
          json: { vpa, payeeName, amount, currency: "INR", tr, upiUri },
          pairedItem: { item: i },
        };
      }),
    ];
  },
};
