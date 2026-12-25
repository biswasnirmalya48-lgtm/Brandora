import { createHash } from 'node:crypto';
import type { VercelResponse } from '@vercel/node';
import { checkDistributedRateLimit, dbEnabled } from './db.js';
import { logEvent } from './observability.js';

export interface RateRule {
  /** Bucket prefix. Also separates the limits for each group of endpoints. */
  name: string;
  /** Maximum number of requests in one window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export interface RateDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * All server-enforced limits. The bucket key is chosen by the server (hashed
 * client IP or authenticated device id), never by a browser-supplied id.
 */
export const RATE_RULES = {
  researchIp: { name: 'research-ip', limit: 20, windowSeconds: 60 },
  researchDevice: { name: 'research-device', limit: 20, windowSeconds: 60 },
  bookmarksIp: { name: 'bookmarks-ip', limit: 60, windowSeconds: 60 },
  bookmarksDevice: { name: 'bookmarks-device', limit: 30, windowSeconds: 60 },
  deviceIp: { name: 'device-ip', limit: 10, windowSeconds: 3600 },
  deviceRotate: { name: 'device-rotate', limit: 20, windowSeconds: 3600 },
  deviceRevoke: { name: 'device-revoke', limit: 10, windowSeconds: 3600 },
} as const satisfies Record<string, RateRule>;

/**
 * Fixed-window limiter held in server memory. It is only a fallback for local
 * runs without Supabase and for a temporary database outage. The shared
 * Postgres limiter is the normal path on Vercel.
 */
export class MemoryRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly rule: RateRule) {}

  check(key: string, now: number = Date.now()): RateDecision {
    const windowMs = this.rule.windowSeconds * 1000;
    const cutoff = now - windowMs;
    const recent = (this.hits.get(key) ?? []).filter((time) => time > cutoff);
    if (recent.length >= this.rule.limit) {
      const oldest = recent[0] ?? now;
      this.hits.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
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

  private prune(cutoff: number): void {
    for (const [key, list] of this.hits) {
      const kept = list.filter((time) => time > cutoff);
      if (kept.length > 0) this.hits.set(key, kept);
      else this.hits.delete(key);
    }
  }
}

const fallbackLimiters = new Map<string, MemoryRateLimiter>();

function fallbackLimiter(rule: RateRule): MemoryRateLimiter {
  let limiter = fallbackLimiters.get(rule.name);
  if (!limiter) {
    limiter = new MemoryRateLimiter(rule);
    fallbackLimiters.set(rule.name, limiter);
  }
  return limiter;
}

export function resetMemoryRateLimits(): void {
  for (const limiter of fallbackLimiters.values()) limiter.reset();
  fallbackLimiters.clear();
}

/** Backwards-compatible name used by older tests. */
export const resetRateLimiters = resetMemoryRateLimits;

/**
 * Hash the subject (IP address or device id) so plain IP addresses are not
 * stored in the rate limit table. The bucket name keeps limits separate.
 */
export function rateLimitBucket(rule: RateRule, subject: string): string {
  const digest = createHash('sha256').update(subject).digest('hex').slice(0, 32);
  return `${rule.name}:${digest}`;
}

/**
 * Enforce one rate rule. With Supabase configured, the check runs in Postgres
 * and is shared by every serverless instance. If the database call fails, the
 * in-memory limiter for the same rule takes over and the event is logged, so
 * one database outage does not remove the limit completely.
 */
export async function enforceRateLimit(rule: RateRule, subject: string): Promise<RateDecision> {
  const bucket = rateLimitBucket(rule, subject);
  if (dbEnabled) {
    try {
      return await checkDistributedRateLimit(bucket, rule.limit, rule.windowSeconds);
    } catch (error) {
      logEvent('warn', 'rate_limit_fallback', {
        rule: rule.name,
        errorName: error instanceof Error ? error.name : 'Error',
      });
    }
  }
  return fallbackLimiter(rule).check(bucket);
}

/** Send a 429 response with a Retry-After header. */
export function sendRateLimited(res: VercelResponse, decision: RateDecision, message: string): void {
  res.setHeader('Retry-After', String(decision.retryAfterSeconds));
  res.setHeader('Cache-Control', 'no-store');
  res.status(429).json({ error: message });
}
