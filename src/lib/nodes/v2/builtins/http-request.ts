import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const httpRequestNodeV2: NodeDefinition = {
  description: {
    displayName: "HTTP Request",
    name: "ovra.httpRequest",
    icon: "Globe",
    group: ["transform"],
    version: [1, 2],
    defaultVersion: 2,
    usableAsTool: true,
    subtitle: "={{$parameter.method}} {{$parameter.url}}",
    description: "Makes SSRF-guarded outbound HTTP requests with credential injection and response size caps.",
    inputs: ["main"],
    outputs: ["main"],
    credentials: [{ name: "httpHeaderAuth", required: false }],
    properties: [
      {
        displayName: "Method",
        name: "method",
        type: "options",
        default: "GET",
        options: [
          { name: "GET", value: "GET" },
          { name: "POST", value: "POST" },
          { name: "PUT", value: "PUT" },
          { name: "PATCH", value: "PATCH" },
          { name: "DELETE", value: "DELETE" },
        ],
      },
      {
        displayName: "URL",
        name: "url",
        type: "string",
        required: true,
        default: "https://api.github.com/zen",
        placeholder: "https://api.example.com/v1/resource",
      },
      { displayName: "Headers", name: "headers", type: "json", default: {} },
      { displayName: "Body", name: "body", type: "json", default: {} },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    const out: INodeExecutionData[] = [];

    for (let i = 0; i < list.length; i++) {
      const method = ctx.getNodeParameter<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">("method", i, "GET");
      const url = String(ctx.getNodeParameter("url", i, ""));
      const headers = ctx.getNodeParameter<Record<string, string>>("headers", i, {});
      const body = ctx.getNodeParameter("body", i, undefined);

      const res = await ctx.httpRequest({
        method,
        url,
        headers,
        body: method !== "GET" ? body : undefined,
      });

      out.push({
        json: {
          statusCode: res.statusCode,
          headers: res.headers,
          body: res.body,
        },
        pairedItem: { item: i },
      });
    }

    return [out];
  },
};
