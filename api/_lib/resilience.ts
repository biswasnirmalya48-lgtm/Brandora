/** Small timeout and retry helpers used by database and AI calls. */

export class TimeoutError extends Error {
  constructor(label: string, timeoutMs: number) {
    super(`${label} timed out after ${timeoutMs} ms`);
    this.name = 'TimeoutError';
  }
}

function readPositiveInt(name: string, fallback: number, max: number): number {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  return Math.min(Math.trunc(raw), max);
}

export const DB_TIMEOUT_MS = readPositiveInt('DB_TIMEOUT_MS', 5000, 30_000);
export const DB_RETRY_DELAY_MS = readPositiveInt('DB_RETRY_DELAY_MS', 150, 5000);
export const AI_TIMEOUT_MS = readPositiveInt('AI_TIMEOUT_MS', 20_000, 28_000);
export const AI_RETRY_DELAY_MS = readPositiveInt('AI_RETRY_DELAY_MS', 300, 5000);
export const AI_MAX_ATTEMPTS = readPositiveInt('AI_MAX_ATTEMPTS', 2, 3);

/** Reject a promise when it takes too long. The timer never keeps Node alive. */
export async function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(label, timeoutMs)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0) resolve();
    else {
      const timer = setTimeout(resolve, ms);
      if (typeof timer === 'object' && typeof timer.unref === 'function') timer.unref();
    }
  });
}

export interface RetryOptions {
  attempts: number;
  delayMs: number;
  /** Return false to stop retrying a specific error. */
  shouldRetry?: (error: unknown) => boolean;
  onRetry?: (error: unknown, attempt: number) => void;
}

/** Retry an operation. Use only for idempotent work (reads, timeouts on new rows). */
export async function retry<T>(operation: () => Promise<T>, options: RetryOptions): Promise<T> {
  const attempts = Math.max(1, Math.trunc(options.attempts));
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= attempts) break;
      if (options.shouldRetry && !options.shouldRetry(error)) break;
      options.onRetry?.(error, attempt);
      await sleep(options.delayMs * attempt);
    }
  }
  throw lastError;
}

/** HTTP status codes worth retrying for the AI provider. */
export function isTransientHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

/** True for network errors and timeouts, where a retry can help. */
export function isTransientError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof TimeoutError) return true;
  if (!(error instanceof Error)) return false;
  return /timeout|timed out|network|fetch failed|econnreset|etimedout|eai_again|socket|aborted/i.test(
    `${error.name} ${error.message}`,
  );
}
