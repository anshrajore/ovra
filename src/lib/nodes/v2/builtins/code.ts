import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";
import { runIsolatedCode } from "@/lib/security/code-sandbox";

export const codeNodeV2: NodeDefinition = {
  description: {
    displayName: "Code (Isolated)",
    name: "ovra.code",
    icon: "Code2",
    group: ["transform"],
    version: 1,
    description:
      "Runs JavaScript transformations in an isolated child process with zero network, zero env/secret access, and strict CPU/memory limits.",
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "JavaScript Code",
        name: "jsCode",
        type: "string",
        required: true,
        noDataExpression: true,
        default: "return items.map((item, idx) => ({ ...item, processed: true, idx }));",
      },
      {
        displayName: "Timeout (ms)",
        name: "timeoutMs",
        type: "number",
        default: 2000,
      },
    ],
  },
  async execute(ctx: INodeExecutionContext): Promise<INodeExecutionData[][]> {
    const items = ctx.getInputData();
    const code = ctx.getNodeParameter<string>("jsCode", 0, "return items;");
    const timeoutMs = ctx.getNodeParameter<number>("timeoutMs", 0, 2000);

    const rawInputs = items.map((it) => it.json);
    const result = await runIsolatedCode({
      code,
      items: rawInputs,
      timeoutMs,
      maxMemoryMb: 64,
    });

    const out: INodeExecutionData[] = result.items.map((obj, idx) => ({
      json:
        obj && typeof obj === "object" && !Array.isArray(obj)
          ? (obj as Record<string, unknown>)
          : { value: obj },
      pairedItem: { item: Math.min(idx, Math.max(0, items.length - 1)) },
    }));

    return [out];
  },
};
