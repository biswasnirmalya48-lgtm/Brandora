import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  askResearcher,
  clearServerBookmarks,
  fetchResearchHistory,
  getDeviceIdentity,
  pullBookmarks,
  pushBookmarks,
  resetIdentityCache,
  revokeDeviceIdentity,
  rotateDeviceIdentity,
} from '../../src/lib/cloud.js';
import type { Bookmark } from '../../src/lib/settings.js';

interface Stored {
  [key: string]: string;
}

function createStorage(): Stored {
  const data: Stored = {};
  return new Proxy(data, {
    get(target, key: string) {
      if (key === 'getItem') return (name: string) => (name in target ? target[name] : null);
      if (key === 'setItem') return (name: string, value: string) => { target[name] = String(value); };
      if (key === 'removeItem') return (name: string) => { delete target[name]; };
      if (key === 'clear') return () => { for (const k of Object.keys(target)) delete target[k]; };
      return target[key];
    },
  }) as unknown as Stored;
}

const DEVICE_A = '11111111-1111-4111-8111-111111111111';
const DEVICE_B = '22222222-2222-4222-8222-222222222222';
const TOKEN_A = 'a'.repeat(43);
const TOKEN_B = 'b'.repeat(43);
const TOKEN_C = 'c'.repeat(43);

const future = (offsetMs = 30 * 86_400_000) => new Date(Date.now() + offsetMs).toISOString();
const soon = (offsetMs = 2 * 86_400_000) => new Date(Date.now() + offsetMs).toISOString();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function identity(deviceId: string, token: string, expiresAt = future()) {
  return { deviceId, token, expiresAt };
}

let storage: Stored;

beforeEach(() => {
  storage = createStorage();
  vi.stubGlobal('localStorage', storage);
  resetIdentityCache();
  vi.restoreAllMocks();
});

describe('device identity on the client', () => {
  it('registers once and keeps the server-issued token and expiry', async () => {
    const issued = identity(DEVICE_A, TOKEN_A);
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('/api/device');
      expect(init?.method).toBe('POST');
      return json(issued, 201);
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await getDeviceIdentity();
    const second = await getDeviceIdentity();
    expect(first).toEqual(issued);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('brandora.device.v2')).toContain(TOKEN_A);
  });

  it('rejects a malformed identity or one without an expiry', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ deviceId: 'not-a-uuid', token: 'short' }, 201)));
    expect(await getDeviceIdentity()).toBeNull();
    resetIdentityCache();
    vi.stubGlobal('fetch', vi.fn(async () => json({ deviceId: DEVICE_A, token: TOKEN_A }, 201)));
    expect(await getDeviceIdentity()).toBeNull();
  });

  it('returns null when registration fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'no db' }, 503)));
    expect(await getDeviceIdentity()).toBeNull();
  });

  it('drops a stored identity that fails the format check', async () => {
    const issued = identity(DEVICE_A, TOKEN_A);
    localStorage.setItem('brandora.device.v2', JSON.stringify({ deviceId: 'evil', token: 'x' }));
    vi.stubGlobal('fetch', vi.fn(async () => json(issued, 201)));
    expect(await getDeviceIdentity()).toEqual(issued);
  });

  it('rotates a token that is near expiry using PUT and keeps the device id', async () => {
    const oldIdentity = identity(DEVICE_A, TOKEN_A, soon());
    localStorage.setItem('brandora.device.v2', JSON.stringify(oldIdentity));
    const fresh = identity(DEVICE_A, TOKEN_B);
    const calls: Array<{ url: string; method?: string; auth?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        calls.push({ url: String(input), method: init?.method, auth: headers.Authorization });
        return json(fresh);
      }),
    );

    expect(await getDeviceIdentity()).toEqual(fresh);
    expect(calls).toEqual([{ url: '/api/device', method: 'PUT', auth: `Bearer ${TOKEN_A}` }]);
    expect(localStorage.getItem('brandora.device.v2')).toContain(TOKEN_B);
  });

  it('keeps using the stored token when rotation fails offline', async () => {
    const oldIdentity = identity(DEVICE_A, TOKEN_A, soon());
    localStorage.setItem('brandora.device.v2', JSON.stringify(oldIdentity));
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await getDeviceIdentity()).toEqual(oldIdentity);
  });

  it('rotates explicitly and falls back to a new identity when rotation fails', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    const fresh = identity(DEVICE_B, TOKEN_B);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'PUT') return json({ error: 'unauthorized' }, 401);
        return json(fresh, 201);
      }),
    );
    expect(await rotateDeviceIdentity()).toEqual(fresh);
  });

  it('revokes the device and clears local identity', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    let method = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        method = String(init?.method);
        return json({ ok: true, revoked: true });
      }),
    );
    expect(await revokeDeviceIdentity()).toBe(true);
    expect(method).toBe('DELETE');
    expect(localStorage.getItem('brandora.device.v2')).toBeNull();
  });

  it('does not clear local identity when revoke fails', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'down' }, 500)));
    expect(await revokeDeviceIdentity()).toBe(false);
    expect(localStorage.getItem('brandora.device.v2')).toContain(TOKEN_A);
  });
});

