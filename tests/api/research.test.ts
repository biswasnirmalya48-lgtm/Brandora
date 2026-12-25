import { beforeEach, describe, expect, it, vi } from 'vitest';
import researchHandler from '../../api/research.js';
import { resetRateLimiters } from '../../api/_lib/rateLimit.js';
import { bearer, invoke } from '../helpers/http.js';
import { hashOf, lookupByHash, pastIso, tokenRecord } from '../helpers/device.js';
import { createRateBackend, type RateBackend } from '../helpers/rateStore.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  listResearch: vi.fn(),
  countRecentResearch: vi.fn(),
  saveResearch: vi.fn(),
  findDeviceByTokenHash: vi.fn(),
  registerDevice: vi.fn(),
  rotateDeviceToken: vi.fn(),
  revokeDevice: vi.fn(),
  checkDistributedRateLimit: vi.fn(),
  listBookmarks: vi.fn(),
  replaceBookmarks: vi.fn(),
  deleteBookmarks: vi.fn(),
  pingDatabase: vi.fn(),
}));

const aiMocks = vi.hoisted(() => ({
  aiEnabled: false,
  aiRewrite: vi.fn(),
}));

vi.mock('../../api/_lib/db.js', () => mocks);
vi.mock('../../api/_lib/ai.js', () => aiMocks);

const ALICE_TOKEN = 'a'.repeat(43);
const ALICE_ID = '11111111-1111-4111-8111-111111111111';
const BOB_TOKEN = 'b'.repeat(43);
const BOB_ID = '22222222-2222-4222-8222-222222222222';
const EXPIRED_TOKEN = 'e'.repeat(43);
const REVOKED_TOKEN = 'r'.repeat(43);
const ALICE_HASH = hashOf(ALICE_TOKEN);
const BOB_HASH = hashOf(BOB_TOKEN);

let backend: RateBackend;

function setupAuth(): void {
  mocks.findDeviceByTokenHash.mockImplementation(
    lookupByHash([
      { hash: ALICE_HASH, record: tokenRecord(ALICE_ID, ALICE_HASH) },
      { hash: BOB_HASH, record: tokenRecord(BOB_ID, BOB_HASH) },
      { hash: hashOf(EXPIRED_TOKEN), record: tokenRecord(ALICE_ID, hashOf(EXPIRED_TOKEN), { tokenExpiresAt: pastIso() }) },
      { hash: hashOf(REVOKED_TOKEN), record: tokenRecord(ALICE_ID, hashOf(REVOKED_TOKEN), { revokedAt: pastIso(1000) }) },
    ]),
  );
}

beforeEach(() => {
  resetRateLimiters();
  backend = createRateBackend();
  mocks.dbEnabled = true;
  mocks.listResearch.mockReset().mockResolvedValue([]);
  mocks.countRecentResearch.mockReset().mockResolvedValue(0);
  mocks.saveResearch.mockReset().mockResolvedValue({ id: 1, createdAt: new Date().toISOString() });
  mocks.findDeviceByTokenHash.mockReset();
  mocks.checkDistributedRateLimit.mockReset().mockImplementation(backend.check);
  aiMocks.aiEnabled = false;
  aiMocks.aiRewrite.mockReset();
  setupAuth();
});

