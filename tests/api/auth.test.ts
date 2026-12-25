import { beforeEach, describe, expect, it, vi } from 'vitest';
import deviceHandler from '../../api/device.js';
import { authenticateDevice, hashDeviceToken, issueDeviceIdentity, rotateDeviceIdentity } from '../../api/_lib/auth.js';
import { resetRateLimiters } from '../../api/_lib/rateLimit.js';
import { bearer, invoke } from '../helpers/http.js';
import { DAY_MS, futureIso, hashOf, lookupByHash, pastIso, tokenRecord } from '../helpers/device.js';
import { createRateBackend, type RateBackend } from '../helpers/rateStore.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  registerDevice: vi.fn(),
  findDeviceByTokenHash: vi.fn(),
  rotateDeviceToken: vi.fn(),
  revokeDevice: vi.fn(),
  checkDistributedRateLimit: vi.fn(),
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
const TOKEN_A = 't'.repeat(43);
const HASH_A = hashOf(TOKEN_A);

let backend: RateBackend;

beforeEach(() => {
  resetRateLimiters();
  backend = createRateBackend();
  mocks.dbEnabled = true;
  mocks.registerDevice.mockReset().mockResolvedValue(undefined);
  mocks.rotateDeviceToken.mockReset().mockResolvedValue(true);
  mocks.revokeDevice.mockReset().mockResolvedValue(undefined);
  mocks.findDeviceByTokenHash.mockReset();
  mocks.checkDistributedRateLimit.mockReset().mockImplementation(backend.check);
});

describe('device identity issuing', () => {
  it('creates a random device id and token, stores only the hash and an expiry', async () => {
    const identity = await issueDeviceIdentity();
    expect(identity.deviceId).toMatch(UUID_PATTERN);
    expect(identity.token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(identity.expiresAt).toBeTruthy();
    const expires = Date.parse(identity.expiresAt);
    expect(expires).toBeGreaterThan(Date.now() + 29 * DAY_MS);
    expect(mocks.registerDevice).toHaveBeenCalledWith(
      identity.deviceId,
      hashOf(identity.token),
      identity.expiresAt,
    );
    const storedValues = mocks.registerDevice.mock.calls[0] as string[];
    expect(storedValues).not.toContain(identity.token);
  });

  it('issues a different identity on every call', async () => {
    const first = await issueDeviceIdentity();
    const second = await issueDeviceIdentity();
    expect(first.deviceId).not.toBe(second.deviceId);
    expect(first.token).not.toBe(second.token);
  });

  it('rotates the token for the same device with a grace window', async () => {
    const rotated = await rotateDeviceIdentity(DEVICE_A);
    expect(rotated.deviceId).toBe(DEVICE_A);
    expect(rotated.token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    const [deviceId, hash, expiresAt, graceExpiresAt] = mocks.rotateDeviceToken.mock.calls[0] as string[];
    expect(deviceId).toBe(DEVICE_A);
    expect(hash).toBe(hashOf(rotated.token));
    expect(Date.parse(expiresAt)).toBeGreaterThan(Date.now() + 29 * DAY_MS);
    expect(Date.parse(graceExpiresAt)).toBeGreaterThan(Date.now());
    expect(Date.parse(graceExpiresAt)).toBeLessThan(Date.parse(expiresAt));
  });

  it('fails rotation when the device is missing or revoked', async () => {
    mocks.rotateDeviceToken.mockResolvedValue(false);
    await expect(rotateDeviceIdentity(DEVICE_A)).rejects.toThrow(/revoked/);
  });

  it('hashes tokens with SHA-256', () => {
    expect(hashDeviceToken('abc')).toHaveLength(64);
    expect(hashDeviceToken('abc')).toBe(hashDeviceToken('abc'));
    expect(hashDeviceToken('abc')).not.toBe(hashDeviceToken('abd'));
  });
});

describe('POST /api/device', () => {
  it('returns a new identity with an expiry and no-store headers', async () => {
    const res = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.5' } });
    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    const body = res.body as { deviceId: string; token: string; expiresAt: string };
    expect(body.deviceId).toMatch(UUID_PATTERN);
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(Date.parse(body.expiresAt)).toBeGreaterThan(Date.now());
  });

  it('rejects unsupported methods with an Allow header', async () => {
    const res = await invoke(deviceHandler, { method: 'GET' });
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('POST, PUT, DELETE');
  });

  it('rejects cross-origin registration', async () => {
    const res = await invoke(deviceHandler, {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'brandora.example' },
    });
    expect(res.status).toBe(403);
    expect(mocks.registerDevice).not.toHaveBeenCalled();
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

  it('rate limits device creation per IP in the shared store', async () => {
    for (let i = 0; i < 10; i += 1) {
      const ok = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.7' } });
      expect(ok.status).toBe(201);
    }
    const limited = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.7' } });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    // The decision came from the shared database limiter, not per-instance memory.
    expect(mocks.checkDistributedRateLimit).toHaveBeenCalled();
    const otherIp = await invoke(deviceHandler, { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.8' } });
    expect(otherIp.status).toBe(201);
  });
});

describe('PUT /api/device (rotate)', () => {
  it('returns 401 without a token', async () => {
    const res = await invoke(deviceHandler, { method: 'PUT' });
    expect(res.status).toBe(401);
    expect(mocks.rotateDeviceToken).not.toHaveBeenCalled();
  });

  it('rotates the token for the authenticated device only', async () => {
    mocks.findDeviceByTokenHash.mockImplementation(lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A) }]));
    const res = await invoke(deviceHandler, { method: 'PUT', headers: bearer(TOKEN_A), body: { deviceId: 'forged' } });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const body = res.body as { deviceId: string; token: string; expiresAt: string };
    expect(body.deviceId).toBe(DEVICE_A);
    expect(body.token).not.toBe(TOKEN_A);
    expect(mocks.rotateDeviceToken.mock.calls[0][0]).toBe(DEVICE_A);
  });

  it('rejects rotation with an expired or revoked token', async () => {
    const expiredToken = 'x'.repeat(43);
    const revokedToken = 'y'.repeat(43);
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([
        { hash: hashOf(expiredToken), record: tokenRecord(DEVICE_A, hashOf(expiredToken), { tokenExpiresAt: pastIso() }) },
        { hash: hashOf(revokedToken), record: tokenRecord(DEVICE_A, hashOf(revokedToken), { revokedAt: pastIso(1000) }) },
      ]),
    );
    const expired = await invoke(deviceHandler, { method: 'PUT', headers: bearer(expiredToken) });
    expect(expired.status).toBe(401);
    const revoked = await invoke(deviceHandler, { method: 'PUT', headers: bearer(revokedToken) });
    expect(revoked.status).toBe(401);
    expect(mocks.rotateDeviceToken).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/device (revoke)', () => {
  it('returns 401 without a token', async () => {
    const res = await invoke(deviceHandler, { method: 'DELETE' });
    expect(res.status).toBe(401);
    expect(mocks.revokeDevice).not.toHaveBeenCalled();
  });

  it('revokes the authenticated device, ignoring a body deviceId', async () => {
    mocks.findDeviceByTokenHash.mockImplementation(lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A) }]));
    const res = await invoke(deviceHandler, {
      method: 'DELETE',
      headers: bearer(TOKEN_A),
      body: { deviceId: '22222222-2222-4222-8222-222222222222' },
    });
    expect(res.status).toBe(200);
    expect(mocks.revokeDevice).toHaveBeenCalledTimes(1);
    expect(mocks.revokeDevice).toHaveBeenCalledWith(DEVICE_A);
    expect(res.body).toEqual({ ok: true, revoked: true });
  });

  it('returns 500 when revocation fails in the database', async () => {
    mocks.findDeviceByTokenHash.mockImplementation(lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A) }]));
    mocks.revokeDevice.mockRejectedValue(new Error('db down'));
    const res = await invoke(deviceHandler, { method: 'DELETE', headers: bearer(TOKEN_A) });
    expect(res.status).toBe(500);
  });
});

