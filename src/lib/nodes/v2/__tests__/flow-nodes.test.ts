import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import type { INodeExecutionContext, INodeExecutionData } from "../types";

function ctxFor(items: INodeExecutionData[], params: Record<string, unknown>): INodeExecutionContext {
  return {
    executionId: "ex_flow",
    workflowId: "wf_flow",
    workspaceId: "ws_flow",
    nodeId: "n_flow",
    nodeVersion: 1,
    mode: "manual",
    signal: new AbortController().signal,
    getInputData: () => items,
    getNodeParameter: <T = unknown>(name: string, _idx?: number, fb?: T) =>
      (params[name] !== undefined ? params[name] : fb) as T,
    getCredentials: async () => ({}),
    evaluateExpression: (e) => e,
    httpRequest: async () => ({ statusCode: 200, headers: {}, body: {} }),
    isNodeFeatureEnabled: () => true,
    logger: { info: () => {}, warn: () => {}, error: () => {} },
  };
}

describe("Core Flow Control Nodes (IF, Switch, Merge, Loop, Wait)", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("routes matching and non-matching items in IF node with pairedItem lineage", async () => {
    const ifNode = v2NodeRegistry.get("ovra.if")!;
    const out = await ifNode.execute!(
      ctxFor(
        [{ json: { amount: 1500 } }, { json: { amount: 200 } }],
        { field: "amount", operator: "greater_than", value: "1000" }
      )
    );
    expect(out[0]).toHaveLength(1);
    expect(out[0][0].json.amount).toBe(1500);
    expect(out[0][0].pairedItem).toEqual({ item: 0 });
    expect(out[1]).toHaveLength(1);
    expect(out[1][0].json.amount).toBe(200);
    expect(out[1][0].pairedItem).toEqual({ item: 1 });
  });

  it("splits items into batches in Loop node", async () => {
    const loopNode = v2NodeRegistry.get("ovra.loop")!;
    const out = await loopNode.execute!(
      ctxFor(
        [{ json: { id: 1 } }, { json: { id: 2 } }, { json: { id: 3 } }],
        { batchSize: 2 }
      )
    );
    expect(out[0]).toHaveLength(2);
    expect(out[1]).toHaveLength(1);
  });

  it("merges items in append mode", async () => {
    const mergeNode = v2NodeRegistry.get("ovra.merge")!;
    const out = await mergeNode.execute!(
      ctxFor([{ json: { a: 1 } }, { json: { b: 2 } }], { mode: "append" })
    );
    expect(out[0]).toHaveLength(4);
  });
});
