import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/bookmarks.js';
import { resetRateLimiters } from '../../api/_lib/rateLimit.js';
import { bearer, invoke } from '../helpers/http.js';
import { futureIso, hashOf, lookupByHash, pastIso, tokenRecord } from '../helpers/device.js';
import { createRateBackend, type RateBackend } from '../helpers/rateStore.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  listBookmarks: vi.fn(),
  replaceBookmarks: vi.fn(),
  deleteBookmarks: vi.fn(),
  findDeviceByTokenHash: vi.fn(),
  registerDevice: vi.fn(),
  rotateDeviceToken: vi.fn(),
  revokeDevice: vi.fn(),
  checkDistributedRateLimit: vi.fn(),
  countRecentResearch: vi.fn(),
  saveResearch: vi.fn(),
  listResearch: vi.fn(),
  pingDatabase: vi.fn(),
}));

vi.mock('../../api/_lib/db.js', () => mocks);

const ALICE_TOKEN = 'a'.repeat(43);
const BOB_TOKEN = 'b'.repeat(43);
const EXPIRED_TOKEN = 'e'.repeat(43);
const REVOKED_TOKEN = 'r'.repeat(43);
const ALICE_ID = '11111111-1111-4111-8111-111111111111';
const BOB_ID = '22222222-2222-4222-8222-222222222222';
const ALICE_HASH = hashOf(ALICE_TOKEN);
const BOB_HASH = hashOf(BOB_TOKEN);

let backend: RateBackend;

function setupAuth(): void {
  mocks.findDeviceByTokenHash.mockImplementation(
    lookupByHash([
      { hash: ALICE_HASH, record: tokenRecord(ALICE_ID, ALICE_HASH) },
      { hash: BOB_HASH, record: tokenRecord(BOB_ID, BOB_HASH) },
      { hash: hashOf(EXPIRED_TOKEN), record: tokenRecord(ALICE_ID, hashOf(EXPIRED_TOKEN), { tokenExpiresAt: pastIso() }) },
      { hash: hashOf(REVOKED_TOKEN), record: tokenRecord(ALICE_ID, hashOf(REVOKED_TOKEN), { revokedAt: futureIso(-1000) }) },
    ]),
  );
}

beforeEach(() => {
  resetRateLimiters();
  backend = createRateBackend();
  mocks.dbEnabled = true;
  mocks.listBookmarks.mockReset();
  mocks.replaceBookmarks.mockReset();
  mocks.deleteBookmarks.mockReset();
  mocks.findDeviceByTokenHash.mockReset();
  mocks.checkDistributedRateLimit.mockReset().mockImplementation(backend.check);
  setupAuth();
});

describe('GET /api/bookmarks', () => {
  it('returns 401 without a device token', async () => {
    const res = await invoke(handler, { method: 'GET' });
    expect(res.status).toBe(401);
    expect(mocks.listBookmarks).not.toHaveBeenCalled();
  });

  it('returns 401 for a forged or unknown token', async () => {
    const res = await invoke(handler, {
      method: 'GET',
      headers: bearer('z'.repeat(43)),
      query: { deviceId: ALICE_ID },
    });
    expect(res.status).toBe(401);
    expect(mocks.listBookmarks).not.toHaveBeenCalled();
  });

  it('rejects expired tokens with a clear message', async () => {
    const res = await invoke(handler, { method: 'GET', headers: bearer(EXPIRED_TOKEN) });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: expect.stringContaining('expired') });
    expect(mocks.listBookmarks).not.toHaveBeenCalled();
  });

  it('rejects revoked tokens', async () => {
    const res = await invoke(handler, { method: 'GET', headers: bearer(REVOKED_TOKEN) });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: expect.stringContaining('revoked') });
    expect(mocks.listBookmarks).not.toHaveBeenCalled();
  });

  it('ignores a client-supplied deviceId and uses the token owner', async () => {
    mocks.listBookmarks.mockResolvedValue([{ id: 'brand:apple', kind: 'brand', title: 'Apple', path: '/brand/apple', savedAt: 1 }]);
    const res = await invoke(handler, {
      method: 'GET',
      headers: bearer(BOB_TOKEN),
      query: { deviceId: ALICE_ID },
    });
    expect(res.status).toBe(200);
    expect(mocks.listBookmarks).toHaveBeenCalledWith(BOB_ID);
    expect(mocks.listBookmarks).not.toHaveBeenCalledWith(ALICE_ID);
    const body = res.body as { items: unknown[]; database: boolean };
    expect(body.database).toBe(true);
    expect(body.items).toHaveLength(1);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('returns an empty list without a database (no auth needed)', async () => {
    mocks.dbEnabled = false;
    const res = await invoke(handler, { method: 'GET' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], database: false });
  });

  it('returns 500 when the database fails', async () => {
    mocks.listBookmarks.mockRejectedValue(new Error('boom'));
    const res = await invoke(handler, { method: 'GET', headers: bearer(ALICE_TOKEN) });
    expect(res.status).toBe(500);
    expect(mocks.listBookmarks).toHaveBeenCalledWith(ALICE_ID);
  });
});

