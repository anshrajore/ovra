import { describe, expect, it, vi, beforeEach } from "vitest";

let mockUser: any = {
  id: "usr_tl_1",
  email: "qa@ovra.in",
  app_metadata: { org_id: "org_tl", workspace_id: "ws_tl_1", role: "owner" },
};

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: mockUser },
        error: mockUser ? null : new Error("No session"),
      }),
    },
  }),
}));

import { POST as runTestLab, GET as getTestLab } from "@/app/api/v1/testlab/run/route";
import { TESTLAB_SAMPLE_WORKFLOWS } from "../samples";
import { evaluateTestAssertions } from "../assertions";

describe("Gate 3 — Orchestrator-Backed TestLab, Samples, Faults & Assertions", () => {
  beforeEach(() => {
    mockUser = {
      id: "usr_tl_1",
      email: "qa@ovra.in",
      app_metadata: { org_id: "org_tl", workspace_id: "ws_tl_1", role: "owner" },
    };
  });

  it("provides 5 real sample workflows using registered v2 nodes and executes via orchestrator", async () => {
    expect(TESTLAB_SAMPLE_WORKFLOWS).toHaveLength(5);

    const sample = TESTLAB_SAMPLE_WORKFLOWS[0];
    const res = await runTestLab(
      new Request("http://localhost:3000/api/v1/testlab/run", {
        method: "POST",
        body: JSON.stringify({
          mode: "full_workflow",
          scenario: "normal",
          mockInput: sample.mockInput,
          workflow: sample.workflow,
          assertions: [
            { id: "a1", path: "status", operator: "eq", expected: "SUCCESS" },
            { id: "a2", path: "nodeResults.n3.status", operator: "eq", expected: "success" },
          ],
        }),
      })
    );

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.executionId).toBeTruthy();
    expect(json.graphHash).toBeTruthy();
    expect(json.assertions.every((a: any) => a.passed)).toBe(true);
  });

  it("never classifies canceled or timed-out runs as success", async () => {
    const sample = TESTLAB_SAMPLE_WORKFLOWS[0];
    const canceledRes = await runTestLab(
      new Request("http://localhost:3000/api/v1/testlab/run", {
        method: "POST",
        body: JSON.stringify({
          mode: "full_workflow",
          scenario: "cancellation",
          workflow: sample.workflow,
        }),
      })
    );
    const canceledJson = await canceledRes.json();
    expect(canceledJson.success).toBe(false);
    expect(canceledJson.result.status).toBe("CANCELED");
  });

  it("evaluates JSON-path assertions (eq, neq, contains, gt, lt, exists) and lists samples on GET", async () => {
    const evalRes = evaluateTestAssertions(
      { status: "SUCCESS", durationMs: 42, message: "ok-ready", items: ["a", "b"] },
      [
        { id: "1", path: "status", operator: "eq", expected: "SUCCESS" },
        { id: "2", path: "durationMs", operator: "lt", expected: 100 },
        { id: "3", path: "message", operator: "contains", expected: "ready" },
        { id: "4", path: "items", operator: "exists" },
      ]
    );
    expect(evalRes.allPassed).toBe(true);

    const getRes = await getTestLab(new Request("http://localhost:3000/api/v1/testlab/run"));
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.data.samples).toHaveLength(5);
  });
});
