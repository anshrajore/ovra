import { NextResponse } from "next/server";
import { supabaseRealtimeProvider } from "@/lib/providers/supabase-realtime";
import { requireSessionContext } from "@/lib/security/auth-guard";
import {
  getDurableExecutionEvents,
  getDurableExecutionOwner,
} from "@/lib/engine/v2/run-server-workflow";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;

    const auth = await requireSessionContext(request, {
      minRole: "viewer",
      requestedWorkspaceId,
    });
    if (!auth.ok) return auth.response;

    const ownership = await getDurableExecutionOwner(id, auth.ctx.workspaceId);
    if (ownership.found && !ownership.authorized) {
      return NextResponse.json(
        { success: false, error: "Forbidden: execution belongs to another workspace" },
        { status: 403 }
      );
    }
    const lastEventId = request.headers.get("last-event-id");
    const since = parseInt(
      searchParams.get("since") || lastEventId || "0",
      10
    );

    const accept = request.headers.get("accept") || "";
    const stream = searchParams.get("stream") === "true" || accept.includes("text/event-stream");

    if (stream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          let lastSentSeq = Number.isFinite(since) ? since : 0;
          const initialEvents = await getDurableExecutionEvents(id, auth.ctx.workspaceId, lastSentSeq);
          for (const evt of initialEvents) {
            if (evt.sequenceNumber <= lastSentSeq) continue;
            lastSentSeq = evt.sequenceNumber;
            const payload = `id: ${evt.sequenceNumber}\nevent: ${evt.type}\ndata: ${JSON.stringify(evt)}\n\n`;
            controller.enqueue(encoder.encode(payload));
          }

          const TERMINAL_EVENTS = new Set([
            "execution.completed",
            "execution.failed",
            "execution.canceled",
            "execution.timed_out",
          ]);

          const unsubscribe = supabaseRealtimeProvider.subscribe(id, (evt) => {
            try {
              if (evt.sequenceNumber <= lastSentSeq) return;
              lastSentSeq = evt.sequenceNumber;
              const payload = `id: ${evt.sequenceNumber}\nevent: ${evt.type}\ndata: ${JSON.stringify(evt)}\n\n`;
              controller.enqueue(encoder.encode(payload));
              if (TERMINAL_EVENTS.has(evt.type)) {
                clearInterval(heartbeat);
                unsubscribe();
                try {
                  controller.close();
                } catch {
                  // already closed
                }
              }
            } catch {
              // Ignore closed stream backpressure
            }
          });

          const heartbeat = setInterval(() => {
            try {
              controller.enqueue(encoder.encode(`: keepalive\n\n`));
            } catch {
              clearInterval(heartbeat);
              unsubscribe();
            }
          }, 15000);

          request.signal.addEventListener("abort", () => {
            clearInterval(heartbeat);
            unsubscribe();
            try {
              controller.close();
            } catch {
              // already closed
            }
          });
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const events = await getDurableExecutionEvents(id, auth.ctx.workspaceId, since);

    return NextResponse.json({
      success: true,
      data: {
        executionId: id,
        sinceSequenceNumber: since,
        events,
        count: events.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch execution events" },
      { status: 500 }
    );
  }
}
