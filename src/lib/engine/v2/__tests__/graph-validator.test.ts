import { describe, expect, it } from "vitest";
import { validateWorkflowGraph } from "../graph-validator";

describe("Workflow Graph Validator", () => {
  it("accepts a valid linear v2 DAG", () => {
    const res = validateWorkflowGraph({
      requireNonEmpty: true,
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Webhook", status: "idle" },
        { id: "n2", type: "ovra.if", label: "IF", status: "idle" },
      ],
      edges: [{ id: "e1", source: "n1", target: "n2" }],
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("rejects dangling edges, cycles, and unknown ovra.* node types", () => {
    const dangling = validateWorkflowGraph({
      nodes: [{ id: "n1", type: "ovra.webhook", label: "Webhook", status: "idle" }],
      edges: [{ id: "e1", source: "n1", target: "missing_node" }],
    });
    expect(dangling.valid).toBe(false);
    expect(dangling.errors.some((e) => e.code === "DANGLING_EDGE_TARGET")).toBe(true);

    const cyclic = validateWorkflowGraph({
      nodes: [
        { id: "n1", type: "ovra.if", label: "A", status: "idle" },
        { id: "n2", type: "ovra.noOp", label: "B", status: "idle" },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n1" },
      ],
    });
    expect(cyclic.valid).toBe(false);
    expect(cyclic.errors.some((e) => e.code === "GRAPH_CYCLE")).toBe(true);

    const unknown = validateWorkflowGraph({
      nodes: [{ id: "n1", type: "ovra.nonExistent", label: "Bad", status: "idle" }],
      edges: [],
    });
    expect(unknown.valid).toBe(false);
    expect(unknown.errors.some((e) => e.code === "UNKNOWN_NODE_TYPE")).toBe(true);
  });

  it("rejects invalid ports, trigger targets, duplicate edge IDs, and invalid option configs", () => {
    const badPort = validateWorkflowGraph({
      nodes: [
        { id: "n1", type: "ovra.if", label: "IF", status: "idle", config: { operator: "bad_op" } },
        { id: "n2", type: "ovra.webhook", label: "Trigger", status: "idle" },
      ],
      edges: [
        { id: "e1", source: "n1", sourceHandle: "nonexistent_port", target: "n2" },
        { id: "e1", source: "n1", target: "n2" },
      ],
    });
    expect(badPort.valid).toBe(false);
    const codes = badPort.errors.map((e) => e.code);
    expect(codes).toContain("INVALID_NODE_CONFIG");
    expect(codes).toContain("INVALID_SOURCE_PORT");
    expect(codes).toContain("INVALID_TARGET_PORT");
    expect(codes).toContain("DUPLICATE_EDGE_ID");
  });
});
