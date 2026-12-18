import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { withTenantContext } from "@/lib/db";
import { auditLogs, executions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const ErasureSchema = z.object({
  workspaceId: z.string().min(1),
  reason: z.string().min(3).max(500),
  confirmErasure: z.literal(true),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = ErasureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid erasure request payload" },
      { status: 400 }
    );
  }

  const auth = await requireSessionContext(request, {
    minRole: "admin",
    requestedWorkspaceId: parsed.data.workspaceId,
  });
  if (!auth.ok) return auth.response;

  await withTenantContext(auth.ctx.workspaceId, auth.ctx.userId, async (tx: any) => {
    if (!tx) return;
    await tx.delete(executions).where(eq(executions.workspaceId, auth.ctx.workspaceId as any));
    await tx.insert(auditLogs).values({
      workspaceId: auth.ctx.workspaceId as any,
      userId: auth.ctx.userId as any,
      action: "dpdp.erasure.executed",
      resourceType: "workspace_executions",
      resourceId: auth.ctx.workspaceId,
      details: { reason: parsed.data.reason },
    });
  });

  return NextResponse.json({
    success: true,
    erasedAt: new Date().toISOString(),
    workspaceId: auth.ctx.workspaceId,
  });
}
