import crypto from "crypto";
import { and, asc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { db, withTenantContext } from "@/lib/db";
import { executionIdempotencyKeys, executionJobs } from "@/lib/db/schema";

export type DurableJobStatus = "QUEUED" | "CLAIMED" | "COMPLETED" | "DEAD_LETTER";

export interface DurableExecutionJob {
  id: string;
  workspaceId: string;
  executionId: string;
  workflowId: string;
  workflowVersion: number;
  idempotencyKey?: string | null;
  mode: "manual" | "trigger" | "webhook";
  payload: Record<string, unknown>;
  status: DurableJobStatus;
  attempts: number;
  maxAttempts: number;
  workerId?: string | null;
  leaseExpiresAt?: string | null;
  lastHeartbeatAt?: string | null;
  availableAt: string;
  lastError?: string | null;
}

export interface ExecutionQueueAdapter {
  enqueue(input: {
    workspaceId: string;
    executionId: string;
    workflowId: string;
    workflowVersion?: number;
    idempotencyKey?: string;
    mode?: "manual" | "trigger" | "webhook";
    payload?: Record<string, unknown>;
    maxAttempts?: number;
  }): Promise<{ job: DurableExecutionJob; deduplicated: boolean }>;

  claimNext(workerId: string, leaseMs?: number): Promise<DurableExecutionJob | null>;
  heartbeat(jobId: string, workerId: string, leaseMs?: number): Promise<boolean>;
  complete(jobId: string, workerId: string): Promise<void>;
  fail(jobId: string, workerId: string, errorMessage: string): Promise<DurableJobStatus>;
  reclaimExpiredLeases(nowMs?: number): Promise<number>;
}

/**
 * In-memory implementation sharing the exact same lease, heartbeat, retry,
 * dead-letter, and recovery semantics for unit tests and local dev without Postgres.
 */
export class InMemoryQueueAdapter implements ExecutionQueueAdapter {
  private jobs = new Map<string, DurableExecutionJob>();

  async enqueue(input: {
    workspaceId: string;
    executionId: string;
    workflowId: string;
    workflowVersion?: number;
    idempotencyKey?: string;
    mode?: "manual" | "trigger" | "webhook";
    payload?: Record<string, unknown>;
    maxAttempts?: number;
  }): Promise<{ job: DurableExecutionJob; deduplicated: boolean }> {
    if (input.idempotencyKey) {
      for (const existing of this.jobs.values()) {
        if (
          existing.workspaceId === input.workspaceId &&
          existing.idempotencyKey === input.idempotencyKey
        ) {
          return { job: existing, deduplicated: true };
        }
      }
    }

    const now = new Date().toISOString();
    const job: DurableExecutionJob = {
      id: crypto.randomUUID(),
      workspaceId: input.workspaceId,
      executionId: input.executionId,
      workflowId: input.workflowId,
      workflowVersion: input.workflowVersion ?? 1,
      idempotencyKey: input.idempotencyKey ?? null,
      mode: input.mode ?? "manual",
      payload: input.payload ?? {},
      status: "QUEUED",
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      workerId: null,
      leaseExpiresAt: null,
      lastHeartbeatAt: null,
      availableAt: now,
      lastError: null,
    };
    this.jobs.set(job.id, job);
    return { job, deduplicated: false };
  }

  async claimNext(workerId: string, leaseMs = 30000): Promise<DurableExecutionJob | null> {
    const now = Date.now();
    for (const job of this.jobs.values()) {
      if (job.status === "QUEUED" && Date.parse(job.availableAt) <= now) {
        job.status = "CLAIMED";
        job.workerId = workerId;
        job.attempts += 1;
        job.lastHeartbeatAt = new Date(now).toISOString();
        job.leaseExpiresAt = new Date(now + leaseMs).toISOString();
        return { ...job };
      }
    }
    return null;
  }

  async heartbeat(jobId: string, workerId: string, leaseMs = 30000): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "CLAIMED" || job.workerId !== workerId) return false;
    const now = Date.now();
    job.lastHeartbeatAt = new Date(now).toISOString();
    job.leaseExpiresAt = new Date(now + leaseMs).toISOString();
    return true;
  }

  async complete(jobId: string, workerId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job || job.workerId !== workerId) return;
    job.status = "COMPLETED";
    job.leaseExpiresAt = null;
  }

  async fail(jobId: string, workerId: string, errorMessage: string): Promise<DurableJobStatus> {
    const job = this.jobs.get(jobId);
    if (!job || job.workerId !== workerId) return "DEAD_LETTER";
    job.lastError = errorMessage;
    job.leaseExpiresAt = null;
    if (job.attempts >= job.maxAttempts) {
      job.status = "DEAD_LETTER";
      return "DEAD_LETTER";
    }
    const backoffMs = Math.min(60000, 1000 * Math.pow(2, job.attempts - 1));
    job.status = "QUEUED";
    job.workerId = null;
    job.availableAt = new Date(Date.now() + backoffMs).toISOString();
    return "QUEUED";
  }

  async reclaimExpiredLeases(nowMs = Date.now()): Promise<number> {
    let reclaimed = 0;
    for (const job of this.jobs.values()) {
      if (
        job.status === "CLAIMED" &&
        job.leaseExpiresAt &&
        Date.parse(job.leaseExpiresAt) <= nowMs
      ) {
        if (job.attempts >= job.maxAttempts) {
          job.status = "DEAD_LETTER";
          job.lastError = "Worker lease expired after max attempts";
        } else {
          job.status = "QUEUED";
          job.workerId = null;
          job.leaseExpiresAt = null;
          job.availableAt = new Date().toISOString();
        }
        reclaimed += 1;
      }
    }
    return reclaimed;
  }
}

