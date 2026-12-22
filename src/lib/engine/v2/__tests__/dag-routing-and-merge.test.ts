import { beforeAll, describe, expect, it } from "vitest";
import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { executeDAGWorkflow } from "../dag-executor";
import type { WorkflowDefinition } from "@/lib/types/workflow";

describe("DAG Executor Multi-Port Switch, Merge Barrier & Expression Evaluation", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("routes Switch node outputs to port 0, 1, 2, or fallback instead of only port 0/1", async () => {
    const wf: WorkflowDefinition = {
      id: "wf_switch_test",
      name: "Switch Multi-Port",
      status: "draft",
      version: 1,
      workspaceId: "ws_1",
      lastSavedAt: "now",
      nodes: [
        {
          id: "sw",
          type: "ovra.switch",
          label: "Switch",
          status: "idle",
          config: { field: "tier", rules: ["gold", "silver", "bronze"] },
        },
        {
          id: "out2",
          type: "ovra.noOp",
          label: "Bronze Branch",
          status: "idle",
        },
      ],
      edges: [
        { id: "e_bronze", source: "sw", sourceHandle: "2", target: "out2" },
      ],
    };

    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_sw",
      mode: "manual",
      triggerItems: [{ json: { tier: "bronze" } }],
    });
    expect(res.status).toBe("SUCCESS");
    expect(res.nodeResults.out2?.status).toBe("success");
    expect(res.nodeResults.out2?.outputs[0][0].json.tier).toBe("bronze");
  });

  it("evaluates {{ $json.field }} AST expressions inside DAG execution", async () => {
    const wf: WorkflowDefinition = {
      id: "wf_expr",
      name: "Expression Test",
      status: "draft",
      version: 1,
      workspaceId: "ws_1",
      lastSavedAt: "now",
      nodes: [
        {
          id: "http",
          type: "ovra.httpRequest",
          label: "HTTP",
          status: "idle",
          config: { method: "GET", url: "https://api.example.com/users/{{$json.userId}}" },
        },
      ],
      edges: [],
    };

    let capturedUrl = "";
    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_expr",
      mode: "manual",
      triggerItems: [{ json: { userId: "usr_42" } }],
      httpRequest: async (req) => {
        capturedUrl = req.url;
        return { statusCode: 200, headers: {}, body: { ok: true } };
      },
    });
    expect(res.status).toBe("SUCCESS");
    expect(capturedUrl).toBe("https://api.example.com/users/usr_42");
  });

  it("waits for all upstream branches before executing Merge node", async () => {
    const wf: WorkflowDefinition = {
      id: "wf_merge",
      name: "Merge Barrier",
      status: "draft",
      version: 1,
      workspaceId: "ws_1",
      lastSavedAt: "now",
      nodes: [
        { id: "root", type: "ovra.noOp", label: "Root", status: "idle" },
        { id: "b1", type: "ovra.noOp", label: "Branch 1", status: "idle" },
        { id: "b2", type: "ovra.noOp", label: "Branch 2", status: "idle" },
        { id: "m", type: "ovra.merge", label: "Merge", status: "idle", config: { mode: "append" } },
      ],
      edges: [
        { id: "e1", source: "root", target: "b1" },
        { id: "e2", source: "root", target: "b2" },
        { id: "e3", source: "b1", target: "m" },
        { id: "e4", source: "b2", target: "m" },
      ],
    };

    const res = await executeDAGWorkflow(wf, {
      executionId: "exec_merge",
      mode: "manual",
      triggerItems: [{ json: { item: 1 } }],
    });
    expect(res.status).toBe("SUCCESS");
    expect(res.nodeResults.m?.outputs[0].length).toBe(2);
  });
});
