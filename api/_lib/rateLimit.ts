import type { VercelResponse } from '@vercel/node';

export interface RateRule {
  /** Maximum number of requests in one window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface RateDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Small sliding-window limiter held in server memory. The key is chosen by the
 * server (client IP or authenticated device id), never by a browser-supplied id.
 */
export class MemoryRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly rule: RateRule) {}

  check(key: string, now: number = Date.now()): RateDecision {
    const cutoff = now - this.rule.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((time) => time > cutoff);
    if (recent.length >= this.rule.limit) {
      const oldest = recent[0] ?? now;
      this.hits.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.rule.windowMs - now) / 1000)),
      };
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.prune(cutoff);
    return { allowed: true, remaining: this.rule.limit - recent.length, retryAfterSeconds: 0 };
  }

  reset(): void {
    this.hits.clear();
  }

  get size(): number {
    return this.hits.size;
  }

  private prune(cutoff: number): void {
    for (const [key, list] of this.hits) {
      const kept = list.filter((time) => time > cutoff);
      if (kept.length > 0) this.hits.set(key, kept);
      else this.hits.delete(key);
    }
  }
}

/** Limits per client IP. Changing a browser id or token does not reset these buckets. */
export const researchLimiter = new MemoryRateLimiter({ limit: 20, windowMs: 60_000 });
export const bookmarksIpLimiter = new MemoryRateLimiter({ limit: 60, windowMs: 60_000 });
export const deviceLimiter = new MemoryRateLimiter({ limit: 10, windowMs: 60 * 60_000 });

/** Limits per authenticated device, on top of the IP limit. */
export const bookmarksDeviceLimiter = new MemoryRateLimiter({ limit: 30, windowMs: 60_000 });
export const researchDeviceLimiter = new MemoryRateLimiter({ limit: 20, windowMs: 60_000 });

export function resetRateLimiters(): void {
  researchLimiter.reset();
  bookmarksIpLimiter.reset();
  deviceLimiter.reset();
  bookmarksDeviceLimiter.reset();
  researchDeviceLimiter.reset();
}

/** Send a 429 response with a Retry-After header. */
export function sendRateLimited(res: VercelResponse, decision: RateDecision, message: string): void {
  res.setHeader('Retry-After', String(decision.retryAfterSeconds));
  res.setHeader('Cache-Control', 'no-store');
  res.status(429).json({ error: message });
}
