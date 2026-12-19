import { describe, expect, it } from "vitest";
import { appStore } from "../app-store";

describe("appStore blank-first workflow & workspace invariants", () => {
  it("creates new workflows with empty nodes and edges (no pre-added trigger)", () => {
    const wf = appStore.createWorkflow("Blank Pipeline Test", "No pre-added nodes");
    expect(wf.nodes).toEqual([]);
    expect(wf.edges).toEqual([]);
    expect(wf.status).toBe("draft");
    appStore.deleteWorkflow(wf.id);
  });

  it("preserves the four core workspaces (General, SanjeevaniX, NayaMarg, Research)", () => {
    const names = appStore.getWorkspaces().map((w) => w.name);
    expect(names).toContain("General");
    expect(names).toContain("SanjeevaniX");
    expect(names).toContain("NayaMarg");
    expect(names).toContain("Research");
  });
});
