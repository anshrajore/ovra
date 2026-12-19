import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const splitOutNodeV2: NodeDefinition = {
  description: {
    displayName: "Split Out",
    name: "ovra.splitOut",
    icon: "Scissors",
    group: ["flow"],
    version: 1,
    subtitle: "={{$parameter.fieldToSplitOut}}",
    description: "Splits an array field into separate items.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Field To Split Out", name: "fieldToSplitOut", type: "string", required: true, default: "data" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const out: INodeExecutionData[] = [];
    for (let i = 0; i < items.length; i++) {
      const field = ctx.getNodeParameter<string>("fieldToSplitOut", i, "data");
      const val = items[i].json[field];
      if (Array.isArray(val)) {
        for (const el of val) {
          out.push({
            json: typeof el === "object" && el !== null ? (el as Record<string, unknown>) : { value: el },
            pairedItem: { item: i },
          });
        }
      } else {
        out.push({ ...items[i], pairedItem: { item: i } });
      }
    }
    return [out];
  },
};
