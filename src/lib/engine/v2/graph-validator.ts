import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { v2NodeRegistry } from "@/lib/nodes/v2/registry";
import type { WorkflowDefinition, WorkflowNodeData } from "@/lib/types/workflow";

export interface GraphValidationIssue {
  code: string;
  message: string;
  nodeId?: string;
}

export interface GraphValidationResult {
  valid: boolean;
  errors: GraphValidationIssue[];
  warnings: GraphValidationIssue[];
}

/**
 * Validates workflow nodes & edges before saving, publishing, or executing.
 */
export function validateWorkflowGraph(params: {
  nodes: WorkflowNodeData[];
  edges: WorkflowDefinition["edges"];
  requireNonEmpty?: boolean;
}): GraphValidationResult {
  registerBuiltinNodesV2();
  const errors: GraphValidationIssue[] = [];
  const warnings: GraphValidationIssue[] = [];
  const { nodes, edges, requireNonEmpty = false } = params;

  if (requireNonEmpty && nodes.length === 0) {
    errors.push({
      code: "EMPTY_WORKFLOW",
      message: "Workflow must contain at least one node before publishing or executing.",
    });
    return { valid: false, errors, warnings };
  }

  const nodeIds = new Set<string>();
  for (const node of nodes) {
    if (!node.id || !node.id.trim()) {
      errors.push({ code: "MISSING_NODE_ID", message: "Every node must have a non-empty id." });
      continue;
    }
    if (nodeIds.has(node.id)) {
      errors.push({
        code: "DUPLICATE_NODE_ID",
        nodeId: node.id,
        message: `Duplicate node id "${node.id}".`,
      });
    }
    nodeIds.add(node.id);

    if (String(node.type || "").startsWith("ovra.") && !v2NodeRegistry.has(node.type)) {
      errors.push({
        code: "UNKNOWN_NODE_TYPE",
        nodeId: node.id,
        message: `Unknown v2 node type "${node.type}".`,
      });
    }
  }

  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push({
        code: "DANGLING_EDGE_SOURCE",
        message: `Edge "${edge.id}" references missing source node "${edge.source}".`,
      });
    }
    if (!nodeIds.has(edge.target)) {
      errors.push({
        code: "DANGLING_EDGE_TARGET",
        message: `Edge "${edge.id}" references missing target node "${edge.target}".`,
      });
    }
    if (edge.source === edge.target) {
      errors.push({
        code: "SELF_LOOP",
        nodeId: edge.source,
        message: `Node "${edge.source}" cannot connect to itself.`,
      });
    }
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      const list = adj.get(edge.source) || [];
      list.push(edge.target);
      adj.set(edge.source, list);
    }
  }

  // Detect cycles in DAG (0 = unvisited, 1 = visiting, 2 = visited)
  const state = new Map<string, 0 | 1 | 2>();
  const hasCycle = (id: string): boolean => {
    const s = state.get(id) ?? 0;
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(id, 1);
    for (const next of adj.get(id) || []) {
      if (hasCycle(next)) return true;
    }
    state.set(id, 2);
    return false;
  };

  for (const id of nodeIds) {
    if ((state.get(id) ?? 0) === 0 && hasCycle(id)) {
      errors.push({
        code: "GRAPH_CYCLE",
        nodeId: id,
        message: "Workflow graph contains a cycle. Use ovra.loop for bounded iteration.",
      });
      break;
    }
  }

  if (nodes.length > 1 && edges.length === 0) {
    warnings.push({
      code: "DISCONNECTED_NODES",
      message: "Workflow has multiple nodes with no connecting edges.",
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}
