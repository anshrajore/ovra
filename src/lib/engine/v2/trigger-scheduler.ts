import { and, eq } from "drizzle-orm";
import { withTenantContext } from "@/lib/db";
import { triggerPollCursors } from "@/lib/db/schema";

/**
 * Evaluates a 5-field cron expression ("m h dom mon dow") in a target IANA timezone (e.g. "Asia/Kolkata").
 */
export function isCronDueInTimezone(
  cronExpression: string,
  timezone = "UTC",
  now: Date = new Date()
): boolean {
  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length !== 5) return false;

  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour12: false,
    minute: "numeric",
    hour: "numeric",
    day: "numeric",
    month: "numeric",
    weekday: "short",
  });

  const mapped: Record<string, string> = {};
  for (const p of fmt.formatToParts(now)) {
    mapped[p.type] = p.value;
  }

  const dowMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const values = [
    Number(mapped.minute),
    Number(mapped.hour) % 24,
    Number(mapped.day),
    Number(mapped.month),
    dowMap[mapped.weekday] ?? now.getUTCDay(),
  ];

  return parts.every((field, idx) => matchCronField(field, values[idx]));
}

function matchCronField(field: string, value: number): boolean {
  if (field === "*") return true;
  for (const segment of field.split(",")) {
    if (segment.startsWith("*/")) {
      const step = Number(segment.slice(2));
      if (step > 0 && value % step === 0) return true;
    } else if (segment.includes("-")) {
      const [start, end] = segment.split("-").map(Number);
      if (!Number.isNaN(start) && !Number.isNaN(end) && value >= start && value <= end) {
        return true;
      }
    } else if (Number(segment) === value) {
      return true;
    }
  }
  return false;
}

export async function getDurablePollCursor(
  workspaceId: string,
  workflowId: string,
  nodeId: string
): Promise<Record<string, unknown>> {
  const rows = await withTenantContext(workspaceId, async (tx: any) => {
    if (!tx) return [];
    return await tx
      .select()
      .from(triggerPollCursors)
      .where(
        and(
          eq(triggerPollCursors.workspaceId, workspaceId as any),
          eq(triggerPollCursors.workflowId, workflowId as any),
          eq(triggerPollCursors.nodeId, nodeId)
        )
      )
      .limit(1);
  });
  return (rows[0]?.cursorState as Record<string, unknown>) || {};
}

export async function saveDurablePollCursor(
  workspaceId: string,
  workflowId: string,
  nodeId: string,
  cursorState: Record<string, unknown>
): Promise<void> {
  await withTenantContext(workspaceId, async (tx: any) => {
    if (!tx) return;
    await tx
      .insert(triggerPollCursors)
      .values({
        workspaceId: workspaceId as any,
        workflowId: workflowId as any,
        nodeId,
        cursorState,
        lastPolledAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [triggerPollCursors.workflowId, triggerPollCursors.nodeId],
        set: {
          cursorState,
          lastPolledAt: new Date(),
        },
      });
  });
}
