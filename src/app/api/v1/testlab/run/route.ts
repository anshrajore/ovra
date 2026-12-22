import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { credentialConnections, testRuns } from "@/lib/db/schema";
import { credentialBroker } from "@/lib/security/credential-broker";
import { safeFetch } from "@/lib/runtime/http-transport";
import { registerBuiltinNodesV2 } from "@/lib/nodes/v2/builtins";
import { v2NodeRegistry } from "@/lib/nodes/v2/registry";
import { isTerminalSuccess, orchestrateExecution } from "@/lib/engine/v2/orchestrator";
import { evaluateTestAssertions } from "@/lib/testlab/assertions";
import { TESTLAB_SAMPLE_WORKFLOWS } from "@/lib/testlab/samples";
import type { WorkflowDefinition } from "@/lib/types/workflow";

const AssertionSchema = z.object({
  id: z.string(),
  path: z.string(),
  operator: z.enum(["eq", "neq", "contains", "gt", "lt", "exists"]),
  expected: z.unknown().optional(),
});

const TestLabRunSchema = z.object({
  mode: z.enum(["single_node", "full_workflow"]),
  workspaceId: z.string().optional(),
  useLiveCredentials: z.boolean().default(false),
  scenario: z
    .enum([
      "normal",
      "rate_limit_429",
      "timeout",
      "large_payload",
      "network_failure",
      "cancellation",
    ])
    .default("normal"),
  timeoutMs: z.number().int().min(10).max(30000).optional(),
  mockInput: z.record(z.string(), z.unknown()).default({}),
  nodeType: z.string().optional(),
  nodeConfig: z.record(z.string(), z.unknown()).default({}),
  workflow: z.any().optional(),
  assertions: z.array(AssertionSchema).default([]),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "viewer", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const history = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
    if (!tx) return [];
    return await tx
      .select()
      .from(testRuns)
      .where(eq(testRuns.workspaceId, auth.ctx.workspaceId as any))
      .orderBy(desc(testRuns.createdAt))
      .limit(50);
  });

  return NextResponse.json({
    success: true,
    data: {
      samples: TESTLAB_SAMPLE_WORKFLOWS,
      history,
    },
  });
}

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

  const scenario = parsed.data.scenario;
  log(`Starting orchestrator-backed TestLab run (mode=${parsed.data.mode}, scenario=${scenario}, liveCredentials=${parsed.data.useLiveCredentials})`);

  const cancelController = new AbortController();
  if (scenario === "cancellation") {
    cancelController.abort(new Error("TestLab fault injection: execution canceled"));
  }

  let httpAttempts = 0;
  try {
    const orchestrated = await orchestrateExecution({
      workspaceId: auth.ctx.workspaceId,
      userId: auth.ctx.userId,
      mode: "testlab",
      workflowId: targetWorkflow.id,
      workflow: targetWorkflow,
      triggerPayload:
        scenario === "large_payload"
          ? { ...parsed.data.mockInput, largeBlob: "x".repeat(70 * 1024) }
          : parsed.data.mockInput,
      waitForCompletion: true,
      timeoutMs: scenario === "timeout" ? parsed.data.timeoutMs ?? 25 : parsed.data.timeoutMs,
      signal: cancelController.signal,
      getCredentialsOverride: async (connectorName: string): Promise<Record<string, string>> => {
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
          executionId: `testlab_${Date.now()}`,
        });
        return lease.decryptedData;
      },
      httpRequestOverride: async (req) => {
        httpAttempts += 1;
        if (scenario === "rate_limit_429" && httpAttempts === 1) {
          log(`Fault injection: simulated HTTP 429 rate limit on attempt ${httpAttempts}`);
          return {
            statusCode: 429,
            headers: { "retry-after": "1", "content-type": "application/json" },
            body: { error: "Rate limit exceeded" },
          };
        }
        if (scenario === "network_failure") {
          log(`Fault injection: simulated ECONNREFUSED on ${req.url}`);
          throw new Error("ECONNREFUSED: Simulated upstream network failure");
        }
        if (scenario === "timeout") {
          await new Promise((r) => setTimeout(r, 80));
        }
        if (!parsed.data.useLiveCredentials) {
          log(`Dry-run HTTP preview: ${req.method || "GET"} ${req.url}`);
          return {
            statusCode: 200,
            headers: { "content-type": "application/json" },
            body: { dryRun: true, method: req.method || "GET", url: req.url, attempt: httpAttempts },
          };
        }
        const res = await safeFetch(req.url, {
          method: (req.method as "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | undefined),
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
    });

    const result = orchestrated.result!;
    const assertionEval = evaluateTestAssertions(result, parsed.data.assertions);
    // Strict terminal interpretation: CANCELED and TIMED_OUT are NEVER treated as success!
    const terminalSuccess = isTerminalSuccess(result.status) && assertionEval.allPassed;

    log(`TestLab run finished with status=${result.status} in ${result.durationMs ?? 0}ms`);

    await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
      if (!tx) return;
      await tx.insert(testRuns).values({
        workspaceId: auth.ctx.workspaceId as any,
        executionId: orchestrated.executionId,
        workflowId: targetWorkflow.id,
        workflowName: targetWorkflow.name,
        workflowVersion: orchestrated.workflowVersion,
        mode: parsed.data.mode,
        scenario,
        status: result.status,
        passed: terminalSuccess,
        durationMs: result.durationMs ?? 0,
        assertions: assertionEval.results,
        logs,
        resultSnapshot: result,
        createdByUserId: auth.ctx.userId,
      });
    }).catch(() => {});

    return NextResponse.json({
      success: terminalSuccess,
      executionId: orchestrated.executionId,
      graphHash: orchestrated.graphHash,
      credentialChecks,
      assertions: assertionEval.results,
      result,
      logs,
    });
  } catch (err: any) {
    const msg = String(err?.message || "TestLab execution failed");
    const status = msg.startsWith("VALIDATION_ERROR:") || msg.startsWith("BAD_REQUEST:") ? 400 : 500;
    return NextResponse.json(
      { success: false, error: msg, logs: [...logs, msg] },
      { status }
    );
  }
}
