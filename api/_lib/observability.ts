import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogFields {
  [key: string]: unknown;
}

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const REDACTED = '[redacted]';
const SENSITIVE_KEY = /token|authorization|password|secret|apikey|api_key|cookie|cookie|email|question|bookmark|title|prompt/i;

function configuredLevel(): number {
  const raw = (process.env.LOG_LEVEL || 'info').toLowerCase();
  if (raw === 'silent') return 100;
  if (raw in LEVEL_ORDER) return LEVEL_ORDER[raw as LogLevel];
  return LEVEL_ORDER.info;
}

/** Remove secrets and reader content before a field reaches the log stream. */
export function redactFields(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_KEY.test(key)) {
      out[key] = REDACTED;
      continue;
    }
    if (typeof value === 'string') {
      // Redact anything that looks like a bearer token or an API key.
      out[key] = value.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, `Bearer ${REDACTED}`).replace(/\b(?:gsk_|sk-|ghp_)[A-Za-z0-9_-]{8,}/g, REDACTED);
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = redactFields(value as LogFields);
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Write one structured JSON log line. */
export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
  if (LEVEL_ORDER[level] < configuredLevel()) return;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...redactFields(fields),
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export interface RequestContext {
  requestId: string;
  route: string;
  startedAt: number;
}

export function createRequestContext(req: VercelRequest, route: string): RequestContext {
  const incoming = req.headers['x-request-id'];
  const header = Array.isArray(incoming) ? incoming[0] : incoming;
  const requestId = typeof header === 'string' && /^[A-Za-z0-9._-]{8,80}$/.test(header) ? header : randomUUID();
  return { requestId, route, startedAt: Date.now() };
}

export function elapsedMs(context: RequestContext): number {
  return Math.max(0, Date.now() - context.startedAt);
}

/**
 * Send an error report to the optional monitoring webhook. Logs always carry the
 * same event, so Vercel log drains can collect them without a webhook.
 */
export async function reportError(error: unknown, fields: LogFields = {}): Promise<void> {
  const webhook = process.env.ERROR_REPORT_WEBHOOK_URL;
  logEvent('error', 'error_reported', {
    ...fields,
    errorName: error instanceof Error ? error.name : 'Error',
    errorMessage: error instanceof Error ? error.message : String(error),
  });
  if (!webhook) return;
  const payload = {
    service: 'brandora',
    timestamp: new Date().toISOString(),
    errorName: error instanceof Error ? error.name : 'Error',
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack?.slice(0, 2000) : undefined,
    ...redactFields(fields),
  };
  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2000),
    });
  } catch (reportErrorValue) {
    logEvent('warn', 'error_webhook_failed', {
      errorName: reportErrorValue instanceof Error ? reportErrorValue.name : 'Error',
    });
  }
}

type RouteHandler = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;

/**
 * Wrap an API route with a request id and one structured access log line.
 * Unhandled errors become a safe 500 response and are reported.
 */
export function withObservability(route: string, handler: RouteHandler): RouteHandler {
  return async (req: VercelRequest, res: VercelResponse): Promise<void> => {
    const context = createRequestContext(req, route);
    res.setHeader('x-request-id', context.requestId);
    let status = 500;
    try {
      const originalStatus = res.status.bind(res);
      res.status = ((code: number) => {
        status = code;
        return originalStatus(code);
      }) as VercelResponse['status'];
      await handler(req, res);
    } catch (error) {
      status = 500;
      await reportError(error, { requestId: context.requestId, route, method: req.method ?? 'UNKNOWN' });
      if (!res.headersSent) {
        res.status(500).json({ error: 'Something went wrong. Please try again.', requestId: context.requestId });
      }
    } finally {
      logEvent(status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', 'request_complete', {
        requestId: context.requestId,
        route,
        method: req.method ?? 'UNKNOWN',
        status,
        durationMs: elapsedMs(context),
      });
    }
  };
}
