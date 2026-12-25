import { describe, expect, it, vi } from 'vitest';
import {
  TimeoutError,
  isTransientError,
  isTransientHttpStatus,
  retry,
  sleep,
  withTimeout,
} from '../../api/_lib/resilience.js';

describe('withTimeout', () => {
  it('resolves a fast promise', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 100, 'test')).resolves.toBe('ok');
  });

  it('rejects a slow promise with TimeoutError', async () => {
    const slow = new Promise((resolve) => setTimeout(() => resolve('late'), 100));
    await expect(withTimeout(slow, 10, 'db:slow')).rejects.toBeInstanceOf(TimeoutError);
    await expect(withTimeout(slow, 10, 'db:slow')).rejects.toThrow(/timed out/);
  });
});

describe('retry', () => {
  it('retries until the operation succeeds', async () => {
    let calls = 0;
    const result = await retry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('temporary');
        return 'done';
      },
      { attempts: 3, delayMs: 1 },
    );
    expect(result).toBe('done');
    expect(calls).toBe(3);
  });

  it('rethrows after the last attempt and calls onRetry', async () => {
    const onRetry = vi.fn();
    await expect(
      retry(async () => { throw new Error('always fails'); }, { attempts: 2, delayMs: 1, onRetry }),
    ).rejects.toThrow('always fails');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('stops early when shouldRetry returns false', async () => {
    let calls = 0;
    await expect(
      retry(
        async () => {
          calls += 1;
          throw new Error('fatal');
        },
        { attempts: 5, delayMs: 1, shouldRetry: () => false },
      ),
    ).rejects.toThrow('fatal');
    expect(calls).toBe(1);
  });

  it('sleep resolves for zero and positive delays', async () => {
    await expect(sleep(0)).resolves.toBeUndefined();
    await expect(sleep(1)).resolves.toBeUndefined();
  });
});

describe('transient error classification', () => {
  it('classifies HTTP status codes', () => {
    for (const status of [408, 429, 500, 502, 503, 504]) expect(isTransientHttpStatus(status)).toBe(true);
    for (const status of [200, 400, 401, 404, 422]) expect(isTransientHttpStatus(status)).toBe(false);
  });

  it('classifies network errors and timeouts', () => {
    expect(isTransientError(new TimeoutError('x', 5))).toBe(true);
    expect(isTransientError(new TypeError('fetch failed'))).toBe(true);
    expect(isTransientError(new Error('request aborted'))).toBe(true);
    expect(isTransientError(new Error('bad input'))).toBe(false);
    expect(isTransientError(null)).toBe(false);
    expect(isTransientError('string')).toBe(false);
  });
});
