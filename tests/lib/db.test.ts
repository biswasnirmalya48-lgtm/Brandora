import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const clientMock = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => clientMock),
}));

vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-test-key');
vi.stubEnv('DB_RETRY_DELAY_MS', '1');
vi.stubEnv('DB_TIMEOUT_MS', '500');

const db = await import('../../api/_lib/db.js');

interface FakeBuilder {
  calls: Array<[string, unknown[]]>;
  maybeSingle: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => unknown;
  [key: string]: unknown;
}

function builder(result: unknown): FakeBuilder {
  const calls: Array<[string, unknown[]]> = [];
  const api: FakeBuilder = {
    calls,
    maybeSingle: vi.fn(async () => result),
    single: vi.fn(async () => result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'or', 'is', 'order', 'limit', 'gte']) {
    api[method] = vi.fn((...args: unknown[]) => {
      calls.push([method, args]);
      return api;
    });
  }
  return api;
}

beforeEach(() => {
  clientMock.rpc.mockReset();
  clientMock.from.mockReset();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('database configuration', () => {
  it('uses the service role key only, with no anon fallback', async () => {
    vi.resetModules();
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-must-not-work');
    const noService = await import('../../api/_lib/db.js');
    expect(noService.dbEnabled).toBe(false);
    vi.resetModules();
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-test-key');
    vi.stubEnv('SUPABASE_ANON_KEY', '');
    const withService = await import('../../api/_lib/db.js');
    expect(withService.dbEnabled).toBe(true);
    vi.resetModules();
    vi.stubEnv('DB_RETRY_DELAY_MS', '1');
    vi.stubEnv('DB_TIMEOUT_MS', '500');
  });
});

describe('device queries', () => {
  it('stores the hash and expiry, never a raw token', async () => {
    const insert = builder({ error: null });
    clientMock.from.mockReturnValue(insert);
    await db.registerDevice('device-1', 'a'.repeat(64), '2027-01-01T00:00:00.000Z');
    expect(clientMock.from).toHaveBeenCalledWith('devices');
    const payload = insert.calls.find(([method]) => method === 'insert')?.[1][0] as Record<string, unknown>;
    expect(payload).toEqual({
      device_id: 'device-1',
      token_hash: 'a'.repeat(64),
      token_expires_at: '2027-01-01T00:00:00.000Z',
    });
  });

  it('rejects a non-hash lookup without querying', async () => {
    expect(await db.findDeviceByTokenHash('not-a-hash')).toBeNull();
    expect(clientMock.from).not.toHaveBeenCalled();
  });

  it('maps a token row including previous token and revocation fields', async () => {
    const query = builder({
      data: {
        device_id: 'device-1',
        token_hash: 'a'.repeat(64),
        previous_token_hash: 'b'.repeat(64),
        token_expires_at: '2027-01-01T00:00:00.000Z',
        previous_token_expires_at: '2026-12-25T00:15:00.000Z',
        revoked_at: null,
      },
      error: null,
    });
    clientMock.from.mockReturnValue(query);
    const record = await db.findDeviceByTokenHash('a'.repeat(64));
    expect(record).toEqual({
      id: 'device-1',
      currentHash: 'a'.repeat(64),
      previousHash: 'b'.repeat(64),
      tokenExpiresAt: '2027-01-01T00:00:00.000Z',
      previousExpiresAt: '2026-12-25T00:15:00.000Z',
      revokedAt: null,
    });
    expect(query.calls.some(([method, args]) => method === 'or' && String(args[0]).includes('previous_token_hash.eq.'))).toBe(true);
  });

  it('retries a failed read once', async () => {
    const failing = builder({ data: null, error: { message: 'temporary disconnect' } });
    const working = builder({
      data: {
        device_id: 'device-1',
        token_hash: 'a'.repeat(64),
        previous_token_hash: null,
        token_expires_at: '2027-01-01T00:00:00.000Z',
        previous_token_expires_at: null,
        revoked_at: null,
      },
      error: null,
    });
    clientMock.from.mockReturnValueOnce(failing).mockReturnValueOnce(working);
    const record = await db.findDeviceByTokenHash('a'.repeat(64));
    expect(record?.id).toBe('device-1');
    expect(clientMock.from).toHaveBeenCalledTimes(2);
  });

  it('fails after repeated database errors', async () => {
    clientMock.from.mockReturnValue(builder({ data: null, error: { message: 'down' } }));
    await expect(db.findDeviceByTokenHash('a'.repeat(64))).rejects.toThrow(/\[db\] find device: down/);
  });

  it('rotates through the atomic SQL function', async () => {
    clientMock.rpc.mockResolvedValue({ data: true, error: null });
    expect(await db.rotateDeviceToken('device-1', 'b'.repeat(64), '2027-01-01T00:00:00Z', '2026-12-25T00:15:00Z')).toBe(true);
    expect(clientMock.rpc).toHaveBeenCalledWith('rotate_device_token', {
      p_device_id: 'device-1',
      p_new_token_hash: 'b'.repeat(64),
      p_expires_at: '2027-01-01T00:00:00Z',
      p_grace_expires_at: '2026-12-25T00:15:00Z',
    });
    clientMock.rpc.mockResolvedValue({ data: false, error: null });
    expect(await db.rotateDeviceToken('device-1', 'b'.repeat(64), 'x', 'y')).toBe(false);
  });

  it('revokes through the SQL function scoped to the device', async () => {
    clientMock.rpc.mockResolvedValue({ data: null, error: null });
    await db.revokeDevice('device-1');
    expect(clientMock.rpc).toHaveBeenCalledWith('revoke_device', { p_device_id: 'device-1' });
  });

  it('surfaces errors from token rotation and revocation', async () => {
    clientMock.rpc.mockResolvedValue({ data: null, error: { message: 'denied' } });
    await expect(db.rotateDeviceToken('d', 'h', 'e', 'g')).rejects.toThrow(/rotate device token/);
    await expect(db.revokeDevice('d')).rejects.toThrow(/revoke device/);
  });
});

describe('distributed rate limit query', () => {
  it('maps the RPC row and passes the server-chosen bucket', async () => {
    clientMock.rpc.mockResolvedValue({ data: [{ allowed: false, remaining: 0, retry_after_seconds: 17 }], error: null });
    const result = await db.checkDistributedRateLimit('research-ip:abc', 20, 60);
    expect(result).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 17 });
    expect(clientMock.rpc).toHaveBeenCalledWith('check_rate_limit', {
      p_bucket: 'research-ip:abc',
      p_limit: 20,
      p_window_seconds: 60,
    });
  });

  it('accepts an object row and rejects malformed responses', async () => {
    clientMock.rpc.mockResolvedValue({ data: { allowed: true, remaining: 3, retry_after_seconds: 0 }, error: null });
    expect(await db.checkDistributedRateLimit('x', 5, 60)).toEqual({ allowed: true, remaining: 3, retryAfterSeconds: 0 });
    clientMock.rpc.mockResolvedValue({ data: [], error: null });
    await expect(db.checkDistributedRateLimit('x', 5, 60)).rejects.toThrow(/invalid response/);
  });

  it('throws a database error when the RPC fails', async () => {
    clientMock.rpc.mockResolvedValue({ data: null, error: { message: 'function missing' } });
    await expect(db.checkDistributedRateLimit('x', 5, 60)).rejects.toThrow(/rate limit: function missing/);
  });
});