describe('POST /api/bookmarks', () => {
  const valid = {
    id: 'brand:apple',
    kind: 'brand',
    title: 'Apple',
    subtitle: '1976 · United States',
    path: '/brand/apple',
    savedAt: 123456,
  };

  it('returns 401 without a device token', async () => {
    const res = await invoke(handler, { method: 'POST', body: { deviceId: ALICE_ID, bookmarks: [valid] } });
    expect(res.status).toBe(401);
    expect(mocks.replaceBookmarks).not.toHaveBeenCalled();
  });

  it('saves bookmarks only for the token owner, never for a body deviceId', async () => {
    mocks.replaceBookmarks.mockResolvedValue(1);
    const res = await invoke(handler, {
      method: 'POST',
      headers: bearer(BOB_TOKEN),
      body: { deviceId: ALICE_ID, bookmarks: [valid] },
    });
    expect(res.status).toBe(200);
    expect(mocks.replaceBookmarks).toHaveBeenCalledTimes(1);
    expect(mocks.replaceBookmarks).toHaveBeenCalledWith(BOB_ID, [expect.objectContaining({ id: 'brand:apple' })]);
    expect(res.body).toMatchObject({ ok: true, saved: true, count: 1, database: true });
  });

  it('rejects a non-list body', async () => {
    const res = await invoke(handler, { method: 'POST', headers: bearer(ALICE_TOKEN), body: { bookmarks: 'nope' } });
    expect(res.status).toBe(400);
    expect(mocks.replaceBookmarks).not.toHaveBeenCalled();
  });

  it('rejects an over-long list', async () => {
    const many = Array.from({ length: 201 }, (_, index) => ({ ...valid, id: `brand:${index}` }));
    const res = await invoke(handler, { method: 'POST', headers: bearer(ALICE_TOKEN), body: { bookmarks: many } });
    expect(res.status).toBe(400);
    expect(mocks.replaceBookmarks).not.toHaveBeenCalled();
  });

  it('skips invalid entries and cleans fields, keeping XSS text as plain data', async () => {
    mocks.replaceBookmarks.mockResolvedValue(1);
    const res = await invoke(handler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: {
        bookmarks: [
          { ...valid, title: '<img src=x onerror=alert(1)>', savedAt: 'yesterday', subtitle: '  x  ' },
          { ...valid, id: 'evil id<script>' },
          { ...valid, path: 'https://evil.example' },
          { ...valid, path: '//evil.example' },
          { ...valid, path: '/brand/../admin' },
          { ...valid, path: '/brand/apple"><script>' },
          { ...valid, id: 'brand:other', title: '' },
          null,
          'string',
        ],
      },
    });
    expect(res.status).toBe(200);
    const saved = mocks.replaceBookmarks.mock.calls[0][1] as Array<Record<string, unknown>>;
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe('brand:apple');
    expect(saved[0].subtitle).toBe('x');
    expect(typeof saved[0].savedAt).toBe('number');
    expect(saved[0]).not.toHaveProperty('deviceId');
  });

  it('accepts an empty list to clear bookmarks', async () => {
    mocks.replaceBookmarks.mockResolvedValue(0);
    const res = await invoke(handler, { method: 'POST', headers: bearer(ALICE_TOKEN), body: { bookmarks: [] } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, saved: true, count: 0 });
  });

  it('rejects an oversized body with 413', async () => {
    const huge = { bookmarks: [{ ...valid, subtitle: 'x'.repeat(70_000) }] };
    const res = await invoke(handler, { method: 'POST', headers: bearer(ALICE_TOKEN), body: huge });
    expect(res.status).toBe(413);
    expect(mocks.replaceBookmarks).not.toHaveBeenCalled();
    const headerOnly = await invoke(handler, {
      method: 'POST',
      headers: { ...bearer(ALICE_TOKEN), 'content-length': '1000000' },
      body: { bookmarks: [valid] },
    });
    expect(headerOnly.status).toBe(413);
  });

  it('rejects cross-origin writes with 403', async () => {
    const res = await invoke(handler, {
      method: 'POST',
      headers: { ...bearer(ALICE_TOKEN), origin: 'https://evil.example', host: 'brandora.example' },
      body: { bookmarks: [valid] },
    });
    expect(res.status).toBe(403);
    expect(mocks.replaceBookmarks).not.toHaveBeenCalled();
    const sameOrigin = await invoke(handler, {
      method: 'POST',
      headers: { ...bearer(ALICE_TOKEN), origin: 'https://brandora.example', host: 'brandora.example' },
      body: { bookmarks: [valid] },
    });
    expect(sameOrigin.status).toBe(200);
  });

  it('returns 500 when the save fails', async () => {
    mocks.replaceBookmarks.mockRejectedValue(new Error('offline'));
    const res = await invoke(handler, { method: 'POST', headers: bearer(ALICE_TOKEN), body: { bookmarks: [valid] } });
    expect(res.status).toBe(500);
  });
});

