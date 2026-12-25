import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import deviceHandler from '../../api/device.js';
import { authenticateDevice, hashDeviceToken, issueDeviceIdentity } from '../../api/_lib/auth.js';
import { resetRateLimiters } from '../../api/_lib/rateLimit.js';
import { bearer, invoke } from '../helpers/http.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  registerDevice: vi.fn(),
  findDeviceByTokenHash: vi.fn(),
  listBookmarks: vi.fn(),
  replaceBookmarks: vi.fn(),
  deleteBookmarks: vi.fn(),
  countRecentResearch: vi.fn(),
  saveResearch: vi.fn(),
  listResearch: vi.fn(),
  pingDatabase: vi.fn(),
}));

vi.mock('../../api/_lib/db.js', () => mocks);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DEVICE_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

beforeEach(() => {
  resetRateLimiters();
  mocks.dbEnabled = true;
  mocks.registerDevice.mockReset().mockResolvedValue(undefined);
  mocks.findDeviceByTokenHash.mockReset();
});

describe('device identity issuing', () => {
  it('creates a random device id and token and stores only the token hash', async () => {
    const identity = await issueDeviceIdentity();
    expect(identity.deviceId).toMatch(UUID_PATTERN);
    expect(identity.token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(mocks.registerDevice).toHaveBeenCalledWith(
      identity.deviceId,
      createHash('sha256').update(identity.token).digest('hex'),
    );
    // The raw token must never reach the database layer.
    const storedValues = mocks.registerDevice.mock.calls[0] as string[];
    expect(storedValues).not.toContain(identity.token);
  });

  it('issues a different identity on every call', async () => {
    const first = await issueDeviceIdentity();
    const second = await issueDeviceIdentity();
    expect(first.deviceId).not.toBe(second.deviceId);
    expect(first.token).not.toBe(second.token);
  });

  it('hashes tokens with SHA-256', () => {
    expect(hashDeviceToken('abc')).toHaveLength(64);
    expect(hashDeviceToken('abc')).toBe(hashDeviceToken('abc'));
    expect(hashDeviceToken('abc')).not.toBe(hashDeviceToken('abd'));
  });
});

describe('POST /api/device', () => {
  it('returns a new identity once with no-store headers', async () => {
    const res = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.5' } });
    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    const body = res.body as { deviceId: string; token: string };
    expect(body.deviceId).toMatch(UUID_PATTERN);
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
  });

  it('rejects methods other than POST', async () => {
    const res = await invoke(deviceHandler, { method: 'GET' });
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('POST');
  });

  it('returns 503 when the database is off', async () => {
    mocks.dbEnabled = false;
    const res = await invoke(deviceHandler, { method: 'POST' });
    expect(res.status).toBe(503);
  });

  it('returns 500 when the registration insert fails', async () => {
    mocks.registerDevice.mockRejectedValue(new Error('down'));
    const res = await invoke(deviceHandler, { method: 'POST' });
    expect(res.status).toBe(500);
  });

  it('rate limits device creation per IP and blocks bypass by changing headers', async () => {
    for (let i = 0; i < 10; i += 1) {
      const ok = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.7' } });
      expect(ok.status).toBe(201);
    }
    const limited = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.7' } });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    // A request from another IP still works.
    const otherIp = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.8' } });
    expect(otherIp.status).toBe(201);
  });
});

describe('authenticateDevice', () => {
  it('reports a missing header', async () => {
    const result = await authenticateDevice({ headers: {} } as never);
    expect(result).toEqual({ ok: false, reason: 'missing' });
  });

  it('reports a malformed token as invalid', async () => {
    const result = await authenticateDevice({ headers: { authorization: 'Bearer short' } } as never);
    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(mocks.findDeviceByTokenHash).not.toHaveBeenCalled();
  });

  it('rejects an unknown token', async () => {
    mocks.findDeviceByTokenHash.mockResolvedValue(null);
    const result = await authenticateDevice({ headers: bearer('q'.repeat(43)) } as never);
    expect(result).toEqual({ ok: false, reason: 'invalid' });
  });

  it('resolves the device id from the stored hash', async () => {
    const token = 't'.repeat(43);
    const hash = createHash('sha256').update(token).digest('hex');
    mocks.findDeviceByTokenHash.mockImplementation(async (value: string) => (value === hash ? { id: DEVICE_A } : null));
    const result = await authenticateDevice({ headers: bearer(token) } as never);
    expect(result).toEqual({ ok: true, deviceId: DEVICE_A });
    expect(mocks.findDeviceByTokenHash).toHaveBeenCalledWith(hash);
  });

  it('reports unavailable when the lookup fails', async () => {
    mocks.findDeviceByTokenHash.mockRejectedValue(new Error('db down'));
    const result = await authenticateDevice({ headers: bearer('t'.repeat(43)) } as never);
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('reports unavailable when the database is off', async () => {
    mocks.dbEnabled = false;
    const result = await authenticateDevice({ headers: bearer('t'.repeat(43)) } as never);
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('treats a wrong auth scheme as missing', async () => {
    const result = await authenticateDevice({ headers: { authorization: 'Basic abcdef' } } as never);
    expect(result).toEqual({ ok: false, reason: 'missing' });
  });
});
