import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cleanDeviceId, isMethod, parseBody, sendError, single } from './_lib/http.js';
import { dbEnabled, listBookmarks, replaceBookmarks, type StoredBookmark } from './_lib/db.js';

interface BookmarksBody {
  deviceId?: unknown;
  bookmarks?: unknown;
}

const KINDS = new Set(['brand', 'story', 'founder']);
const MAX_ITEMS = 200;

function cleanBookmarks(value: unknown): StoredBookmark[] | null {
  if (!Array.isArray(value)) return null;
  const items: StoredBookmark[] = [];
  for (const raw of value.slice(0, MAX_ITEMS)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.trim().slice(0, 120) : '';
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
    const path = typeof item.path === 'string' && item.path.startsWith('/') ? item.path.slice(0, 300) : '';
    const kind = typeof item.kind === 'string' && KINDS.has(item.kind) ? item.kind : 'brand';
    if (!id || !title || !path) continue;
    items.push({
      id,
      kind,
      title,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim().slice(0, 240) : undefined,
      path,
      image: typeof item.image === 'string' ? item.image.slice(0, 300) : undefined,
      savedAt: typeof item.savedAt === 'number' && Number.isFinite(item.savedAt) ? Math.trunc(item.savedAt) : Date.now(),
    });
  }
  return items;
}

/**
 * GET  /api/bookmarks?deviceId=...  → saved items for this device
 * POST /api/bookmarks { deviceId, bookmarks } → replace the saved list for this device
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (isMethod(req, 'GET')) {
    const deviceId = cleanDeviceId(single(req.query.deviceId));
    if (!deviceId) {
      sendError(res, 400, 'A valid deviceId is required.');
      return;
    }
    if (!dbEnabled) {
      res.status(200).json({ items: [], database: false });
      return;
    }
    try {
      const items = await listBookmarks(deviceId);
      res.status(200).json({ items, database: true });
    } catch (error) {
      console.error('[bookmarks] load failed', error);
      sendError(res, 500, 'Could not load saved reading.');
    }
    return;
  }

  if (!isMethod(req, 'POST')) {
    sendError(res, 405, 'Method not allowed');
    return;
  }

  if (!dbEnabled) {
    res.status(200).json({ ok: true, saved: false, count: 0, database: false });
    return;
  }

  const body = parseBody<BookmarksBody>(req) ?? {};
  const deviceId = cleanDeviceId(body.deviceId);
  if (!deviceId) {
    sendError(res, 400, 'A valid deviceId is required.');
    return;
  }
  const items = cleanBookmarks(body.bookmarks);
  if (!items) {
    sendError(res, 400, 'bookmarks must be a list.');
    return;
  }

  try {
    const count = await replaceBookmarks(deviceId, items);
    res.status(200).json({ ok: true, saved: true, count, database: true });
  } catch (error) {
    console.error('[bookmarks] save failed', error);
    sendError(res, 500, 'Could not save your bookmarks.');
  }
}