/**
 * PostgreSQL-backed durable queue using `execution_jobs` with leases,
 * heartbeats, exponential backoff retries, dead-lettering, and watchdog recovery.
 */
export class PostgresQueueAdapter implements ExecutionQueueAdapter {
  async enqueue(input: {
    workspaceId: string;
    executionId: string;
    workflowId: string;
    workflowVersion?: number;
    idempotencyKey?: string;
    mode?: "manual" | "trigger" | "webhook";
    payload?: Record<string, unknown>;
    maxAttempts?: number;
  }): Promise<{ job: DurableExecutionJob; deduplicated: boolean }> {
    if (!db) {
      throw new Error("DATABASE_URL is required for PostgresQueueAdapter.");
    }

    if (input.idempotencyKey) {
      const existing = await db
        .select()
        .from(executionJobs)
        .where(
          and(
            eq(executionJobs.workspaceId, input.workspaceId as any),
            eq(executionJobs.idempotencyKey, input.idempotencyKey)
          )
        )
        .limit(1);
      if (existing.length > 0) {
        const row = existing[0] as any;
        return {
          deduplicated: true,
          job: {
            ...row,
            availableAt: row.availableAt.toISOString(),
            leaseExpiresAt: row.leaseExpiresAt?.toISOString() ?? null,
            lastHeartbeatAt: row.lastHeartbeatAt?.toISOString() ?? null,
          },
        };
      }
    }

    const [inserted] = await db
      .insert(executionJobs)
      .values({
        workspaceId: input.workspaceId as any,
        executionId: input.executionId as any,
        workflowId: input.workflowId as any,
        workflowVersion: input.workflowVersion ?? 1,
        idempotencyKey: input.idempotencyKey ?? null,
        mode: input.mode ?? "manual",
        payload: input.payload ?? {},
        status: "QUEUED",
        maxAttempts: input.maxAttempts ?? 3,
      })
      .returning();

    const row = inserted as any;
    return {
      deduplicated: false,
      job: {
        ...row,
        availableAt: row.availableAt.toISOString(),
        leaseExpiresAt: null,
        lastHeartbeatAt: null,
      },
    };
  }

  async claimNext(workerId: string, leaseMs = 30000): Promise<DurableExecutionJob | null> {
    if (!db) return null;
    const now = new Date();
    const leaseExpires = new Date(now.getTime() + leaseMs);

    const candidates = await db
      .select()
      .from(executionJobs)
      .where(and(eq(executionJobs.status, "QUEUED"), lte(executionJobs.availableAt, now)))
      .orderBy(asc(executionJobs.availableAt))
      .limit(1);

    if (!candidates.length) return null;
    const candidate = candidates[0];

    const updated = await db
      .update(executionJobs)
      .set({
        status: "CLAIMED",
        workerId,
        attempts: sql`${executionJobs.attempts} + 1`,
        lastHeartbeatAt: now,
        leaseExpiresAt: leaseExpires,
        updatedAt: now,
      })
      .where(and(eq(executionJobs.id, candidate.id), eq(executionJobs.status, "QUEUED")))
      .returning();

    if (!updated.length) return null;
    const row = updated[0] as any;
    return {
      ...row,
      availableAt: row.availableAt.toISOString(),
      leaseExpiresAt: row.leaseExpiresAt?.toISOString() ?? null,
      lastHeartbeatAt: row.lastHeartbeatAt?.toISOString() ?? null,
    };
  }