describe('bookmark queries stay scoped to the device', () => {
  it('lists bookmarks for one device and maps rows', async () => {
    const query = builder({
      data: [{ id: 'brand:apple', kind: 'brand', title: 'Apple', subtitle: null, path: '/brand/apple', image: null, saved_at: '123' }],
      error: null,
    });
    clientMock.from.mockReturnValue(query);
    const items = await db.listBookmarks('device-a');
    expect(items).toEqual([{ id: 'brand:apple', kind: 'brand', title: 'Apple', subtitle: undefined, path: '/brand/apple', image: undefined, savedAt: 123 }]);
    expect(query.calls).toContainEqual(['eq', ['device_id', 'device-a']]);
  });

  it('deletes only the given device bookmarks and returns the count', async () => {
    const query = builder({ count: 4, error: null });
    clientMock.from.mockReturnValue(query);
    expect(await db.deleteBookmarks('device-a')).toBe(4);
    expect(query.calls).toContainEqual(['delete', [{ count: 'exact' }]]);
    expect(query.calls).toContainEqual(['eq', ['device_id', 'device-a']]);
  });

  it('replaces bookmarks only for the given device with the device id written on each row', async () => {
    const first = builder({ error: null });
    const second = builder({ error: null });
    clientMock.from.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const count = await db.replaceBookmarks('device-a', [
      { id: 'brand:apple', kind: 'brand', title: 'Apple', path: '/brand/apple', savedAt: 10 },
    ]);
    expect(count).toBe(1);
    expect(first.calls).toContainEqual(['eq', ['device_id', 'device-a']]);
    const rows = second.calls.find(([method]) => method === 'insert')?.[1][0] as Array<Record<string, unknown>>;
    expect(rows[0]).toMatchObject({ device_id: 'device-a', id: 'brand:apple', saved_at: 10 });
  });

  it('skips insert when the list is empty and throws on write errors', async () => {
    const clear = builder({ error: null });
    clientMock.from.mockReturnValue(clear);
    expect(await db.replaceBookmarks('device-a', [])).toBe(0);
    expect(clear.calls.some(([method]) => method === 'insert')).toBe(false);

    const insertFail = builder({ error: null });
    const failing = builder({ error: { message: 'write blocked' } });
    clientMock.from.mockReturnValueOnce(insertFail).mockReturnValueOnce(failing);
    await expect(
      db.replaceBookmarks('device-a', [{ id: 'brand:apple', kind: 'brand', title: 'Apple', path: '/brand/apple', savedAt: 1 }]),
    ).rejects.toThrow(/save bookmarks/);
  });
});

