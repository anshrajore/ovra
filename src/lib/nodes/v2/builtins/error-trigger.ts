import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const errorTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Error Trigger",
    name: "ovra.errorTrigger",
    icon: "ShieldAlert",
    group: ["trigger"],
    version: 1,
    subtitle: "On workflow failure",
    description: "Receives execution failure context when another workflow routes to this Error Workflow.",
    inputs: [],
    outputs: ["main"],
    properties: [],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    return [items.length > 0 ? items : [{ json: { error: "Sample workflow error", executionId: ctx.executionId } }]];
  },
};
