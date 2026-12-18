import crypto from "crypto";

export interface QueuedExecutionJob {
  jobId: string;
  executionId: string;
  workflowId: string;
  orgId: string;
  workspaceId: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  enqueuedAt: string;
  errorWorkflowId?: string;
}

export interface DeadLetterRecord {
  job: QueuedExecutionJob;
  reason: string;
  failedAt: string;
}

export interface QueueWorkerAdapter {
  enqueue(job: Omit<QueuedExecutionJob, "jobId" | "attempts" | "enqueuedAt">): Promise<string>;
  getQueueDepth(orgId?: string): Promise<number>;
  getDeadLetters(): Promise<DeadLetterRecord[]>;
}

/**
 * Bounded queue worker with per-org concurrency caps, dead-letter queue (DLQ),
 * and Error Workflow routing. Designed with adapter parity for BullMQ/Redis & pg-boss.
 */
export class BoundedWorkerQueue implements QueueWorkerAdapter {
  private pending: QueuedExecutionJob[] = [];
  private activeByOrg = new Map<string, number>();
  private dlq: DeadLetterRecord[] = [];
  private readonly maxConcurrencyPerOrg: number;
  private onErrorWorkflowTrigger?: (errorWorkflowId: string, deadLetter: DeadLetterRecord) => Promise<void>;

  constructor(options?: {
    maxConcurrencyPerOrg?: number;
    onErrorWorkflowTrigger?: (errorWorkflowId: string, deadLetter: DeadLetterRecord) => Promise<void>;
  }) {
    this.maxConcurrencyPerOrg = options?.maxConcurrencyPerOrg ?? 5;
    this.onErrorWorkflowTrigger = options?.onErrorWorkflowTrigger;
  }

  public async enqueue(
    jobInput: Omit<QueuedExecutionJob, "jobId" | "attempts" | "enqueuedAt">
  ): Promise<string> {
    const jobId = `job_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    this.pending.push({
      ...jobInput,
      jobId,
      attempts: 0,
      enqueuedAt: new Date().toISOString(),
    });
    return jobId;
  }

  public async processNext(
    handler: (job: QueuedExecutionJob) => Promise<void>
  ): Promise<boolean> {
    const idx = this.pending.findIndex((j) => {
      const running = this.activeByOrg.get(j.orgId) || 0;
      return running < this.maxConcurrencyPerOrg;
    });

    if (idx === -1) return false;

    const [job] = this.pending.splice(idx, 1);
    const prevCount = this.activeByOrg.get(job.orgId) || 0;
    this.activeByOrg.set(job.orgId, prevCount + 1);
    job.attempts += 1;

    try {
      await handler(job);
    } catch (err: any) {
      if (job.attempts < job.maxAttempts) {
        this.pending.push(job);
      } else {
        const record: DeadLetterRecord = {
          job,
          reason: err?.message || String(err),
          failedAt: new Date().toISOString(),
        };
        this.dlq.push(record);
        if (job.errorWorkflowId && this.onErrorWorkflowTrigger) {
          await this.onErrorWorkflowTrigger(job.errorWorkflowId, record);
        }
      }
    } finally {
      const cur = this.activeByOrg.get(job.orgId) || 1;
      this.activeByOrg.set(job.orgId, Math.max(0, cur - 1));
    }

    return true;
  }

  public async getQueueDepth(orgId?: string): Promise<number> {
    if (!orgId) return this.pending.length;
    return this.pending.filter((j) => j.orgId === orgId).length;
  }

  public async getDeadLetters(): Promise<DeadLetterRecord[]> {
    return [...this.dlq];
  }
}
