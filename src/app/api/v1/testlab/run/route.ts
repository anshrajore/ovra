import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { credentialConnections } from "@/lib/db/schema";
import { credentialBroker } from "@/lib/security/credential-broker";
import { safeFetch } from "@/lib/runtime/http-transport";
import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { v2NodeRegistry } from "@/lib/nodes/v2/registry";
import { executeDAGWorkflow } from "@/lib/engine/v2/dag-executor";
import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";
import type { WorkflowDefinition } from "@/lib/types/workflow";

const TestLabRunSchema = z.object({
  mode: z.enum(["single_node", "full_workflow"]),
  workspaceId: z.string().optional(),
  useLiveCredentials: z.boolean().default(false),
  mockInput: z.record(z.string(), z.unknown()).default({}),
  nodeType: z.string().optional(),
  nodeConfig: z.record(z.string(), z.unknown()).default({}),
  workflow: z.any().optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = TestLabRunSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid TestLab request payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "operator",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  registerBuiltinNodesV2();
  const logs: string[] = [];
  const log = (msg: string) => {
    logs.push(`[${new Date().toISOString().slice(11, 23)}] ${msg}`);
  };

  let targetWorkflow: WorkflowDefinition;
  if (parsed.data.mode === "single_node") {
    const nodeType = parsed.data.nodeType || "ovra.noOp";
    const def = v2NodeRegistry.get(nodeType);
    if (!def) {
      return NextResponse.json(
        { success: false, error: `Unknown v2 node type: ${nodeType}` },
        { status: 400 }
      );
    }
    targetWorkflow = {
      id: `testlab_single_${Date.now()}`,
      name: `TestLab Single Node: ${def.description.displayName}`,
      status: "draft",
      version: 1,
      workspaceId: auth.ctx.workspaceId,
      lastSavedAt: new Date().toISOString(),
      nodes: [
        {
          id: "test_node_1",
          type: nodeType as any,
          label: def.description.displayName,
          status: "idle",
          config: parsed.data.nodeConfig,
        },
      ],
      edges: [],
    };
  } else {
    if (!parsed.data.workflow || !Array.isArray(parsed.data.workflow.nodes)) {
      return NextResponse.json(
        { success: false, error: "Missing workflow definition for full_workflow test" },
        { status: 400 }
      );
    }
    targetWorkflow = parsed.data.workflow as WorkflowDefinition;
  }

  const validation = validateWorkflowGraph({
    nodes: targetWorkflow.nodes,
    edges: targetWorkflow.edges || [],
    requireNonEmpty: true,
  });

  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: validation.errors[0]?.message || "Workflow graph validation failed",
        validation,
        logs: [`Graph validation failed: ${validation.errors.map((e) => e.message).join("; ")}`],
      },
      { status: 400 }
    );
  }

  // Validate credential readiness per node
  const credentialChecks: Array<{
    nodeId: string;
    nodeLabel: string;
    connectorId: string | null;
    status: "valid" | "missing" | "not_required";
  }> = [];

  for (const node of targetWorkflow.nodes) {
    const def = v2NodeRegistry.get(node.type);
    const requiredCred = def?.description.credentials?.find((c) => c.required)?.name || null;
    if (!requiredCred) {
      credentialChecks.push({
        nodeId: node.id,
        nodeLabel: node.label,
        connectorId: null,
        status: "not_required",
      });
      continue;
    }

    const rows = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
      if (!tx) return [];
      return await tx
        .select({ id: credentialConnections.id })
        .from(credentialConnections)
        .where(
          and(
            eq(credentialConnections.workspaceId, auth.ctx.workspaceId as any),
            eq(credentialConnections.connectorId, requiredCred),
            isNull(credentialConnections.revokedAt)
          )
        )
        .limit(1);
    });

    credentialChecks.push({
      nodeId: node.id,
      nodeLabel: node.label,
      connectorId: requiredCred,
      status: rows.length > 0 ? "valid" : "missing",
    });
  }

  const executionId = `testlab_${Date.now()}`;
  log(
    `Starting isolated TestLab run (${parsed.data.mode}, liveCredentials=${parsed.data.useLiveCredentials})`
  );

  const result = await executeDAGWorkflow(targetWorkflow, {
    executionId,
    mode: "manual",
    triggerItems: [{ json: parsed.data.mockInput }],
    getCredentials: async (connectorName: string) => {
      if (!parsed.data.useLiveCredentials) {
        log(`Dry-run mode: skipping live credential lease for ${connectorName}`);
        return { accessToken: "dry_run_token", apiKey: "dry_run_key" };
      }
      const rows = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
        if (!tx) return [];
        return await tx
          .select({ id: credentialConnections.id })
          .from(credentialConnections)
          .where(
            and(
              eq(credentialConnections.workspaceId, auth.ctx.workspaceId as any),
              eq(credentialConnections.connectorId, connectorName),
              isNull(credentialConnections.revokedAt)
            )
          )
          .limit(1);
      });
      const credId = rows?.[0]?.id;
      if (!credId) {
        throw new Error(`Missing active ${connectorName} credential in workspace ${auth.ctx.workspaceId}`);
      }
      const lease = await credentialBroker.acquireLease(credId, {
        workspaceId: auth.ctx.workspaceId,
        connectorId: connectorName,
        userId: auth.ctx.userId,
        executionId,
      });
      return lease.decryptedData;
    },
    httpRequest: async (req) => {
      if (!parsed.data.useLiveCredentials) {
        log(`Dry-run HTTP preview: ${req.method || "GET"} ${req.url}`);
        return {
          statusCode: 200,
          headers: { "content-type": "application/json" },
          body: { dryRun: true, method: req.method || "GET", url: req.url, body: req.body },
        };
      }
      const res = await safeFetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
        timeoutMs: 12000,
      });
      return {
        statusCode: res.statusCode,
        headers: res.headers,
        body: res.data,
      };
    },
    onEvent: (evt) => {
      if (evt.nodeId) {
        log(`${evt.type} -> ${evt.nodeId}`);
      }
    },
  });

  log(`TestLab run finished with status=${result.status} in ${result.durationMs}ms`);

  return NextResponse.json({
    success: result.status !== "FAILED",
    validation,
    credentialChecks,
    result,
    logs,
  });
}
