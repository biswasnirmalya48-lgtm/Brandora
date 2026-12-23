import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Send a small JSON error response. */
export function sendError(res: VercelResponse, status: number, message: string): void {
  res.status(status).json({ error: message });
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

/** Anonymous device ids come from the browser. Accept a short, safe token only. */
export function cleanDeviceId(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(value) ? value : null;
}

export function isMethod(req: VercelRequest, method: string): boolean {
  return (req.method ?? '').toUpperCase() === method.toUpperCase();
}
