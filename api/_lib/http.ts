import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Maximum accepted JSON body size for mutations. */
export const MAX_BODY_BYTES = 64 * 1024;

/** Send a small JSON error response. */
export function sendError(res: VercelResponse, status: number, message: string): void {
  res.status(status).json({ error: message });
}

/** Send a JSON response that must never be cached. */
export function sendNoStore(res: VercelResponse, status: number, data: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

/** Read a single value from the query string. */
export function single(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

/** Read a JSON body. Vercel parses JSON bodies; a string body is parsed here as a fallback. */
export function parseBody<T>(req: VercelRequest): T | null {
  const raw: unknown = req.body;
  if (raw == null) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') return raw as T;
  return null;
}

/** Read a plain object body. Arrays and other values become an empty object. */
export function parseObjectBody<T extends object>(req: VercelRequest): Partial<T> {
  const body = parseBody<unknown>(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  return body as Partial<T>;
}

/** True when the request body or declared Content-Length is too large. */
export function bodyTooLarge(req: VercelRequest): boolean {
  const contentLength = req.headers['content-length'];
  const rawLength = Array.isArray(contentLength) ? contentLength[0] : contentLength;
  if (typeof rawLength === 'string' && rawLength.trim() !== '') {
    const length = Number(rawLength);
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) return true;
  }
  const raw: unknown = req.body;
  if (typeof raw === 'string') {
    try {
      return Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES;
    } catch {
      return true;
    }
  }
  if (raw != null && typeof raw === 'object') {
    try {
      return Buffer.byteLength(JSON.stringify(raw), 'utf8') > MAX_BODY_BYTES;
    } catch {
      return true;
    }
  }
  return false;
}

/** Reject an oversized request with 413. Returns true when it was rejected. */
export function rejectTooLarge(req: VercelRequest, res: VercelResponse): boolean {
  if (!bodyTooLarge(req)) return false;
  res.setHeader('Cache-Control', 'no-store');
  sendError(res, 413, 'Request body is too large.');
  return true;
}

/**
 * Browser requests to a mutating route must come from the same site. Requests
 * without an Origin header (server-to-server tools, curl) are allowed because
 * they cannot ride on a visitor's browser credentials. The API sets no CORS
 * headers, so another site cannot read responses either.
 */
export function isSameOriginRequest(req: VercelRequest): boolean {
  const origin = req.headers['origin'];
  const rawOrigin = Array.isArray(origin) ? origin[0] : origin;
  if (!rawOrigin) return true;
  const hostHeader = req.headers['x-forwarded-host'] ?? req.headers['host'];
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const host = typeof rawHost === 'string' ? rawHost.split(',')[0].trim().toLowerCase() : '';
  if (!host) return false;
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return parsed.host.toLowerCase() === host;
  } catch {
    return false;
  }
}

/** Reject cross-origin mutations with 403. Returns true when it was rejected. */
export function rejectCrossOrigin(req: VercelRequest, res: VercelResponse): boolean {
  if (isSameOriginRequest(req)) return false;
  res.setHeader('Cache-Control', 'no-store');
  sendError(res, 403, 'Cross-origin requests are not allowed.');
  return true;
}

/** Read the bearer token from the Authorization header. */
export function readBearerToken(req: VercelRequest): string | null {
  const header = req.headers['authorization'];
  const raw = Array.isArray(header) ? header[0] : header;
  if (typeof raw !== 'string') return null;
  const match = /^Bearer\s+(\S+)$/i.exec(raw.trim());
  return match ? match[1] : null;
}

/**
 * Read the client IP. Vercel sets `x-real-ip` and `x-vercel-forwarded-for` at the
 * edge. `x-forwarded-for` is the fallback for local development and tests.
 */
export function clientIp(req: VercelRequest): string {
  const candidates = ['x-real-ip', 'x-vercel-forwarded-for', 'x-forwarded-for'];
  for (const name of candidates) {
    const header = req.headers[name];
    const raw = Array.isArray(header) ? header[0] : header;
    const value = raw?.split(',')[0]?.trim();
    if (value) return value;
  }
  return 'unknown';
}

/** A valid device id is a server-issued UUID. Old client-chosen ids are not accepted. */
export function cleanDeviceId(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : null;
}

/** Hash-like opaque token from the browser. It is checked against a stored hash on the server. */
export function cleanToken(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value) ? value : null;
}

export function isMethod(req: VercelRequest, method: string): boolean {
  return (req.method ?? '').toUpperCase() === method.toUpperCase();
}

/** Reject unsupported methods with a 405 and an Allow header. */
export function methodNotAllowed(res: VercelResponse, allowed: string[]): void {
  res.setHeader('Allow', allowed.join(', '));
  sendError(res, 405, `Method not allowed. Use ${allowed.join(' or ')}.`);
}
