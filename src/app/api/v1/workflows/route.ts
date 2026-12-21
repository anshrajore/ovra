import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { workflows, workflowVersions } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { validateWorkflowGraph } from "@/lib/engine/v2/graph-validator";

const SaveWorkflowSchema = z.object({
  id: z.string().optional(),
  workspaceId: z.string().optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  version: z.number().int().positive().default(1),
  nodes: z.array(z.any()).default([]),
  edges: z.array(z.any()).default([]),
  notes: z.string().max(500).optional(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;

  const auth = await requireSessionContext(request, {
    minRole: "viewer",
    requestedWorkspaceId,
  });
  if (!auth.ok) return auth.response;

  const rows = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
    if (!tx) return [];
    return await tx
      .select()
      .from(workflows)
      .where(eq(workflows.workspaceId, auth.ctx.workspaceId as any));
  });

  return NextResponse.json({
    success: true,
    data: rows,
    meta: {
      total: rows.length,
      workspaceId: auth.ctx.workspaceId,
      timestamp: new Date().toISOString(),
    },
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = SaveWorkflowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid workflow payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "editor",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  const validation = validateWorkflowGraph({
    nodes: parsed.data.nodes,
    edges: parsed.data.edges,
    requireNonEmpty: parsed.data.status === "active",
  });
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: validation.errors[0]?.message || "Workflow graph validation failed",
        validationErrors: validation.errors,
      },
      { status: 400 }
    );
  }

  const workflowId =
    parsed.data.id && UUID_REGEX.test(parsed.data.id)
      ? parsed.data.id
      : crypto.randomUUID();
  const isPublishing = parsed.data.status === "active";

  try {
    const saved = await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
      if (!tx) return null;

      const existing = await tx
        .select()
        .from(workflows)
        .where(
          and(
            eq(workflows.id, workflowId as any),
            eq(workflows.workspaceId, auth.ctx.workspaceId as any)
          )
        )
        .limit(1);

      const nextVersion = existing.length > 0 ? existing[0].activeVersion + 1 : parsed.data.version;
      const nextRevision = existing.length > 0 ? existing[0].revision + 1 : 1;

      if (existing.length > 0) {
        await tx
          .update(workflows)
          .set({
            name: parsed.data.name,
            description: parsed.data.description ?? existing[0].description,
            status: parsed.data.status,
            activeVersion: nextVersion,
            revision: nextRevision,
            updatedBy: UUID_REGEX.test(auth.ctx.userId) ? (auth.ctx.userId as any) : null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(workflows.id, workflowId as any),
              eq(workflows.workspaceId, auth.ctx.workspaceId as any)
            )
          );
      } else {
        await tx.insert(workflows).values({
          id: workflowId as any,
          workspaceId: auth.ctx.workspaceId as any,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          status: parsed.data.status,
          activeVersion: nextVersion,
          revision: nextRevision,
          updatedBy: UUID_REGEX.test(auth.ctx.userId) ? (auth.ctx.userId as any) : null,
        });
      }

      // Persist immutable workflow version snapshot
      await tx.insert(workflowVersions).values({
        workflowId: workflowId as any,
        versionNumber: nextVersion,
        isPublished: isPublishing,
        publishedBy: isPublishing ? auth.ctx.email || auth.ctx.userId : null,
        graphDefinition: {
          nodes: parsed.data.nodes,
          edges: parsed.data.edges,
        },
        notes: parsed.data.notes ?? (isPublishing ? "Published from OVRA Studio" : "Saved draft"),
      });

      return {
        id: workflowId,
        workspaceId: auth.ctx.workspaceId,
        name: parsed.data.name,
        version: nextVersion,
        revision: nextRevision,
        status: parsed.data.status,
        persisted: true,
        updatedAt: new Date().toISOString(),
      };
    });

    if (!saved) {
      return NextResponse.json(
        {
          success: false,
          error: "Database persistence unavailable (DATABASE_URL not configured).",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, data: saved });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to persist workflow" },
      { status: 500 }
    );
  }
}
