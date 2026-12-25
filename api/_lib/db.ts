import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DB_RETRY_DELAY_MS, DB_TIMEOUT_MS, retry, withTimeout } from './resilience.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
// Only the service role key is supported. The old anon-key fallback is removed:
// row level security denies the public anon role, and mixing keys hid that risk.
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const dbEnabled: boolean = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);

const supabase: SupabaseClient | null = dbEnabled
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('Database is not configured');
  return supabase;
}

function fail(context: string, error: { message?: string } | null): never {
  throw new Error(`[db] ${context}: ${error?.message ?? 'unknown error'}`);
}

/** Run one database call with a timeout. Use for writes and single-shot RPCs. */
async function call<T>(label: string, operation: () => PromiseLike<T>): Promise<T> {
  return withTimeout(Promise.resolve(operation()), DB_TIMEOUT_MS, `db:${label}`);
}

/** Run an idempotent read with a timeout and one retry for transient failures. */
async function read<T>(label: string, operation: () => PromiseLike<T>): Promise<T> {
  return retry(() => call(label, operation), {
    attempts: 2,
    delayMs: DB_RETRY_DELAY_MS,
  });
}

// ---------------------------------------------------------------------------
// Devices and token lifecycle
// ---------------------------------------------------------------------------

export async function registerDevice(deviceId: string, tokenHash: string, expiresAt: string): Promise<void> {
  const { error } = await call('register device', () =>
    requireClient()
      .from('devices')
      .insert({ device_id: deviceId, token_hash: tokenHash, token_expires_at: expiresAt }),
  );
  if (error) fail('register device', error);
}

export interface DeviceTokenRecord {
  id: string;
  currentHash: string;
  previousHash: string | null;
  tokenExpiresAt: string;
  previousExpiresAt: string | null;
  revokedAt: string | null;
}

interface DeviceRow {
  device_id: string;
  token_hash: string;
  previous_token_hash: string | null;
  token_expires_at: string;
  previous_token_expires_at: string | null;
  revoked_at: string | null;
}

/** Find the device that owns a current or grace-period token hash. */
export async function findDeviceByTokenHash(tokenHash: string): Promise<DeviceTokenRecord | null> {
  if (!/^[0-9a-f]{64}$/.test(tokenHash)) return null;
  return read('find device', async () => {
    const { data, error } = await call('find device', () =>
      requireClient()
        .from('devices')
        .select('device_id, token_hash, previous_token_hash, token_expires_at, previous_token_expires_at, revoked_at')
        .or(`token_hash.eq.${tokenHash},previous_token_hash.eq.${tokenHash}`)
        .maybeSingle(),
    );
    if (error) fail('find device', error);
    if (!data) return null;
    const row = data as unknown as DeviceRow;
    return {
      id: row.device_id,
      currentHash: row.token_hash,
      previousHash: row.previous_token_hash ?? null,
      tokenExpiresAt: row.token_expires_at,
      previousExpiresAt: row.previous_token_expires_at ?? null,
      revokedAt: row.revoked_at ?? null,
    };
  });
}

/**
 * Rotate a device token atomically in SQL (row lock). The old token becomes the
 * grace token and stops working at `graceExpiresAt`. Returns false when the
 * device is missing or revoked.
 */
export async function rotateDeviceToken(
  deviceId: string,
  newTokenHash: string,
  expiresAt: string,
  graceExpiresAt: string,
): Promise<boolean> {
  const { data, error } = await call('rotate device token', () =>
    requireClient().rpc('rotate_device_token', {
      p_device_id: deviceId,
      p_new_token_hash: newTokenHash,
      p_expires_at: expiresAt,
      p_grace_expires_at: graceExpiresAt,
    }),
  );
  if (error) fail('rotate device token', error);
  return data === true;
}

/** Revoke a device and erase its saved data (bookmarks and research history). */
export async function revokeDevice(deviceId: string): Promise<void> {
  const { error } = await call('revoke device', () =>
    requireClient().rpc('revoke_device', { p_device_id: deviceId }),
  );
  if (error) fail('revoke device', error);
}

// ---------------------------------------------------------------------------
// Distributed rate limiting
// ---------------------------------------------------------------------------