  async heartbeat(jobId: string, workerId: string, leaseMs = 30000): Promise<boolean> {
    if (!db) return false;
    const now = new Date();
    const updated = await db
      .update(executionJobs)
      .set({
        lastHeartbeatAt: now,
        leaseExpiresAt: new Date(now.getTime() + leaseMs),
        updatedAt: now,
      })
      .where(
        and(
          eq(executionJobs.id, jobId as any),
          eq(executionJobs.status, "CLAIMED"),
          eq(executionJobs.workerId, workerId)
        )
      )
      .returning({ id: executionJobs.id });
    return updated.length > 0;
  }

  async complete(jobId: string, workerId: string): Promise<void> {
    if (!db) return;
    await db
      .update(executionJobs)
      .set({
        status: "COMPLETED",
        leaseExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(executionJobs.id, jobId as any), eq(executionJobs.workerId, workerId)));
  }

  async fail(jobId: string, workerId: string, errorMessage: string): Promise<DurableJobStatus> {
    if (!db) return "DEAD_LETTER";
    const rows = await db
      .select()
      .from(executionJobs)
      .where(eq(executionJobs.id, jobId as any))
      .limit(1);
    if (!rows.length) return "DEAD_LETTER";
    const row = rows[0];
    const deadLetter = row.attempts >= row.maxAttempts;
    const backoffMs = Math.min(60000, 1000 * Math.pow(2, Math.max(0, row.attempts - 1)));

    await db
      .update(executionJobs)
      .set({
        status: deadLetter ? "DEAD_LETTER" : "QUEUED",
        workerId: deadLetter ? workerId : null,
        leaseExpiresAt: null,
        lastError: errorMessage,
        availableAt: deadLetter ? row.availableAt : new Date(Date.now() + backoffMs),
        updatedAt: new Date(),
      })
      .where(and(eq(executionJobs.id, jobId as any), eq(executionJobs.workerId, workerId)));

    return deadLetter ? "DEAD_LETTER" : "QUEUED";
  }

  async reclaimExpiredLeases(nowMs = Date.now()): Promise<number> {
    if (!db) return 0;
    const now = new Date(nowMs);
    const expired = await db
      .select()
      .from(executionJobs)
      .where(
        and(
          eq(executionJobs.status, "CLAIMED"),
          isNotNull(executionJobs.leaseExpiresAt),
          lte(executionJobs.leaseExpiresAt, now)
        )
      );

    let count = 0;
    for (const row of expired) {
      const dead = row.attempts >= row.maxAttempts;
      await db
        .update(executionJobs)
        .set({
          status: dead ? "DEAD_LETTER" : "QUEUED",
          workerId: null,
          leaseExpiresAt: null,
          lastError: dead ? "Worker lease expired after max attempts" : row.lastError,
          availableAt: now,
          updatedAt: now,
        })
        .where(eq(executionJobs.id, row.id));
      count += 1;
    }
    return count;
  }
}

/**
 * Checks/records an idempotency key for external side-effect nodes (payments, emails, webhooks)
 * so crashed/retried workers never duplicate completed external actions.
 */
export async function recordSideEffectOnce<T>(params: {
  workspaceId: string;
  idempotencyKey: string;
  nodeId: string;
  fn: () => Promise<T>;
}): Promise<{ result: T; deduplicated: boolean }> {
  const existing = await withTenantContext(params.workspaceId, async (tx: any) => {
    if (!tx) return null;
    const rows = await tx
      .select()
      .from(executionIdempotencyKeys)
      .where(
        and(
          eq(executionIdempotencyKeys.workspaceId, params.workspaceId as any),
          eq(executionIdempotencyKeys.idempotencyKey, params.idempotencyKey),
          eq(executionIdempotencyKeys.nodeId, params.nodeId)
        )
      )
      .limit(1);
    return rows[0] || null;
  });

  if (existing) {
    return { result: existing.resultPayload as T, deduplicated: true };
  }

  const result = await params.fn();

  await withTenantContext(params.workspaceId, async (tx: any) => {
    if (!tx) return;
    await tx
      .insert(executionIdempotencyKeys)
      .values({
        workspaceId: params.workspaceId as any,
        idempotencyKey: params.idempotencyKey,
        nodeId: params.nodeId,
        status: "COMPLETED",
        resultPayload: result as any,
      })
      .onConflictDoNothing();
  }).catch(() => {});

  return { result, deduplicated: false };
}

export const durableQueue: ExecutionQueueAdapter = db
  ? new PostgresQueueAdapter()
  : new InMemoryQueueAdapter();
