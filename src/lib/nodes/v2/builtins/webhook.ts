import type { INodeExecutionData, IWebhookContext, NodeDefinition } from "../types";

export function buildWebhookUrls(baseUrl: string, triggerId: string) {
  const origin = baseUrl.replace(/\/+$/, "");
  return {
    testUrl: `${origin}/api/v1/webhooks/test/${triggerId}`,
    productionUrl: `${origin}/api/v1/webhooks/${triggerId}`,
  };
}

export const webhookNodeV2: NodeDefinition = {
  description: {
    displayName: "Webhook",
    name: "ovra.webhook",
    icon: "Webhook",
    group: ["trigger"],
    version: [1, 2],
    defaultVersion: 2,
    subtitle: "={{$parameter.httpMethod}} {{$parameter.path}}",
    description: "Starts workflow when an HTTP webhook request is received (test + production URLs).",
    inputs: [],
    outputs: ["main"],
    properties: [
      {
        displayName: "HTTP Method",
        name: "httpMethod",
        type: "options",
        default: "POST",
        noDataExpression: true,
        options: [
          { name: "POST", value: "POST" },
          { name: "GET", value: "GET" },
          { name: "PUT", value: "PUT" },
        ],
      },
      {
        displayName: "Path",
        name: "path",
        type: "string",
        default: "incoming-event",
        required: true,
        noDataExpression: true,
        placeholder: "razorpay-payment",
      },
      {
        displayName: "Signature Verification",
        name: "signatureMode",
        type: "options",
        default: "none",
        displayOptions: { "@version": [2] },
        options: [
          { name: "None", value: "none" },
          { name: "OVRA HMAC-SHA256", value: "ovra_hmac" },
          { name: "Razorpay (X-Razorpay-Signature)", value: "razorpay" },
          { name: "WhatsApp Cloud (X-Hub-Signature-256)", value: "whatsapp" },
        ],
      },
    ],
  },
  async webhook(ctx: IWebhookContext) {
    const out: INodeExecutionData = {
      json: {
        headers: ctx.request.headers,
        query: ctx.request.query,
        body: ctx.request.body,
        method: ctx.request.method,
        isTestWebhook: ctx.isTestWebhook,
        receivedAt: new Date().toISOString(),
      },
      pairedItem: { item: 0 },
    };

    return {
      workflowData: [[out]],
      webhookResponse: {
        status: 202,
        body: { accepted: true, executionId: ctx.executionId },
      },
    };
  },
  async execute(ctx) {
    const items = ctx.getInputData();
    if (items.length > 0) return [items];
    return [[{ json: { triggered: true, mode: ctx.mode }, pairedItem: { item: 0 } }]];
  },
};
