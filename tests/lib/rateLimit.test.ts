import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRateBackend } from '../helpers/rateStore.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  checkDistributedRateLimit: vi.fn(),
}));

vi.mock('../../api/_lib/db.js', () => mocks);

import {
  MemoryRateLimiter,
  RATE_RULES,
  enforceRateLimit,
  rateLimitBucket,
  resetMemoryRateLimits,
  sendRateLimited,
} from '../../api/_lib/rateLimit.js';

beforeEach(() => {
  resetMemoryRateLimits();
  mocks.dbEnabled = true;
  mocks.checkDistributedRateLimit.mockReset();
});

describe('rate limit buckets', () => {
  it('keeps separate rules in separate buckets', () => {
    const research = rateLimitBucket(RATE_RULES.researchIp, 'ip:203.0.113.9');
    const bookmarks = rateLimitBucket(RATE_RULES.bookmarksIp, 'ip:203.0.113.9');
    expect(research).not.toBe(bookmarks);
    expect(research.startsWith('research-ip:')).toBe(true);
    expect(bookmarks.startsWith('bookmarks-ip:')).toBe(true);
  });

  it('does not store the raw IP or device id in the bucket key', () => {
    const bucket = rateLimitBucket(RATE_RULES.researchIp, 'ip:203.0.113.9');
    expect(bucket).not.toContain('203.0.113.9');
    expect(rateLimitBucket(RATE_RULES.researchIp, 'ip:203.0.113.9')).toBe(bucket);
    expect(rateLimitBucket(RATE_RULES.researchIp, 'ip:203.0.113.10')).not.toBe(bucket);
  });

  it('defines separate limits for research, bookmarks and device registration', () => {
    expect(RATE_RULES.researchIp.limit).toBeGreaterThan(0);
    expect(RATE_RULES.bookmarksIp.limit).toBeGreaterThan(0);
    expect(RATE_RULES.deviceIp.limit).toBeGreaterThan(0);
    expect(new Set([RATE_RULES.researchIp.name, RATE_RULES.bookmarksIp.name, RATE_RULES.deviceIp.name]).size).toBe(3);
    expect(RATE_RULES.deviceRotate.windowSeconds).toBeGreaterThan(RATE_RULES.researchIp.windowSeconds);
  });
});

describe('enforceRateLimit', () => {
  it('uses the shared distributed limiter when the database is available', async () => {
    mocks.checkDistributedRateLimit.mockResolvedValue({ allowed: true, remaining: 7, retryAfterSeconds: 0 });
    const decision = await enforceRateLimit(RATE_RULES.researchIp, 'ip:203.0.113.1');
    expect(decision).toEqual({ allowed: true, remaining: 7, retryAfterSeconds: 0 });
    expect(mocks.checkDistributedRateLimit).toHaveBeenCalledWith(
      rateLimitBucket(RATE_RULES.researchIp, 'ip:203.0.113.1'),
      RATE_RULES.researchIp.limit,
      RATE_RULES.researchIp.windowSeconds,
    );
  });

  it('returns a 429 decision from the shared limiter', async () => {
    mocks.checkDistributedRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 42 });
    const decision = await enforceRateLimit(RATE_RULES.deviceIp, 'ip:203.0.113.1');
    expect(decision).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 42 });
  });

  it('falls back to memory when the shared limiter fails, and still enforces the rule', async () => {
    mocks.checkDistributedRateLimit.mockRejectedValue(new Error('db down'));
    for (let i = 0; i < RATE_RULES.researchIp.limit; i += 1) {
      const decision = await enforceRateLimit(RATE_RULES.researchIp, 'ip:203.0.113.5');
      expect(decision.allowed).toBe(true);
    }
    const limited = await enforceRateLimit(RATE_RULES.researchIp, 'ip:203.0.113.5');
    expect(limited.allowed).toBe(false);
    expect(limited.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('keeps fallback buckets separate per rule and per subject', async () => {
    mocks.dbEnabled = false;
    for (let i = 0; i < RATE_RULES.deviceRevoke.limit; i += 1) {
      expect((await enforceRateLimit(RATE_RULES.deviceRevoke, 'device:a')).allowed).toBe(true);
    }
    expect((await enforceRateLimit(RATE_RULES.deviceRevoke, 'device:a')).allowed).toBe(false);
    expect((await enforceRateLimit(RATE_RULES.deviceRevoke, 'device:b')).allowed).toBe(true);
    expect((await enforceRateLimit(RATE_RULES.deviceRotate, 'device:a')).allowed).toBe(true);
  });
});

describe('distributed concurrency', () => {
  it('allows exactly the limit under 50 concurrent checks', async () => {
    const backend = createRateBackend();
    mocks.checkDistributedRateLimit.mockImplementation(backend.check);
    const decisions = await Promise.all(
      Array.from({ length: 50 }, () => enforceRateLimit(RATE_RULES.researchIp, 'ip:198.51.100.77')),
    );
    const allowed = decisions.filter((decision) => decision.allowed).length;
    const denied = decisions.filter((decision) => !decision.allowed).length;
    expect(allowed).toBe(RATE_RULES.researchIp.limit);
    expect(denied).toBe(50 - RATE_RULES.researchIp.limit);
    expect(denied + allowed).toBe(50);
  });

  it('does not let a changed subject bypass the same limit', async () => {
    const backend = createRateBackend(() => 1_000_000);
    mocks.checkDistributedRateLimit.mockImplementation(backend.check);
    for (let i = 0; i < RATE_RULES.researchIp.limit; i += 1) {
      await enforceRateLimit(RATE_RULES.researchIp, 'ip:198.51.100.10');
    }
    const sameIp = await enforceRateLimit(RATE_RULES.researchIp, 'ip:198.51.100.10');
    expect(sameIp.allowed).toBe(false);
    // After the window, the same subject is allowed again.
    const later = createRateBackend(() => 1_000_000 + 61_000);
    mocks.checkDistributedRateLimit.mockImplementation(later.check);
    expect((await enforceRateLimit(RATE_RULES.researchIp, 'ip:198.51.100.10')).allowed).toBe(true);
  });
});

describe('MemoryRateLimiter (fallback)', () => {
  it('resets after the window', () => {
    const limiter = new MemoryRateLimiter({ name: 'x', limit: 2, windowSeconds: 10 });
    expect(limiter.check('a', 1000).allowed).toBe(true);
    expect(limiter.check('a', 2000).allowed).toBe(true);
    expect(limiter.check('a', 3000)).toMatchObject({ allowed: false, remaining: 0 });
    expect(limiter.check('a', 12_000).allowed).toBe(true);
  });

  it('sends Retry-After and no-store headers', () => {
    const headers: Record<string, string> = {};
    let status = 0;
    let body: unknown;
    const res = {
      setHeader(name: string, value: string) { headers[name.toLowerCase()] = value; return res; },
      status(code: number) { status = code; return res; },
      json(data: unknown) { body = data; return res; },
    };
    sendRateLimited(res as never, { allowed: false, remaining: 0, retryAfterSeconds: 12 }, 'Too many.');
    expect(status).toBe(429);
    expect(headers['retry-after']).toBe('12');
    expect(headers['cache-control']).toBe('no-store');
    expect(body).toEqual({ error: 'Too many.' });
  });
});
