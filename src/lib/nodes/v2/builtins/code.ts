import type { INodeExecutionContext, INodeExecutionData, NodeDefinition } from "../types";
import { runIsolatedCode } from "@/lib/security/code-sandbox";
import { codeNodeDescriptionV2 } from "./catalog";

export const codeNodeV2: NodeDefinition = {
  description: codeNodeDescriptionV2,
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