export interface RateLimitRpcResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Atomic fixed-window check shared by all serverless instances. */
export async function checkDistributedRateLimit(
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitRpcResult> {
  const { data, error } = await call('rate limit', () =>
    requireClient().rpc('check_rate_limit', {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    }),
  );
  if (error) fail('rate limit', error);
  const row = (Array.isArray(data) ? data[0] : data) as
    | { allowed?: unknown; remaining?: unknown; retry_after_seconds?: unknown }
    | undefined;
  if (!row || typeof row.allowed !== 'boolean') {
    throw new Error('[db] rate limit: invalid response');
  }
  return {
    allowed: row.allowed,
    remaining: Number(row.remaining ?? 0),
    retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
  };
}

// ---------------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------------

export interface StoredBookmark {
  id: string;
  kind: string;
  title: string;
  subtitle?: string;
  path: string;
  image?: string;
  savedAt: number;
}

interface BookmarkRow {
  id: string;
  kind: string;
  title: string;
  subtitle: string | null;
  path: string;
  image: string | null;
  saved_at: string | number;
}

export async function listBookmarks(deviceId: string): Promise<StoredBookmark[]> {
  return read('list bookmarks', async () => {
    const { data, error } = await call('list bookmarks', () =>
      requireClient()
        .from('bookmarks')
        .select('id, kind, title, subtitle, path, image, saved_at')
        .eq('device_id', deviceId)
        .order('saved_at', { ascending: false }),
    );
    if (error) fail('list bookmarks', error);
    const rows = (data ?? []) as unknown as BookmarkRow[];
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      subtitle: row.subtitle ?? undefined,
      path: row.path,
      image: row.image ?? undefined,
      savedAt: Number(row.saved_at),
    }));
  });
}

/** Remove every bookmark for one device and return how many rows were removed. */
export async function deleteBookmarks(deviceId: string): Promise<number> {
  const { count, error } = await call('delete bookmarks', () =>
    requireClient().from('bookmarks').delete({ count: 'exact' }).eq('device_id', deviceId),
  );
  if (error) fail('delete bookmarks', error);
  return Number(count ?? 0);
}

/** Replace the whole saved list for one device. */
export async function replaceBookmarks(deviceId: string, items: StoredBookmark[]): Promise<number> {
  const client = requireClient();
  const removed = await call('clear bookmarks', () =>
    client.from('bookmarks').delete().eq('device_id', deviceId),
  );
  if (removed.error) fail('clear bookmarks', removed.error);
  if (items.length === 0) return 0;
  const rows = items.map((item) => ({
    device_id: deviceId,
    id: item.id,
    kind: item.kind,
    title: item.title,
    subtitle: item.subtitle ?? null,
    path: item.path,
    image: item.image ?? null,
    saved_at: item.savedAt,
  }));
  const inserted = await call('save bookmarks', () => client.from('bookmarks').insert(rows));
  if (inserted.error) fail('save bookmarks', inserted.error);
  return items.length;
}

// ---------------------------------------------------------------------------
// Research history
// ---------------------------------------------------------------------------

export interface SavedResearch {
  id: number;
  question: string;
  mode: string;
  engine: string;
  answer: unknown;
  createdAt: string;
}

interface ResearchRow {
  id: string | number;
  question: string;
  mode: string;
  engine: string;
  answer: unknown;
  created_at: string | Date;
}

export async function saveResearch(
  deviceId: string,
  question: string,
  mode: string,
  engine: string,
  answer: unknown,
): Promise<{ id: number; createdAt: string }> {
  const { data, error } = await call('save research', () =>
    requireClient()
      .from('research_queries')
      .insert({ device_id: deviceId, question, mode, engine, answer })
      .select('id, created_at')
      .single(),
  );
  if (error) fail('save research', error);
  const row = data as { id: string | number; created_at: string | Date };
  return { id: Number(row.id), createdAt: new Date(row.created_at).toISOString() };
}

export async function countRecentResearch(deviceId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  return read('count research', async () => {
    const { count, error } = await call('count research', () =>
      requireClient()
        .from('research_queries')
        .select('id', { count: 'exact', head: true })
        .eq('device_id', deviceId)
        .gte('created_at', since),
    );
    if (error) fail('count research', error);
    return Number(count ?? 0);
  });
}

export async function listResearch(deviceId: string, limit = 12): Promise<SavedResearch[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
  return read('list research', async () => {
    const { data, error } = await call('list research', () =>
      requireClient()
        .from('research_queries')
        .select('id, question, mode, engine, answer, created_at')
        .eq('device_id', deviceId)
        .order('created_at', { ascending: false })
        .limit(safeLimit),
    );
    if (error) fail('list research', error);
    const rows = (data ?? []) as unknown as ResearchRow[];
    return rows.map((row) => ({
      id: Number(row.id),
      question: row.question,
      mode: row.mode,
      engine: row.engine,
      answer: row.answer,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  });
}

/** Check that Supabase works and that the required tables exist. */
export async function pingDatabase(): Promise<boolean> {
  if (!supabase) return false;
  try {
    for (const table of ['bookmarks', 'devices', 'rate_limits']) {
      const result = await call(`ping ${table}`, () =>
        supabase.from(table).select('*', { head: true }).limit(1),
      );
      if (result.error) return false;
    }
    return true;
  } catch {
    return false;
  }
}
