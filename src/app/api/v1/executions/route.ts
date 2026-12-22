import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { defaultExecutionProvider } from "@/lib/simulator/engine";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { workflows, workflowVersions } from "@/lib/db/schema";
import {
  getDurableExecutionOwner,
  getServerV2ExecutionResult,
  runServerV2Workflow,
} from "@/lib/engine/v2/run-server-workflow";
import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";

const StartExecutionSchema = z.object({
  workflowId: z.string().min(1),
  workspaceId: z.string().optional(),
  triggerType: z.enum(["manual", "webhook", "schedule"]).default("manual"),
  payload: z.record(z.string(), z.unknown()).optional(),
  workflow: z.any().optional(),
});

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = StartExecutionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid execution payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "operator",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  try {
    let workflow = parsed.data.workflow;

    // Resolve authoritative persisted workflow & immutable version from PostgreSQL when UUID is provided
    if (UUID_RE.test(parsed.data.workflowId)) {
      const persisted = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
        if (!tx) return null;
        const wfRows = await tx
          .select()
          .from(workflows)
          .where(
            and(
              eq(workflows.id, parsed.data.workflowId as any),
              eq(workflows.workspaceId, auth.ctx.workspaceId as any)
            )
          )
          .limit(1);
        if (!wfRows.length) return { notFound: true };
        const wfRow = wfRows[0];
        const verRows = await tx
          .select()
          .from(workflowVersions)
          .where(
            parsed.data.triggerType === "manual"
              ? eq(workflowVersions.workflowId, wfRow.id)
              : and(eq(workflowVersions.workflowId, wfRow.id), eq(workflowVersions.isPublished, true))
          )
          .orderBy(desc(workflowVersions.versionNumber))
          .limit(1);
        if (!verRows.length) return { notFound: true };
        const graph = (verRows[0].graphDefinition || {}) as { nodes?: any[]; edges?: any[] };
        return {
          workflow: {
            id: wfRow.id,
            name: wfRow.name,
            description: wfRow.description || "",
            status: wfRow.status,
            version: verRows[0].versionNumber,
            workspaceId: wfRow.workspaceId,
            lastSavedAt: wfRow.updatedAt?.toISOString?.() || new Date().toISOString(),
            nodes: Array.isArray(graph.nodes) ? graph.nodes : [],
            edges: Array.isArray(graph.edges) ? graph.edges : [],
          },
        };
      });

      if (persisted?.notFound) {
        return NextResponse.json(
          { success: false, error: "Workflow or published version not found in workspace" },
          { status: 404 }
        );
      }
      if (persisted?.workflow) {
        workflow = persisted.workflow;
      }
    } else if (process.env.NODE_ENV === "production" && parsed.data.triggerType !== "manual") {
      return NextResponse.json(
        { success: false, error: "Production triggers require a database-persisted workflow UUID" },
        { status: 400 }
      );
    }

    if (Array.isArray(workflow?.nodes)) {
      const validation = validateWorkflowGraph({
        nodes: workflow.nodes,
        edges: Array.isArray(workflow.edges) ? workflow.edges : [],
        requireNonEmpty: true,
      });
      if (!validation.valid) {
        return NextResponse.json(
          {
            success: false,
            error: validation.errors[0]?.message || "Invalid workflow graph",
            validationErrors: validation.errors,
          },
          { status: 400 }
        );
      }
    }

    const isV2Workflow =
      Array.isArray(workflow?.nodes) &&
      workflow.nodes.some((n: { type?: string }) => String(n?.type || "").startsWith("ovra."));

    if (isV2Workflow) {
      const executionId = crypto.randomUUID();
      void runServerV2Workflow({
        executionId,
        workflow,
        workspaceId: auth.ctx.workspaceId,
        userId: auth.ctx.userId,
        mode: parsed.data.triggerType === "schedule" ? "trigger" : parsed.data.triggerType,
        triggerPayload: parsed.data.payload,
      }).catch((err) => {
        console.error("[OVRA v2 Execution Error]", err);
      });

      return NextResponse.json({
        success: true,
        data: {
          executionId,
          workflowId: workflow.id || parsed.data.workflowId,
          status: "RUNNING",
          startedAt: new Date().toISOString(),
          nodeResults: {},
        },
        meta: { timestamp: new Date().toISOString(), runtime: "v2" },
      });
    }

    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          success: false,
          error: "Legacy simulator execution is disabled in production. Use v2 (ovra.*) nodes.",
        },
        { status: 400 }
      );
    }

    const result = await defaultExecutionProvider.startExecution({
      workflowId: parsed.data.workflowId,
      workflowVersionId: "v1",
      triggerType: parsed.data.triggerType,
      triggerPayload: parsed.data.payload || {},
      workspaceId: auth.ctx.workspaceId,
      organizationId: auth.ctx.orgId,
      workflow,
    } as any);

    return NextResponse.json({
      success: true,
      data: result,
      meta: { timestamp: new Date().toISOString() },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to initiate execution" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;
  const auth = await requireSessionContext(request, { minRole: "viewer", requestedWorkspaceId });
  if (!auth.ok) return auth.response;

  const executionId = searchParams.get("id");

  if (!executionId) {
    return NextResponse.json(
      { success: false, error: "Missing execution id parameter" },
      { status: 400 }
    );
  }

  const ownership = await getDurableExecutionOwner(executionId, auth.ctx.workspaceId);
  if (ownership.found && !ownership.authorized) {
    return NextResponse.json(
      { success: false, error: "Forbidden: execution belongs to another workspace" },
      { status: 403 }
    );
  }

  const result =
    getServerV2ExecutionResult(executionId) ||
    (await defaultExecutionProvider.getExecutionStatus(executionId));
  return NextResponse.json({ success: true, data: result });
}
