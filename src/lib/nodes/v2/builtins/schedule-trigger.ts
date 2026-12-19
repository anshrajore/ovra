import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const scheduleTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Schedule Trigger",
    name: "ovra.scheduleTrigger",
    icon: "Clock",
    group: ["trigger"],
    version: 1,
    subtitle: "={{$parameter.cronExpression}}",
    description: "Triggers workflows on a recurring cron or interval schedule.",
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Cron Expression", name: "cronExpression", type: "string", required: true, default: "0 * * * *" },
      { displayName: "Timezone", name: "timezone", type: "string", default: "Asia/Kolkata" },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const cron = ctx.getNodeParameter<string>("cronExpression", 0, "0 * * * *");
    const timezone = ctx.getNodeParameter<string>("timezone", 0, "Asia/Kolkata");
    return [
      [
        {
          json: {
            triggeredAt: new Date().toISOString(),
            cronExpression: cron,
            timezone,
            source: "schedule",
          },
          pairedItem: { item: 0 },
        },
      ],
    ];
  },
};
