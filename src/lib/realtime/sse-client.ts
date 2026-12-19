import type { ExecutionEventPayload } from "@/lib/providers/realtime";

export interface SSEStreamOptions {
  executionId: string;
  sinceSequenceNumber?: number;
  maxReconnects?: number;
  onEvent: (event: ExecutionEventPayload) => void;
  onStatusChange?: (status: "connecting" | "open" | "reconnecting" | "closed") => void;
}

/**
 * Browser SSE client for real-time execution streaming with Last-Event-ID reconnect.
 */
export function subscribeToExecutionStream(options: SSEStreamOptions): () => void {
  const { executionId, onEvent, onStatusChange, maxReconnects = 5 } = options;
  let lastSeq = options.sinceSequenceNumber ?? 0;
  let reconnectAttempts = 0;
  let closed = false;
  let es: EventSource | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const TERMINAL_EVENTS = new Set(["execution.completed", "execution.failed"]);

  const connect = () => {
    if (closed || typeof EventSource === "undefined") return;
    onStatusChange?.(reconnectAttempts === 0 ? "connecting" : "reconnecting");

    const url = `/api/v1/executions/${encodeURIComponent(executionId)}/events?stream=true&since=${lastSeq}`;
    es = new EventSource(url);

    es.onopen = () => {
      reconnectAttempts = 0;
      onStatusChange?.("open");
    };

    const handleMessage = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as ExecutionEventPayload;
        if (typeof parsed.sequenceNumber === "number" && parsed.sequenceNumber > lastSeq) {
          lastSeq = parsed.sequenceNumber;
        }
        onEvent(parsed);
        if (TERMINAL_EVENTS.has(parsed.type)) {
          cleanup();
        }
      } catch {
        // Ignore malformed keepalive/event frames
      }
    };

    const eventTypes = [
      "execution.started",
      "node.started",
      "node.completed",
      "node.failed",
      "node.skipped",
      "execution.completed",
      "execution.failed",
    ];
    for (const type of eventTypes) {
      es.addEventListener(type, handleMessage as EventListener);
    }

    es.onerror = () => {
      es?.close();
      es = null;
      if (closed) return;
      if (reconnectAttempts >= maxReconnects) {
        onStatusChange?.("closed");
        return;
      }
      reconnectAttempts += 1;
      const delay = Math.min(5000, 300 * Math.pow(2, reconnectAttempts - 1));
      onStatusChange?.("reconnecting");
      retryTimer = setTimeout(connect, delay);
    };
  };

  const cleanup = () => {
    closed = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    es?.close();
    es = null;
    onStatusChange?.("closed");
  };

  connect();
  return cleanup;
}