describe('GET /api/research', () => {
  it('returns 401 without a token', async () => {
    const res = await invoke(researchHandler, { method: 'GET', query: { deviceId: ALICE_ID } });
    expect(res.status).toBe(401);
    expect(mocks.listResearch).not.toHaveBeenCalled();
  });

  it('returns 401 for an unknown token', async () => {
    const res = await invoke(researchHandler, { method: 'GET', headers: bearer('x'.repeat(43)) });
    expect(res.status).toBe(401);
  });

  it('rejects expired and revoked tokens', async () => {
    const expired = await invoke(researchHandler, { method: 'GET', headers: bearer(EXPIRED_TOKEN) });
    expect(expired.status).toBe(401);
    const revoked = await invoke(researchHandler, { method: 'GET', headers: bearer(REVOKED_TOKEN) });
    expect(revoked.status).toBe(401);
    expect(mocks.listResearch).not.toHaveBeenCalled();
  });

  it('returns history only for the token owner', async () => {
    mocks.listResearch.mockResolvedValue([
      { id: 4, question: 'Why did Kodak fail?', mode: 'simple', engine: 'archive', answer: {}, createdAt: '2026-01-01T00:00:00.000Z' },
    ]);
    const res = await invoke(researchHandler, {
      method: 'GET',
      headers: bearer(BOB_TOKEN),
      query: { deviceId: ALICE_ID, limit: '6' },
    });
    expect(res.status).toBe(200);
    expect(mocks.listResearch).toHaveBeenCalledWith(BOB_ID, 6);
    expect(mocks.listResearch).not.toHaveBeenCalledWith(ALICE_ID, expect.anything());
    expect(res.body).toMatchObject({ database: true });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('clamps an invalid limit and falls back to the default', async () => {
    await invoke(researchHandler, { method: 'GET', headers: bearer(ALICE_TOKEN), query: { limit: '999' } });
    expect(mocks.listResearch).toHaveBeenLastCalledWith(ALICE_ID, 50);
    await invoke(researchHandler, { method: 'GET', headers: bearer(ALICE_TOKEN), query: { limit: '-5' } });
    expect(mocks.listResearch).toHaveBeenLastCalledWith(ALICE_ID, 1);
    await invoke(researchHandler, { method: 'GET', headers: bearer(ALICE_TOKEN), query: { limit: 'abc' } });
    expect(mocks.listResearch).toHaveBeenLastCalledWith(ALICE_ID, 12);
  });

  it('returns an empty list without a database', async () => {
    mocks.dbEnabled = false;
    const res = await invoke(researchHandler, { method: 'GET' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], database: false });
  });

  it('returns 500 when history loading fails', async () => {
    mocks.listResearch.mockRejectedValue(new Error('db down'));
    const res = await invoke(researchHandler, { method: 'GET', headers: bearer(ALICE_TOKEN) });
    expect(res.status).toBe(500);
  });
});

describe('POST /api/research', () => {
  it('rejects an empty question', async () => {
    for (const question of ['', ' ', 'a', null, 42, {}]) {
      const res = await invoke(researchHandler, { method: 'POST', body: { question } });
      expect(res.status).toBe(400);
    }
  });

  it('rejects a missing or invalid mode', async () => {
    const res = await invoke(researchHandler, { method: 'POST', body: { question: 'Why did Kodak fail?', mode: 'turbo' } });
    expect(res.status).toBe(400);
    const ok = await invoke(researchHandler, { method: 'POST', body: { question: 'Why did Kodak fail?', mode: 'simple' } });
    expect(ok.status).toBe(200);
  });

  it('rejects a non-object body', async () => {
    const res = await invoke(researchHandler, { method: 'POST', body: ['Why did Kodak fail?'] });
    expect(res.status).toBe(400);
  });

  it('rejects an oversized request body with 413', async () => {
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: { 'content-length': '1000000' },
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(413);
  });

  it('rejects a cross-origin write with 403', async () => {
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'brandora.example' },
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(403);
  });

  it('answers anonymously without saving when no token is sent', async () => {
    const res = await invoke(researchHandler, {
      method: 'POST',
      body: { question: 'Why did Kodak fail?', deviceId: ALICE_ID },
    });
    expect(res.status).toBe(200);
    const body = res.body as { answer: { title: string }; engine: string; saved: unknown };
    expect(body.engine).toBe('archive');
    expect(body.answer.title.length).toBeGreaterThan(0);
    expect(body.saved).toBeNull();
    expect(mocks.saveResearch).not.toHaveBeenCalled();
    expect(mocks.countRecentResearch).not.toHaveBeenCalled();
  });

  it('returns 401 for an invalid, expired or revoked token', async () => {
    for (const token of ['z'.repeat(43), EXPIRED_TOKEN, REVOKED_TOKEN]) {
      const res = await invoke(researchHandler, {
        method: 'POST',
        headers: bearer(token),
        body: { question: 'Why did Kodak fail?' },
      });
      expect(res.status).toBe(401);
    }
    expect(mocks.saveResearch).not.toHaveBeenCalled();
  });

  it('saves under the token device only, ignoring a body deviceId', async () => {
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(BOB_TOKEN),
      body: { question: 'Why did Kodak fail?', mode: 'advanced', deviceId: ALICE_ID },
    });
    expect(res.status).toBe(200);
    expect(mocks.countRecentResearch).toHaveBeenCalledWith(BOB_ID);
    expect(mocks.saveResearch).toHaveBeenCalledTimes(1);
    expect(mocks.saveResearch.mock.calls[0][0]).toBe(BOB_ID);
    expect(mocks.saveResearch.mock.calls[0][1]).toBe('Why did Kodak fail?');
    expect(mocks.saveResearch.mock.calls[0][2]).toBe('advanced');
    expect(res.body).toMatchObject({ saved: { id: 1 } });
  });

  it('trims and caps a long question', async () => {
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: { question: `  ${'Why did Kodak fail? '.repeat(100)}  ` },
    });
    expect(res.status).toBe(200);
    const savedQuestion = mocks.saveResearch.mock.calls[0][1] as string;
    expect(savedQuestion.length).toBeLessThanOrEqual(500);
    expect(savedQuestion.startsWith('Why did Kodak fail?')).toBe(true);
  });

  it('enforces the daily limit for the authenticated device', async () => {
    mocks.countRecentResearch.mockResolvedValue(60);
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(429);
    expect(mocks.saveResearch).not.toHaveBeenCalled();
  });

  it('fails safe to an archive-only answer when the daily quota check fails', async () => {
    aiMocks.aiEnabled = true;
    mocks.countRecentResearch.mockRejectedValue(new Error('db down'));
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ engine: 'archive', saved: null });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(aiMocks.aiRewrite).not.toHaveBeenCalled();
    expect(mocks.saveResearch).not.toHaveBeenCalled();
  });

  it('fails safe to an archive-only answer when the token lookup is unavailable', async () => {
    aiMocks.aiEnabled = true;
    mocks.findDeviceByTokenHash.mockRejectedValue(new Error('db down'));
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ engine: 'archive', saved: null });
    expect(aiMocks.aiRewrite).not.toHaveBeenCalled();
    expect(mocks.saveResearch).not.toHaveBeenCalled();
  });

  it('still answers when saving fails', async () => {
    mocks.saveResearch.mockRejectedValue(new Error('db write failed'));
    const res = await invoke(researchHandler, {
      method: 'POST',
      headers: bearer(ALICE_TOKEN),
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ saved: null });
  });

  it('uses the AI rewrite when enabled and falls back on failure', async () => {
    aiMocks.aiEnabled = true;
    aiMocks.aiRewrite.mockImplementation(async (_question: string, _mode: string, base: { title: string }) => ({
      answer: { ...base, title: 'AI title' },
      model: 'test-model',
      latencyMs: 12,
    }));
    const res = await invoke(researchHandler, {
      method: 'POST',
      body: { question: 'Why did Kodak fail?' },
    });
    expect(res.body).toMatchObject({ engine: 'ai', model: 'test-model', answer: { title: 'AI title' } });

    aiMocks.aiRewrite.mockResolvedValue(null);
    const fallback = await invoke(researchHandler, {
      method: 'POST',
      body: { question: 'Why did Kodak fail?' },
    });
    expect(fallback.body).toMatchObject({ engine: 'archive' });
  });

  it('returns 405 for unsupported methods', async () => {
    const res = await invoke(researchHandler, { method: 'DELETE' });
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('GET, POST');
  });
});

