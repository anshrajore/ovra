import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const summarizeNodeV2: NodeDefinition = {
  description: {
    displayName: "Summarize",
    name: "ovra.summarize",
    icon: "BarChart3",
    group: ["transform"],
    version: 1,
    subtitle: "={{$parameter.aggregation}} of {{$parameter.field}}",
    description: "Computes count, sum, or average across incoming items.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Field", name: "field", type: "string", required: true, default: "amount" },
      {
        displayName: "Aggregation",
        name: "aggregation",
        type: "options",
        default: "sum",
        options: [
          { name: "Sum", value: "sum" },
          { name: "Average", value: "avg" },
          { name: "Count", value: "count" },
        ],
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const field = ctx.getNodeParameter<string>("field", 0, "amount");
    const agg = ctx.getNodeParameter<string>("aggregation", 0, "sum");
    const nums = items.map((it) => Number(it.json[field])).filter((n) => !Number.isNaN(n));
    const sum = nums.reduce((acc, n) => acc + n, 0);
    const value = agg === "count" ? items.length : agg === "avg" ? (nums.length ? sum / nums.length : 0) : sum;
    return [
      [
        {
          json: { field, aggregation: agg, value, itemCount: items.length },
          pairedItem: items.map((_, i) => ({ item: i })),
        },
      ],
    ];
  },
};
