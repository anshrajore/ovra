interface Bucket {
  count: number;
  resetAt: number;
}

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, Bucket>();

  public check(key: string, limit: number, windowMs: number): {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  } {
    const now = Date.now();
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
    }

    if (bucket.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      };
    }

    bucket.count += 1;
    return { allowed: true, remaining: limit - bucket.count, retryAfterSec: 0 };
  }
}

export const globalRateLimiter = new SlidingWindowRateLimiter();