describe('server-enforced distributed rate limiting', () => {
  it('limits requests per IP even when the browser changes its device id', async () => {
    const ip = { 'x-forwarded-for': '203.0.113.50' };
    for (let i = 0; i < 20; i += 1) {
      const res = await invoke(researchHandler, {
        method: 'POST',
        headers: ip,
        body: { question: 'Why did Kodak fail?', deviceId: `forged-device-${i}` },
      });
      expect(res.status).toBe(200);
    }
    const bypass = await invoke(researchHandler, {
      method: 'POST',
      headers: { ...ip, ...bearer('n'.repeat(43)) },
      body: { question: 'Why did Kodak fail?', deviceId: 'another-forged-device' },
    });
    expect(bypass.status).toBe(429);
    expect(Number(bypass.headers['retry-after'])).toBeGreaterThan(0);
    expect(bypass.body).toMatchObject({ error: expect.stringContaining('Too many requests') });
  });

  it('limits a single device even from rotating IP addresses and tokens', async () => {
    for (let i = 0; i < 20; i += 1) {
      const res = await invoke(researchHandler, {
        method: 'POST',
        headers: { ...bearer(ALICE_TOKEN), 'x-forwarded-for': `203.0.113.${100 + i}` },
        body: { question: 'Why did Kodak fail?' },
      });
      expect(res.status).toBe(200);
    }
    const limited = await invoke(researchHandler, {
      method: 'POST',
      headers: { ...bearer(ALICE_TOKEN), 'x-forwarded-for': '203.0.113.250' },
      body: { question: 'Why did Kodak fail?' },
    });
    expect(limited.status).toBe(429);
  });

  it('allows another IP while one IP is limited', async () => {
    for (let i = 0; i < 20; i += 1) {
      await invoke(researchHandler, {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.1' },
        body: { question: 'Why did Kodak fail?' },
      });
    }
    const other = await invoke(researchHandler, {
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.2' },
      body: { question: 'Why did Kodak fail?' },
    });
    expect(other.status).toBe(200);
  });

  it('counts concurrent requests exactly once each in the shared limiter', async () => {
    const pending = Array.from({ length: 25 }, (_, index) =>
      invoke(researchHandler, {
        method: 'POST',
        headers: { 'x-forwarded-for': '192.0.2.44' },
        body: { question: `Why did Kodak fail? ${index}` },
      }),
    );
    const results = await Promise.all(pending);
    const ok = results.filter((res) => res.status === 200).length;
    const limited = results.filter((res) => res.status === 429).length;
    expect(ok).toBe(20);
    expect(limited).toBe(5);
    expect(mocks.checkDistributedRateLimit).toHaveBeenCalled();
  });

  it('falls back to the in-memory limiter when the shared limiter fails', async () => {
    mocks.checkDistributedRateLimit.mockRejectedValue(new Error('supabase unreachable'));
    for (let i = 0; i < 20; i += 1) {
      const res = await invoke(researchHandler, {
        method: 'POST',
        headers: { 'x-forwarded-for': '192.0.2.90' },
        body: { question: 'Why did Kodak fail?' },
      });
      expect(res.status).toBe(200);
    }
    const limited = await invoke(researchHandler, {
      method: 'POST',
      headers: { 'x-forwarded-for': '192.0.2.90' },
      body: { question: 'Why did Kodak fail?' },
    });
    expect(limited.status).toBe(429);
  });

  it('returns 405 for unsupported methods without counting a limit hit', async () => {
    const res = await invoke(researchHandler, { method: 'DELETE' });
    expect(res.status).toBe(405);
  });
});
