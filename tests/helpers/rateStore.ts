import type { RateLimitRpcResult } from '../../api/_lib/db.js';

export interface RateBackend {
  /** Simulates the atomic Postgres check_rate_limit function. */
  check(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitRpcResult>;
  reset(): void;
  calls: Array<{ bucket: string; limit: number; windowSeconds: number }>;
}

/**
 * Shared counter store used by handler tests. The increment happens before the
 * first await, so Promise.all requests are counted atomically, like the SQL upsert.
 */
export function createRateBackend(now: () => number = () => Date.now()): RateBackend {
  const rows = new Map<string, { windowStart: number; count: number }>();
  const calls: RateBackend['calls'] = [];
  return {
    calls,
    async check(bucket, limit, windowSeconds) {
      calls.push({ bucket, limit, windowSeconds });
      const current = now();
      const windowMs = windowSeconds * 1000;
      let row = rows.get(bucket);
      if (!row || current - row.windowStart >= windowMs) {
        row = { windowStart: current, count: 0 };
        rows.set(bucket, row);
      }
      row.count += 1;
      if (row.count <= limit) {
        return { allowed: true, remaining: limit - row.count, retryAfterSeconds: 0 };
      }
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((row.windowStart + windowMs - current) / 1000)),
      };
    },
    reset() {
      rows.clear();
      calls.length = 0;
    },
  };
}