describe('bookmark sync requests', () => {
  it('sends the token in the Authorization header and no deviceId', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return json({ items: [], database: true });
      }),
    );

    await pullBookmarks();
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(calls[0].url).toBe('/api/bookmarks');
    expect(calls[0].url).not.toContain(DEVICE_A);
    expect(headers.Authorization).toBe(`Bearer ${TOKEN_A}`);
    expect(headers).not.toHaveProperty('deviceId');
  });

  it('pushes bookmarks with the token and no deviceId in the body', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    let captured: { init?: RequestInit } = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        captured = { init };
        return json({ ok: true, saved: true, count: 1, database: true });
      }),
    );
    const bookmarks: Bookmark[] = [
      { id: 'brand:apple', kind: 'brand', title: 'Apple', path: '/brand/apple', savedAt: 1 },
    ];
    expect(await pushBookmarks(bookmarks)).toBe(true);
    const body = JSON.parse(String(captured.init?.body)) as { bookmarks: Bookmark[]; deviceId?: string };
    expect(body.deviceId).toBeUndefined();
    expect(body.bookmarks).toEqual(bookmarks);
    expect((captured.init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN_A}`);
  });

  it('sends DELETE to clear server bookmarks', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    let method = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        method = String(init?.method);
        return json({ ok: true, cleared: 2, database: true });
      }),
    );
    expect(await clearServerBookmarks()).toBe(true);
    expect(method).toBe('DELETE');
  });

  it('rotates the token on 401, keeps the same device, and retries once', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A, future(20 * 86_400_000))));
    const authHeaders: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = (init?.headers ?? {}) as Record<string, string>;
        if (url === '/api/device' && init?.method === 'PUT') {
          return json(identity(DEVICE_A, TOKEN_B));
        }
        authHeaders.push(headers.Authorization);
        if (headers.Authorization === `Bearer ${TOKEN_A}`) return json({ error: 'unauthorized' }, 401);
        return json({ items: [], database: true });
      }),
    );
    expect(await pullBookmarks()).toEqual([]);
    expect(authHeaders).toEqual([`Bearer ${TOKEN_A}`, `Bearer ${TOKEN_B}`]);
    expect(localStorage.getItem('brandora.device.v2')).toContain(DEVICE_A);
    expect(localStorage.getItem('brandora.device.v2')).toContain(TOKEN_B);
  });

  it('registers a new identity when rotation is rejected after a 401', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A, future(20 * 86_400_000))));
    const authHeaders: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/device' && init?.method === 'PUT') return json({ error: 'expired' }, 401);
        if (url === '/api/device' && init?.method === 'POST') return json(identity(DEVICE_B, TOKEN_C), 201);
        authHeaders.push((init?.headers as Record<string, string>).Authorization);
        if (authHeaders.length === 1) return json({ error: 'expired' }, 401);
        return json({ items: [], database: true });
      }),
    );
    expect(await pullBookmarks()).toEqual([]);
    expect(authHeaders).toEqual([`Bearer ${TOKEN_A}`, `Bearer ${TOKEN_C}`]);
    expect(localStorage.getItem('brandora.device.v2')).toContain(DEVICE_B);
  });

  it('returns null and does not throw when the API is unreachable', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    expect(await pullBookmarks()).toBeNull();
    expect(await pushBookmarks([])).toBe(false);
    expect(await fetchResearchHistory()).toEqual([]);
  });

  it('returns empty history for a non-OK or non-JSON response', async () => {
    localStorage.setItem('brandora.device.v2', JSON.stringify(identity(DEVICE_A, TOKEN_A)));
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    expect(await fetchResearchHistory()).toEqual([]);
  });
});

describe('askResearcher fallback', () => {
  it('uses the local archive engine when the API returns HTML (static preview)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    const result = await askResearcher('Why did Kodak fail?', 'simple');
    expect(result.engine).toBe('archive');
    expect(result.answer.title.toLowerCase()).toContain('kodak');
  });

  it('shows a server error message as a notice but still answers locally', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'Too many requests. Please wait.' }, 429)));
    const result = await askResearcher('Why did Kodak fail?', 'simple');
    expect(result.engine).toBe('archive');
    expect(result.notice).toContain('Too many requests');
  });

  it('uses the server answer when available', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({
      answer: {
        title: 'Server title',
        brief: 'brief',
        lead: 'lead',
        verified: [],
        interpretation: 'Interpretation: x',
        sources: [],
        followUps: [],
        scope: 'archive',
      },
      engine: 'ai',
      model: 'test-model',
      saved: { id: 1 },
    })));
    const result = await askResearcher('Why did Kodak fail?', 'simple');
    expect(result.engine).toBe('ai');
    expect(result.answer.title).toBe('Server title');
    expect(result.saved).toBe(true);
  });
});
