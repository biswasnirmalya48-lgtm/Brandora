import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  logEvent,
  redactFields,
  reportError,
  withObservability,
} from '../../api/_lib/observability.js';
import { invoke } from '../helpers/http.js';

beforeEach(() => {
  vi.stubEnv('LOG_LEVEL', 'info');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('structured logging', () => {
  it('redacts sensitive keys and bearer tokens', () => {
    const safe = redactFields({
      token: 'secret-token',
      authorization: 'Bearer abc123',
      nested: { apiKey: 'k', message: 'Bearer xyz789 leaked' },
      note: 'key gsk_abcdefgh12345678 found',
      deviceId: 'device-1',
    });
    expect(safe.token).toBe('[redacted]');
    expect(safe.authorization).toBe('[redacted]');
    expect((safe.nested as Record<string, string>).apiKey).toBe('[redacted]');
    expect((safe.nested as Record<string, string>).message).toContain('[redacted]');
    expect(String(safe.note)).not.toContain('gsk_');
    expect(safe.deviceId).toBe('device-1');
  });

  it('writes one JSON line with level, event and fields', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    logEvent('info', 'unit_event', { deviceId: 'abc', token: 'do-not-log' });
    expect(log).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String((log.mock.calls[0] as string[])[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ level: 'info', event: 'unit_event', deviceId: 'abc', token: '[redacted]' });
    expect(typeof line.ts).toBe('string');
  });

  it('filters by log level and supports silent', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('LOG_LEVEL', 'warn');
    logEvent('info', 'hidden');
    logEvent('warn', 'shown');
    expect(log).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    vi.stubEnv('LOG_LEVEL', 'silent');
    logEvent('error', 'hidden-error');
    expect(error).not.toHaveBeenCalled();
  });
});

describe('error reporting', () => {
  it('logs the error and posts to the monitoring webhook when configured', async () => {
    vi.stubEnv('ERROR_REPORT_WEBHOOK_URL', 'https://monitor.example/events');
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await reportError(new Error('boom'), { requestId: 'req-1', route: 'research', token: 'secret' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://monitor.example/events');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({ service: 'brandora', errorName: 'Error', message: 'boom', requestId: 'req-1' });
    expect(body.token).toBe('[redacted]');
  });

  it('does not call fetch without a webhook and survives a failing webhook', async () => {
    vi.stubEnv('ERROR_REPORT_WEBHOOK_URL', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await reportError(new Error('no webhook'));
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubEnv('ERROR_REPORT_WEBHOOK_URL', 'https://monitor.example/events');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('webhook down'); }));
    await expect(reportError(new Error('still safe'))).resolves.toBeUndefined();
  });
});

describe('withObservability wrapper', () => {
  it('adds a request id, logs the request and keeps the handler response', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const wrapped = withObservability('test-route', async (_req, res) => {
      res.status(201).json({ ok: true });
    });
    const res = await invoke(wrapped, { method: 'POST', headers: { 'x-request-id': 'req-abc-123' } });
    expect(res.status).toBe(201);
    expect(res.headers['x-request-id']).toBe('req-abc-123');
    expect(log).toHaveBeenCalled();
    const line = JSON.parse(String((log.mock.calls[0] as string[])[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ event: 'request_complete', route: 'test-route', status: 201, requestId: 'req-abc-123' });
  });

  it('turns an unhandled error into a safe 500 with a request id and reports it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('ERROR_REPORT_WEBHOOK_URL', '');
    const wrapped = withObservability('test-route', async () => {
      throw new Error('unexpected failure with secret gsk_abcdefgh12345678');
    });
    const res = await invoke(wrapped, { method: 'GET' });
    expect(res.status).toBe(500);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body).toMatchObject({ error: 'Something went wrong. Please try again.' });
    const allLogs = error.mock.calls.map((call) => String(call[0])).join('\n');
    expect(allLogs).toContain('error_reported');
    expect(allLogs).not.toContain('gsk_abcdefgh12345678');
  });
});
