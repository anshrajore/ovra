import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const cryptoNodeV2: NodeDefinition = {
  description: {
    displayName: "Crypto",
    name: "ovra.crypto",
    icon: "Lock",
    group: ["transform"],
    version: 1,
    subtitle: "={{$parameter.operation}}",
    description: "Generate SHA-256 hashes or cryptographically random UUIDs.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "hash",
        options: [
          { name: "SHA-256 Hash", value: "hash" },
          { name: "Generate UUID v4", value: "uuid" },
        ],
      },
      {
        displayName: "Value",
        name: "value",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["hash"] } },
      },
      { displayName: "Property Name", name: "propertyName", type: "string", default: "hash" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    const out: INodeExecutionData[] = [];
    for (let i = 0; i < list.length; i++) {
      const op = ctx.getNodeParameter<string>("operation", i, "hash");
      const prop = ctx.getNodeParameter<string>("propertyName", i, "hash") || "hash";
      const val =
        op === "uuid"
          ? globalThis.crypto.randomUUID()
          : await sha256Hex(String(ctx.getNodeParameter<string>("value", i, "")));
      out.push({
        json: { ...list[i].json, [prop]: val },
        pairedItem: { item: i },
      });
    }
    return [out];
  },
};
