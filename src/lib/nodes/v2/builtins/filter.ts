import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const filterNodeV2: NodeDefinition = {
  description: {
    displayName: "Filter",
    name: "ovra.filter",
    icon: "Filter",
    group: ["flow"],
    version: 1,
    subtitle: "={{$parameter.field}} {{$parameter.operator}} {{$parameter.value}}",
    description: "Keep only items matching a condition.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Field", name: "field", type: "string", required: true, default: "status" },
      {
        displayName: "Operator",
        name: "operator",
        type: "options",
        default: "equals",
        options: [
          { name: "Equals", value: "equals" },
          { name: "Not Equals", value: "not_equals" },
          { name: "Contains", value: "contains" },
          { name: "Greater Than", value: "greater_than" },
          { name: "Less Than", value: "less_than" },
        ],
      },
      { displayName: "Value", name: "value", type: "string", default: "" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const kept: INodeExecutionData[] = [];
    for (let i = 0; i < items.length; i++) {
      const field = ctx.getNodeParameter<string>("field", i, "");
      const operator = ctx.getNodeParameter<string>("operator", i, "equals");
      const targetVal = ctx.getNodeParameter<unknown>("value", i, "");
      const actualVal = items[i].json[field];

      let match = false;
      if (operator === "equals") match = String(actualVal) === String(targetVal);
      else if (operator === "not_equals") match = String(actualVal) !== String(targetVal);
      else if (operator === "contains") match = String(actualVal ?? "").includes(String(targetVal));
      else if (operator === "greater_than") match = Number(actualVal) > Number(targetVal);
      else if (operator === "less_than") match = Number(actualVal) < Number(targetVal);

      if (match) kept.push({ ...items[i], pairedItem: { item: i } });
    }
    return [kept];
  },
};
