import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";

export const stopAndErrorNodeV2: NodeDefinition = {
  description: {
    displayName: "Stop and Error",
    name: "ovra.stopAndError",
    icon: "AlertOctagon",
    group: ["flow"],
    version: 1,
    subtitle: "={{$parameter.errorMessage}}",
    description: "Explicitly stops execution and raises a structured workflow error.",
    inputs: ["main"],
    outputs: ["error"],
    properties: [
      {
        displayName: "Error Message",
        name: "errorMessage",
        type: "string",
        required: true,
        default: "Workflow stopped due to validation failure",
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const message = ctx.getNodeParameter<string>("errorMessage", 0, "Workflow stopped");
    throw new Error(message);
  },
};
