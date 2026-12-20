import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const sortNodeV2: NodeDefinition = {
  description: {
    displayName: "Sort",
    name: "ovra.sort",
    icon: "ArrowUpDown",
    group: ["flow"],
    version: 1,
    subtitle: "={{$parameter.fieldName}} ({{$parameter.order}})",
    description: "Sorts incoming items by a JSON field in ascending or descending order.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      { displayName: "Field Name", name: "fieldName", type: "string", required: true, default: "id" },
      {
        displayName: "Order",
        name: "order",
        type: "options",
        default: "asc",
        options: [
          { name: "Ascending", value: "asc" },
          { name: "Descending", value: "desc" },
        ],
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const field = ctx.getNodeParameter<string>("fieldName", 0, "id");
    const order = ctx.getNodeParameter<string>("order", 0, "asc");
    const indexed = items.map((item, i) => ({ item, i }));

    indexed.sort((a, b) => {
      const av = a.item.json[field];
      const bv = b.item.json[field];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av ?? "").localeCompare(String(bv ?? ""));
      return order === "desc" ? -cmp : cmp;
    });

    return [indexed.map(({ item, i }) => ({ ...item, pairedItem: { item: i } }))];
  },
};
