import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateDevice, sendAuthFailure } from './_lib/auth.js';
import {
  clientIp,
  isMethod,
  methodNotAllowed,
  parseObjectBody,
  rejectCrossOrigin,
  rejectTooLarge,
  sendError,
} from './_lib/http.js';
import {
  dbEnabled,
  deleteBookmarks,
  listBookmarks,
  replaceBookmarks,
  type StoredBookmark,
} from './_lib/db.js';
import { withObservability } from './_lib/observability.js';
import { RATE_RULES, enforceRateLimit, sendRateLimited } from './_lib/rateLimit.js';

interface BookmarksBody {
  bookmarks?: unknown;
}

const KINDS = new Set(['brand', 'story', 'founder']);
const MAX_ITEMS = 200;
const ID_PATTERN = /^[A-Za-z0-9._:-]{1,120}$/;

function cleanPath(value: unknown): string {
  if (typeof value !== 'string') return '';
  const path = value.trim();
  if (path.length < 1 || path.length > 300) return '';
  if (!/^\/[A-Za-z0-9/_.\-#]*$/.test(path)) return '';
  if (path.startsWith('//') || path.includes('..')) return '';
  return path;
}

function cleanBookmarks(value: unknown): StoredBookmark[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_ITEMS) return null;
  const items: StoredBookmark[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
    const path = cleanPath(item.path);
    const kind = typeof item.kind === 'string' && KINDS.has(item.kind) ? item.kind : 'brand';
    if (!ID_PATTERN.test(id) || !title || !path) continue;
    items.push({
      id,
      kind,
      title,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim().slice(0, 240) : undefined,
      path,
      image:
        typeof item.image === 'string' && /^[A-Za-z0-9._:-]{1,120}$/.test(item.image.trim())
          ? item.image.trim()
          : undefined,
      savedAt:
        typeof item.savedAt === 'number' && Number.isFinite(item.savedAt) && item.savedAt > 0
          ? Math.min(Math.trunc(item.savedAt), 8_640_000_000_000_000)
          : Date.now(),
    });
  }
  return items;
}

/** Check the distributed IP limit and the distributed per-device limit. */
async function overLimit(req: VercelRequest, deviceId: string, res: VercelResponse): Promise<boolean> {
  const ipDecision = await enforceRateLimit(RATE_RULES.bookmarksIp, `ip:${clientIp(req)}`);
  if (!ipDecision.allowed) {
    sendRateLimited(res, ipDecision, 'Too many requests. Please wait and try again.');
    return true;
  }
  const deviceDecision = await enforceRateLimit(RATE_RULES.bookmarksDevice, `device:${deviceId}`);
  if (!deviceDecision.allowed) {
    sendRateLimited(res, deviceDecision, 'Too many requests. Please wait and try again.');
    return true;
  }
  return false;
}

/**
 * Saved reading for the browser that owns the bearer token.
 *
 * GET    /api/bookmarks              → saved items for the authenticated device
 * POST   /api/bookmarks { bookmarks } → replace the saved list for the authenticated device
 * DELETE /api/bookmarks              → clear the saved list for the authenticated device
 *
 * The device id comes only from the token. A deviceId in a query string or body
 * is ignored, so one browser cannot read or change another browser's list.
 */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'GET') && !isMethod(req, 'POST') && !isMethod(req, 'DELETE')) {
    methodNotAllowed(res, ['GET', 'POST', 'DELETE']);
    return;
  }
  if (!isMethod(req, 'GET')) {
    if (rejectCrossOrigin(req, res)) return;
    if (rejectTooLarge(req, res)) return;
  }

  // Without a database nothing is stored, so there is nothing to protect.
  if (!dbEnabled) {
    if (isMethod(req, 'GET')) {
      res.status(200).json({ items: [], database: false });
      return;
    }
    if (isMethod(req, 'DELETE')) {
      res.status(200).json({ ok: true, cleared: 0, database: false });
      return;
    }
    res.status(200).json({ ok: true, saved: false, count: 0, database: false });
    return;
  }

  const auth = await authenticateDevice(req);
  if (!auth.ok) {
    sendAuthFailure(res, auth);
    return;
  }
  const deviceId = auth.deviceId;

  if (isMethod(req, 'GET')) {
    const items = await listBookmarks(deviceId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ items, database: true });
    return;
  }

  if (await overLimit(req, deviceId, res)) return;

  if (isMethod(req, 'DELETE')) {
    const cleared = await deleteBookmarks(deviceId);
    res.status(200).json({ ok: true, cleared, database: true });
    return;
  }

  const body = parseObjectBody<BookmarksBody>(req);
  const items = cleanBookmarks(body.bookmarks);
  if (!items) {
    sendError(res, 400, `bookmarks must be a list of at most ${MAX_ITEMS} items.`);
    return;
  }

  const count = await replaceBookmarks(deviceId, items);
  res.status(200).json({ ok: true, saved: true, count, database: true });
}

export default withObservability('bookmarks', handler);
