import { answerQuestion, type ResearchAnswer } from './researcher.js';
import type { Bookmark } from './settings.js';

const IDENTITY_KEY = 'brandora.device.v2';
const OLD_DEVICE_KEY = 'brandora.device.v1';
const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
/** Rotate the token when fewer than this many days remain. */
const ROTATE_WITHIN_DAYS = 7;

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

/** Anonymous identity issued by the server. The token is the key to this browser's data. */
export interface DeviceIdentity {
  deviceId: string;
  token: string;
  /** ISO time when the token stops working. Older stored identities have no value. */
  expiresAt?: string;
}

function parseIdentity(parsed: unknown): DeviceIdentity | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const { deviceId, token, expiresAt } = parsed as { deviceId?: unknown; token?: unknown; expiresAt?: unknown };
  if (typeof deviceId !== 'string' || !DEVICE_ID_PATTERN.test(deviceId)) return null;
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  const identity: DeviceIdentity = { deviceId, token };
  if (typeof expiresAt === 'string' && Number.isFinite(Date.parse(expiresAt))) identity.expiresAt = expiresAt;
  return identity;
}

function readIdentity(): DeviceIdentity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return null;
    return parseIdentity(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeIdentity(identity: DeviceIdentity): void {
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    localStorage.removeItem(OLD_DEVICE_KEY);
  } catch {
    /* Storage may be unavailable (private mode). Sync simply stays off. */
  }
}

function clearIdentity(): void {
  try {
    localStorage.removeItem(IDENTITY_KEY);
  } catch {
    /* Ignore unavailable storage. */
  }
}

function isIdentityResponse(data: unknown): data is Required<DeviceIdentity> {
  return parseIdentity(data) !== null && typeof (data as { expiresAt?: unknown }).expiresAt === 'string';
}

async function readJsonIdentity(response: Response): Promise<DeviceIdentity | null> {
  if (!response.ok) return null;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return null;
  const data: unknown = await response.json().catch(() => null);
  return isIdentityResponse(data) ? parseIdentity(data) : null;
}

async function registerIdentity(): Promise<DeviceIdentity | null> {
  try {
    const response = await fetch('/api/device', {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    const identity = await readJsonIdentity(response);
    if (identity) writeIdentity(identity);
    return identity;
  } catch {
    return null;
  }
}

/** Rotate the current token on the server. Keeps the device id and its saved data. */
async function rotateIdentity(current: DeviceIdentity): Promise<DeviceIdentity | null> {
  try {
    const response = await fetch('/api/device', {
      method: 'PUT',
      headers: { Accept: 'application/json', Authorization: `Bearer ${current.token}` },
    });
    const identity = await readJsonIdentity(response);
    if (!identity) return null;
    const stored = readIdentity();
    // Another tab may have rotated first. Prefer the token already in storage.
    if (stored && stored.token !== current.token && stored.deviceId === current.deviceId) return stored;
    writeIdentity(identity);
    return identity;
  } catch {
    return null;
  }
}

function expiresSoon(identity: DeviceIdentity): boolean {
  if (!identity.expiresAt) return false;
  const expires = Date.parse(identity.expiresAt);
  if (!Number.isFinite(expires)) return true;
  return expires - Date.now() < ROTATE_WITHIN_DAYS * 86_400_000;
}

let pendingIdentity: Promise<DeviceIdentity | null> | null = null;

/**
 * Get this browser's server-issued identity, or null when the server cannot issue
 * one (static preview, database off, or blocked storage). The browser never
 * chooses the device id; it only keeps the token the server returned. A token
 * that is close to expiry is rotated before it is used.
 */
export async function getDeviceIdentity(refresh = false): Promise<DeviceIdentity | null> {
  if (refresh) {
    clearIdentity();
    pendingIdentity = null;
  } else {
    const existing = readIdentity();
    if (existing && !expiresSoon(existing)) return existing;
    if (existing && expiresSoon(existing)) {
      const rotated = await rotateIdentity(existing);
      if (rotated) return rotated;
      // Rotation failed (offline or expiry already passed). Keep using the stored
      // token; the server decides, and a 401 triggers a fresh registration.
      return existing;
    }
  }
  if (!pendingIdentity) {
    pendingIdentity = registerIdentity().finally(() => {
      pendingIdentity = null;
    });
  }
  return pendingIdentity;
}

/** For tests: forget any in-memory identity promise. */
export function resetIdentityCache(): void {
  pendingIdentity = null;
}

/** Ask the server to rotate the token now. */
export async function rotateDeviceIdentity(): Promise<DeviceIdentity | null> {
  const current = readIdentity();
  if (!current) return null;
  const rotated = await rotateIdentity(current);
  if (rotated) return rotated;
  return getDeviceIdentity(true);
}

/** Revoke this device on the server and forget it locally. */
export async function revokeDeviceIdentity(): Promise<boolean> {
  const current = readIdentity();
  if (!current) return false;
  try {
    const response = await fetch('/api/device', {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: `Bearer ${current.token}` },
    });
    if (!response.ok) return false;
    clearIdentity();
    pendingIdentity = null;
    return true;
  } catch {
    return false;
  }
}

function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return Promise.resolve(null);
  return response.json().catch(() => null);
}

