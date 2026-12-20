import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const limitNodeV2: NodeDefinition = {
  description: {
    displayName: "Limit",
    name: "ovra.limit",
    icon: "ListFilter",
    group: ["flow"],
    version: 1,
    subtitle: "Max {{$parameter.maxItems}} items",
    description: "Restricts the number of items passed downstream.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Max Items", name: "maxItems", type: "number", default: 10 },
      {
        displayName: "Keep",
        name: "keep",
        type: "options",
        default: "firstItems",
        options: [
          { name: "First Items", value: "firstItems" },
          { name: "Last Items", value: "lastItems" },
        ],
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const maxItems = Math.max(0, Number(ctx.getNodeParameter<number>("maxItems", 0, 10)));
    const keep = ctx.getNodeParameter<string>("keep", 0, "firstItems");
    if (maxItems === 0 || items.length === 0) return [[]];

    if (keep === "lastItems") {
      const start = Math.max(0, items.length - maxItems);
      return [items.slice(start).map((it, idx) => ({ ...it, pairedItem: { item: start + idx } }))];
    }
    return [items.slice(0, maxItems).map((it, idx) => ({ ...it, pairedItem: { item: idx } }))];
  },
};
