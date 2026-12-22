import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";
import type { WorkflowDefinition } from "@/lib/types/workflow";

/**
 * Validates AI-generated workflow patches before they are allowed onto the Studio canvas.
 */
export function validateAiWorkflowPatch(patch: {
  nodes: WorkflowDefinition["nodes"];
  edges: WorkflowDefinition["edges"];
}) {
  return validateWorkflowGraph({
    nodes: patch.nodes,
    edges: patch.edges,
    requireNonEmpty: true,
  });
}
