import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const editFieldsNodeV2: NodeDefinition = {
  description: {
    displayName: "Edit Fields (Set)",
    name: "ovra.editFields",
    icon: "PenTool",
    group: ["transform"],
    version: 1,
    subtitle: "Set or map item fields",
    description: "Assigns, renames, or appends JSON fields on each incoming item.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Mode",
        name: "mode",
        type: "options",
        default: "merge",
        options: [
          { name: "Keep Existing + Set", value: "merge" },
          { name: "Only Set Fields", value: "replace" },
        ],
      },
      {
        displayName: "Assignments (JSON Object)",
        name: "assignments",
        type: "json",
        default: {},
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    return [
      list.map((item, i) => {
        const mode = ctx.getNodeParameter<string>("mode", i, "merge");
        const raw = ctx.getNodeParameter<Record<string, unknown>>("assignments", i, {});
        const assignments = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
        return {
          json: mode === "replace" ? { ...assignments } : { ...item.json, ...assignments },
          pairedItem: { item: i },
        };
      }),
    ];
  },
};
