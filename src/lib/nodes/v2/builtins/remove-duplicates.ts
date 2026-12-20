import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const removeDuplicatesNodeV2: NodeDefinition = {
  description: {
    displayName: "Remove Duplicates",
    name: "ovra.removeDuplicates",
    icon: "CopyCheck",
    group: ["flow"],
    version: 1,
    subtitle: "Deduplicate by key",
    description: "Removes duplicate items based on a JSON field or full object equality.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Field Name (optional)", name: "compareField", type: "string", default: "" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const field = ctx.getNodeParameter<string>("compareField", 0, "").trim();
    const seen = new Set<string>();
    const kept: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const key = field ? JSON.stringify(items[i].json[field]) : JSON.stringify(items[i].json);
      if (!seen.has(key)) {
        seen.add(key);
        kept.push({ ...items[i], pairedItem: { item: i } });
      }
    }
    return [kept];
  },
};
