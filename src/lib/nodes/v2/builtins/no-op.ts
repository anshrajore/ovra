import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const noOpNodeV2: NodeDefinition = {
  description: {
    displayName: "No Operation (No-Op)",
    name: "ovra.noOp",
    icon: "CircleDot",
    group: ["flow"],
    version: 1,
    subtitle: "Pass-through",
    description: "Passes incoming items unchanged to the next node while preserving lineage.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    return [items.map((item, i) => ({ ...item, pairedItem: { item: i } }))];
  },
};