function authHeaders(identity: DeviceIdentity, extra: Record<string, string> = {}): Record<string, string> {
  return { Accept: 'application/json', ...extra, Authorization: `Bearer ${identity.token}` };
}

/** Recover from a 401: rotate the token first, then register a new identity if needed. */
async function recoverIdentity(failed: DeviceIdentity): Promise<DeviceIdentity | null> {
  const rotated = await rotateIdentity(failed);
  if (rotated) return rotated;
  return getDeviceIdentity(true);
}

/** Fetch with the device token. A stale token is rotated or replaced once and the request is retried. */
async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response | null> {
  const first = await getDeviceIdentity();
  if (!first) return null;
  try {
    const extra = (init.headers as Record<string, string> | undefined) ?? {};
    let response = await fetch(path, { ...init, headers: authHeaders(first, extra) });
    if (response.status === 401) {
      const fresh = await recoverIdentity(first);
      if (!fresh) return null;
      response = await fetch(path, { ...init, headers: authHeaders(fresh, extra) });
    }
    return response;
  } catch {
    return null;
  }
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
 * local archive engine answers, so the page always works. A device token saves
 * the question for this browser when the database is on.
 */
export async function askResearcher(question: string, mode: 'simple' | 'advanced'): Promise<AskResult> {
  const local: AskResult = { answer: answerQuestion(question), engine: 'archive' };
  try {
    const identity = await getDeviceIdentity();
    const doFetch = (current: DeviceIdentity | null) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (current) headers.Authorization = `Bearer ${current.token}`;
      return fetch('/api/research', {
        method: 'POST',
        headers,
        body: JSON.stringify({ question, mode }),
      });
    };
    let response = await doFetch(identity);
    if (response.status === 401 && identity) {
      response = await doFetch(await recoverIdentity(identity));
    }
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
  const response = await authorizedFetch(`/api/research?limit=${encodeURIComponent(String(limit))}`);
  if (!response || !response.ok) return [];
  const data = (await readJson(response)) as { items?: HistoryItem[] } | null;
  return Array.isArray(data?.items) ? data.items : [];
}

/** Saved bookmarks stored on the server, or null when the database is not reachable. */
export async function pullBookmarks(): Promise<Bookmark[] | null> {
  const response = await authorizedFetch('/api/bookmarks');
  if (!response || !response.ok) return null;
  const data = (await readJson(response)) as { items?: Bookmark[]; database?: boolean } | null;
  if (!data || data.database === false) return null;
  return Array.isArray(data.items) ? data.items : [];
}

/** Send the full saved list for this device to the server. */
export async function pushBookmarks(bookmarks: Bookmark[]): Promise<boolean> {
  const response = await authorizedFetch('/api/bookmarks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookmarks }),
  });
  if (!response || !response.ok) return false;
  const data = (await readJson(response)) as { ok?: boolean; database?: boolean } | null;
  return Boolean(data?.ok) && data?.database !== false;
}

/** Clear all saved bookmarks for this device on the server. */
export async function clearServerBookmarks(): Promise<boolean> {
  const response = await authorizedFetch('/api/bookmarks', { method: 'DELETE' });
  if (!response || !response.ok) return false;
  const data = (await readJson(response)) as { ok?: boolean; database?: boolean } | null;
  return Boolean(data?.ok) && data?.database !== false;
}
