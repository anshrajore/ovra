import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const aggregateNodeV2: NodeDefinition = {
  description: {
    displayName: "Aggregate",
    name: "ovra.aggregate",
    icon: "Layers",
    group: ["flow"],
    version: 1,
    subtitle: "Combine items into array",
    description: "Aggregates all incoming items into a single output item.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Destination Field", name: "destinationField", type: "string", default: "data" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const field = ctx.getNodeParameter<string>("destinationField", 0, "data") || "data";
    return [
      [
        {
          json: { [field]: items.map((it) => it.json), count: items.length },
          pairedItem: items.map((_, i) => ({ item: i })),
        },
      ],
    ];
  },
};
