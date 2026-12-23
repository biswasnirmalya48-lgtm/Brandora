import { answerQuestion, type ResearchAnswer } from './researcher.js';
import type { Bookmark } from './settings.js';

const DEVICE_KEY = 'brandora.device.v1';

export interface ServerStatus {
  ok: boolean;
  ai: boolean;
  model: string | null;
  database: boolean;
  databaseOk: boolean;
}

export type AnswerEngine = 'ai' | 'archive';

export interface AskResult {
  answer: ResearchAnswer;
  engine: AnswerEngine;
  model?: string;
  saved?: boolean;
  /** A short message for the reader, for example when a daily limit is reached. */
  notice?: string;
}

export interface HistoryItem {
  id: number;
  question: string;
  mode: string;
  engine: string;
  createdAt: string;
}

/** A random, anonymous id for this browser. No account and no personal data. */
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const fresh = (globalThis.crypto?.randomUUID?.() ?? `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`).replace(
      /[^A-Za-z0-9_-]/g,
      '',
    );
    localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    return `dev-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
  }
}

function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return Promise.resolve(null);
  return response.json().catch(() => null);
}

let statusPromise: Promise<ServerStatus | null> | null = null;

/**
 * Ask the server which features are on. Returns null when the site runs without
 * the API (for example a static preview), so every caller can fall back safely.
 */
export function getServerStatus(force = false): Promise<ServerStatus | null> {
  if (!statusPromise || force) {
    statusPromise = fetch('/api/status', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) return null;
        const data = (await readJson(response)) as Partial<ServerStatus> | null;
        if (!data || data.ok !== true) return null;
        return {
          ok: true,
          ai: Boolean(data.ai),
          model: typeof data.model === 'string' ? data.model : null,
          database: Boolean(data.database),
          databaseOk: Boolean(data.databaseOk),
        };
      })
      .catch(() => null);
  }
  return statusPromise;
}

/**
 * Ask the Researcher. The server answers when it is available; otherwise the
 * local archive engine answers, so the page always works.
 */
export async function askResearcher(question: string, mode: 'simple' | 'advanced'): Promise<AskResult> {
  const local: AskResult = { answer: answerQuestion(question), engine: 'archive' };
  try {
    const response = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ question, mode, deviceId: getDeviceId() }),
    });
    const data = (await readJson(response)) as
      | { answer?: ResearchAnswer; engine?: string; model?: string; saved?: unknown; error?: string }
      | null;
    if (!data) return local;
    if (!response.ok) return { ...local, notice: typeof data.error === 'string' ? data.error : undefined };
    if (data.answer && typeof data.answer === 'object') {
      return {
        answer: data.answer,
        engine: data.engine === 'ai' ? 'ai' : 'archive',
        model: typeof data.model === 'string' ? data.model : undefined,
        saved: Boolean(data.saved),
      };
    }
  } catch {
    /* The API is not reachable. Use the local archive engine. */
  }
  return local;
}

/** Recent questions saved for this device, newest first. Empty when the database is off. */
export async function fetchResearchHistory(limit = 6): Promise<HistoryItem[]> {
  try {
    const response = await fetch(`/api/research?deviceId=${encodeURIComponent(getDeviceId())}&limit=${limit}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return [];
    const data = (await readJson(response)) as { items?: HistoryItem[] } | null;
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

/** Saved bookmarks stored on the server, or null when the database is not reachable. */
export async function pullBookmarks(): Promise<Bookmark[] | null> {
  try {
    const response = await fetch(`/api/bookmarks?deviceId=${encodeURIComponent(getDeviceId())}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await readJson(response)) as { items?: Bookmark[]; database?: boolean } | null;
    if (!data || data.database === false) return null;
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return null;
  }
}

/** Send the full saved list for this device to the server. */
export async function pushBookmarks(bookmarks: Bookmark[]): Promise<boolean> {
  try {
    const response = await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ deviceId: getDeviceId(), bookmarks }),
    });
    if (!response.ok) return false;
    const data = (await readJson(response)) as { ok?: boolean; database?: boolean } | null;
    return Boolean(data?.ok) && data?.database !== false;
  } catch {
    return false;
  }
}