describe('research queries stay scoped to the device', () => {
  it('saves research and returns the row id and ISO time', async () => {
    const query = builder({ data: { id: '9', created_at: '2026-12-25T10:00:00.000Z' }, error: null });
    clientMock.from.mockReturnValue(query);
    const saved = await db.saveResearch('device-a', 'Why did Kodak fail?', 'simple', 'archive', { title: 'x' });
    expect(saved).toEqual({ id: 9, createdAt: '2026-12-25T10:00:00.000Z' });
    const payload = query.calls.find(([method]) => method === 'insert')?.[1][0] as Record<string, unknown>;
    expect(payload).toMatchObject({ device_id: 'device-a', question: 'Why did Kodak fail?', mode: 'simple', engine: 'archive' });
  });

  it('counts recent research for one device', async () => {
    const query = builder({ count: 60, error: null });
    clientMock.from.mockReturnValue(query);
    expect(await db.countRecentResearch('device-a')).toBe(60);
    expect(query.calls).toContainEqual(['eq', ['device_id', 'device-a']]);
    expect(query.calls.some(([method]) => method === 'gte')).toBe(true);
  });

  it('lists research with a clamped limit for one device', async () => {
    const query = builder({
      data: [{ id: '1', question: 'Q', mode: 'simple', engine: 'archive', answer: {}, created_at: '2026-12-25T10:00:00.000Z' }],
      error: null,
    });
    clientMock.from.mockReturnValue(query);
    const items = await db.listResearch('device-a', 500);
    expect(items).toEqual([{ id: 1, question: 'Q', mode: 'simple', engine: 'archive', answer: {}, createdAt: '2026-12-25T10:00:00.000Z' }]);
    expect(query.calls).toContainEqual(['eq', ['device_id', 'device-a']]);
    expect(query.calls).toContainEqual(['limit', [50]]);
  });
});

describe('pingDatabase', () => {
  it('returns true only when all required tables answer', async () => {
    clientMock.from.mockImplementation(() => builder({ error: null }));
    expect(await db.pingDatabase()).toBe(true);

    clientMock.from.mockImplementation((table: string) =>
      builder({ error: table === 'rate_limits' ? { message: 'missing table' } : null }),
    );
    expect(await db.pingDatabase()).toBe(false);
  });
});