describe('authenticateDevice', () => {
  const reqWith = (token?: string) => ({ headers: token ? bearer(token) : {} }) as never;

  it('reports a missing header', async () => {
    expect(await authenticateDevice(reqWith())).toEqual({ ok: false, reason: 'missing' });
  });

  it('reports a malformed token as invalid without a lookup', async () => {
    const result = await authenticateDevice({ headers: { authorization: 'Bearer short' } } as never);
    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(mocks.findDeviceByTokenHash).not.toHaveBeenCalled();
  });

  it('rejects an unknown or forged token', async () => {
    mocks.findDeviceByTokenHash.mockResolvedValue(null);
    expect(await authenticateDevice(reqWith('q'.repeat(43)))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('resolves the device id from a current token', async () => {
    const expiresAt = futureIso();
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A, { tokenExpiresAt: expiresAt }) }]),
    );
    const result = await authenticateDevice(reqWith(TOKEN_A));
    expect(result).toEqual({ ok: true, deviceId: DEVICE_A, via: 'current', expiresAt });
    expect(mocks.findDeviceByTokenHash).toHaveBeenCalledWith(HASH_A);
  });

  it('accepts the previous token during the rotation grace window', async () => {
    const oldToken = 'o'.repeat(43);
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([
        {
          hash: hashOf(oldToken),
          record: tokenRecord(DEVICE_A, HASH_A, {
            previousHash: hashOf(oldToken),
            previousExpiresAt: futureIso(5 * 60_000),
          }),
        },
      ]),
    );
    const result = await authenticateDevice(reqWith(oldToken));
    expect(result).toMatchObject({ ok: true, deviceId: DEVICE_A, via: 'previous' });
  });

  it('rejects the previous token after the grace window', async () => {
    const oldToken = 'o'.repeat(43);
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([
        {
          hash: hashOf(oldToken),
          record: tokenRecord(DEVICE_A, HASH_A, {
            previousHash: hashOf(oldToken),
            previousExpiresAt: pastIso(60_000),
          }),
        },
      ]),
    );
    expect(await authenticateDevice(reqWith(oldToken))).toEqual({ ok: false, reason: 'expired' });
  });

  it('rejects an expired current token', async () => {
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A, { tokenExpiresAt: pastIso(1000) }) }]),
    );
    expect(await authenticateDevice(reqWith(TOKEN_A))).toEqual({ ok: false, reason: 'expired' });
  });

  it('rejects a revoked device even if the token is not expired', async () => {
    mocks.findDeviceByTokenHash.mockImplementation(
      lookupByHash([{ hash: HASH_A, record: tokenRecord(DEVICE_A, HASH_A, { revokedAt: pastIso(1000) }) }]),
    );
    expect(await authenticateDevice(reqWith(TOKEN_A))).toEqual({ ok: false, reason: 'revoked' });
  });

  it('reports unavailable when the lookup fails or the database is off', async () => {
    mocks.findDeviceByTokenHash.mockRejectedValue(new Error('db down'));
    expect(await authenticateDevice(reqWith('t'.repeat(43)))).toEqual({ ok: false, reason: 'unavailable' });
    mocks.dbEnabled = false;
    expect(await authenticateDevice(reqWith('t'.repeat(43)))).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('treats a wrong auth scheme as missing', async () => {
    const result = await authenticateDevice({ headers: { authorization: 'Basic abcdef' } } as never);
    expect(result).toEqual({ ok: false, reason: 'missing' });
  });
});
