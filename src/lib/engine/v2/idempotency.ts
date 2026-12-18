export interface IdempotencyRecord {
  key: string;
  executionId: string;
  createdAt: number;
  expiresAt: number;
}

export class IdempotencyStore {
  private records = new Map<string, IdempotencyRecord>();
  private ttlMs: number;

  constructor(ttlMs = 15 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  public checkAndClaim(key: string, executionId: string): { duplicate: boolean; existingExecutionId?: string } {
    const now = Date.now();
    const existing = this.records.get(key);
    if (existing && existing.expiresAt > now) {
      return { duplicate: true, existingExecutionId: existing.executionId };
    }
    this.records.set(key, {
      key,
      executionId,
      createdAt: now,
      expiresAt: now + this.ttlMs,
    });
    return { duplicate: false };
  }

  public clearExpired(): void {
    const now = Date.now();
    for (const [k, v] of this.records.entries()) {
      if (v.expiresAt <= now) this.records.delete(k);
    }
  }
}

export const globalIdempotencyStore = new IdempotencyStore();