describe('DELETE /api/bookmarks', () => {
  it('returns 401 without a device token', async () => {
    const res = await invoke(handler, { method: 'DELETE', query: { deviceId: ALICE_ID } });
    expect(res.status).toBe(401);
    expect(mocks.deleteBookmarks).not.toHaveBeenCalled();
  });

  it('clears only the list of the token owner', async () => {
    mocks.deleteBookmarks.mockResolvedValue(3);
    const res = await invoke(handler, {
      method: 'DELETE',
      headers: bearer(BOB_TOKEN),
      query: { deviceId: ALICE_ID },
      body: { deviceId: ALICE_ID },
    });
    expect(res.status).toBe(200);
    expect(mocks.deleteBookmarks).toHaveBeenCalledWith(BOB_ID);
    expect(mocks.deleteBookmarks).not.toHaveBeenCalledWith(ALICE_ID);
    expect(res.body).toEqual({ ok: true, cleared: 3, database: true });
  });

  it('reports nothing to clear when the database is off', async () => {
    mocks.dbEnabled = false;
    const res = await invoke(handler, { method: 'DELETE' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, cleared: 0, database: false });
  });

  it('returns 500 when the delete fails', async () => {
    mocks.deleteBookmarks.mockRejectedValue(new Error('offline'));
    const res = await invoke(handler, { method: 'DELETE', headers: bearer(ALICE_TOKEN) });
    expect(res.status).toBe(500);
  });
});

describe('unsupported methods', () => {
  it('returns 405 with an Allow header', async () => {
    const res = await invoke(handler, { method: 'PUT', headers: bearer(ALICE_TOKEN) });
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('GET, POST, DELETE');
  });
});
