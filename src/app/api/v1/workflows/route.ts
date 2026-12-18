import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { workflows } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const SaveWorkflowSchema = z.object({
  id: z.string().optional(),
  workspaceId: z.string().optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  version: z.number().int().positive().default(1),
});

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

  return NextResponse.json({
    success: true,
    data: {
      id: parsed.data.id || `wf_${Date.now()}`,
      workspaceId: auth.ctx.workspaceId,
      name: parsed.data.name,
      version: parsed.data.version + 1,
      status: parsed.data.status,
      updatedAt: new Date().toISOString(),
    },
  });
}
