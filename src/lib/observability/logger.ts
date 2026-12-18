import { redactPII } from "@/lib/security/dpdp";

export interface LogContext {
  requestId?: string;
  executionId?: string;
  workspaceId?: string;
  nodeId?: string;
  [key: string]: unknown;
}

export function logStructured(
  level: "info" | "warn" | "error",
  message: string,
  context: LogContext = {}
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(redactPII(context) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
