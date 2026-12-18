import type { WorkflowDefinition } from "@/lib/types/workflow";
import { BUILTIN_NODES_V2 } from "../builtins";

export const NODE_FIXTURE_WORKFLOWS: Record<string, WorkflowDefinition> = Object.fromEntries(
  BUILTIN_NODES_V2.map((def) => {
    const id = def.description.name;
    return [
      id,
      {
        id: `fixture_${id.replace(/\./g, "_")}`,
        name: `Fixture: ${def.description.displayName}`,
        description: `Reference fixture workflow for ${id}`,
        status: "draft" as const,
        version: 1,
        workspaceId: "ws_team_workspace",
        lastSavedAt: "2026-12-18T00:00:00Z",
        nodes: [
          {
            id: "node_1",
            type: id as any,
            label: def.description.displayName,
            subtitle: def.description.description,
            status: "idle",
            config: Object.fromEntries(
              def.description.properties.map((p) => [p.name, p.default ?? ""])
            ),
          },
        ],
        edges: [],
      },
    ];
  })
);
