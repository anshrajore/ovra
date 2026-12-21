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

const MAX_GRAPH_NODES = 500;
const MAX_GRAPH_EDGES = 2000;
const MAX_GRAPH_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MiB

/**
 * Validates workflow nodes, edges, ports, config schemas, and size limits before saving, publishing, or executing.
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

  if (nodes.length > MAX_GRAPH_NODES) {
    errors.push({
      code: "GRAPH_NODE_LIMIT",
      message: `Workflow exceeds maximum of ${MAX_GRAPH_NODES} nodes.`,
    });
    return { valid: false, errors, warnings };
  }

  if (edges.length > MAX_GRAPH_EDGES) {
    errors.push({
      code: "GRAPH_EDGE_LIMIT",
      message: `Workflow exceeds maximum of ${MAX_GRAPH_EDGES} edges.`,
    });
    return { valid: false, errors, warnings };
  }

  const serializedBytes = Buffer.byteLength(JSON.stringify({ nodes, edges }), "utf8");
  if (serializedBytes > MAX_GRAPH_PAYLOAD_BYTES) {
    errors.push({
      code: "GRAPH_PAYLOAD_LIMIT",
      message: `Workflow payload (${serializedBytes} bytes) exceeds 2 MiB limit.`,
    });
    return { valid: false, errors, warnings };
  }

  if (requireNonEmpty && nodes.length === 0) {
    errors.push({
      code: "EMPTY_WORKFLOW",
      message: "Workflow must contain at least one node before publishing or executing.",
    });
    return { valid: false, errors, warnings };
  }

  const nodeIds = new Set<string>();
  const nodeTypeMap = new Map<string, string>();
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
    nodeTypeMap.set(node.id, String(node.type || ""));

    if (String(node.type || "").startsWith("ovra.")) {
      const def = v2NodeRegistry.get(node.type);
      if (!def) {
        errors.push({
          code: "UNKNOWN_NODE_TYPE",
          nodeId: node.id,
          message: `Unknown v2 node type "${node.type}".`,
        });
      } else if (node.config && typeof node.config === "object") {
        // Validate options properties against declared schema values
        for (const prop of def.description.properties) {
          const val = (node.config as Record<string, unknown>)[prop.name];
          if (val !== undefined && prop.type === "options" && prop.options?.length) {
            const allowed = new Set(prop.options.map((o) => String(o.value)));
            if (!allowed.has(String(val))) {
              errors.push({
                code: "INVALID_NODE_CONFIG",
                nodeId: node.id,
                message: `Invalid value "${String(val)}" for "${prop.name}" on node "${node.id}".`,
              });
            }
          }
        }
      }
    }
  }

  const edgeIds = new Set<string>();
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.id) {
      if (edgeIds.has(edge.id)) {
        errors.push({
          code: "DUPLICATE_EDGE_ID",
          message: `Duplicate edge id "${edge.id}".`,
        });
      }
      edgeIds.add(edge.id);
    }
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

    // Validate output port against source node schema when sourceHandle is specified
    const srcType = nodeTypeMap.get(edge.source);
    if (srcType?.startsWith("ovra.") && edge.sourceHandle) {
      const srcDef = v2NodeRegistry.get(srcType);
      if (srcDef && !srcDef.description.outputs.includes(edge.sourceHandle)) {
        errors.push({
          code: "INVALID_SOURCE_PORT",
          nodeId: edge.source,
          message: `Invalid output port "${edge.sourceHandle}" on ${srcType} (allowed: ${srcDef.description.outputs.join(", ")}).`,
        });
      }
    }

    // Validate target node accepts inputs (triggers have inputs: [])
    const tgtType = nodeTypeMap.get(edge.target);
    if (tgtType?.startsWith("ovra.")) {
      const tgtDef = v2NodeRegistry.get(tgtType);
      if (tgtDef && tgtDef.description.inputs.length === 0) {
        errors.push({
          code: "INVALID_TARGET_PORT",
          nodeId: edge.target,
          message: `Trigger node ${tgtType} ("${edge.target}") cannot accept incoming edges.`,
        });
      }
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
