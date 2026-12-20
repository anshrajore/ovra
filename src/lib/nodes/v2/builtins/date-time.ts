import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const dateTimeNodeV2: NodeDefinition = {
  description: {
    displayName: "Date & Time",
    name: "ovra.dateTime",
    icon: "Calendar",
    group: ["transform"],
    version: 1,
    subtitle: "={{$parameter.operation}}",
    description: "Get current timestamp or format/offset ISO dates.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "now",
        options: [
          { name: "Current Timestamp (ISO)", value: "now" },
          { name: "Add Hours", value: "addHours" },
        ],
      },
      {
        displayName: "Input Date (ISO)",
        name: "date",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["addHours"] } },
      },
      {
        displayName: "Hours",
        name: "hours",
        type: "number",
        default: 24,
        displayOptions: { show: { operation: ["addHours"] } },
      },
      { displayName: "Output Field", name: "outputField", type: "string", default: "timestamp" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const list = items.length > 0 ? items : [{ json: {} }];
    return [
      list.map((item, i) => {
        const op = ctx.getNodeParameter<string>("operation", i, "now");
        const field = ctx.getNodeParameter<string>("outputField", i, "timestamp") || "timestamp";
        let resultIso = new Date().toISOString();
        if (op === "addHours") {
          const baseStr = ctx.getNodeParameter<string>("date", i, "") || resultIso;
          const hours = Number(ctx.getNodeParameter<number>("hours", i, 24));
          const ms = Date.parse(baseStr);
          const baseMs = Number.isNaN(ms) ? Date.now() : ms;
          resultIso = new Date(baseMs + hours * 3600_000).toISOString();
        }
        return {
          json: { ...item.json, [field]: resultIso },
          pairedItem: { item: i },
        };
      }),
    ];
  },
};
