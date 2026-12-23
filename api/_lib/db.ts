import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

export const dbEnabled: boolean = Boolean(SUPABASE_URL && SUPABASE_KEY);

const supabase: SupabaseClient | null = dbEnabled
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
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
  const { data, error } = await requireClient()
    .from('bookmarks')
    .select('id, kind, title, subtitle, path, image, saved_at')
    .eq('device_id', deviceId)
    .order('saved_at', { ascending: false });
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
}

/** Replace the whole saved list for one device. */
export async function replaceBookmarks(deviceId: string, items: StoredBookmark[]): Promise<number> {
  const client = requireClient();
  const removed = await client.from('bookmarks').delete().eq('device_id', deviceId);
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
  const inserted = await client.from('bookmarks').insert(rows);
  if (inserted.error) fail('save bookmarks', inserted.error);
  return items.length;
}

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
  const { data, error } = await requireClient()
    .from('research_queries')
    .insert({ device_id: deviceId, question, mode, engine, answer })
    .select('id, created_at')
    .single();
  if (error) fail('save research', error);
  const row = data as { id: string | number; created_at: string | Date };
  return { id: Number(row.id), createdAt: new Date(row.created_at).toISOString() };
}

export async function countRecentResearch(deviceId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await requireClient()
    .from('research_queries')
    .select('id', { count: 'exact', head: true })
    .eq('device_id', deviceId)
    .gte('created_at', since);
  if (error) fail('count research', error);
  return Number(count ?? 0);
}

export async function listResearch(deviceId: string, limit = 12): Promise<SavedResearch[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
  const { data, error } = await requireClient()
    .from('research_queries')
    .select('id, question, mode, engine, answer, created_at')
    .eq('device_id', deviceId)
    .order('created_at', { ascending: false })
    .limit(safeLimit);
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
}

/** Check that the Supabase URL and key work and that the tables exist. */
export async function pingDatabase(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from('bookmarks').select('device_id', { head: true }).limit(1);
    return !error;
  } catch {
    return false;
  }
}
