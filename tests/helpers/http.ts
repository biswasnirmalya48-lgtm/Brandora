import type { VercelRequest, VercelResponse } from '@vercel/node';

export type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;

export interface MockRequestOptions {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface MockResponse {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

/** Run a Vercel-style handler with a small in-memory request and response. */
export async function invoke(handler: Handler, options: MockRequestOptions = {}): Promise<MockResponse> {
  const requestHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    if (value === undefined) continue;
    requestHeaders[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
  }

  const responseHeaders: Record<string, string> = {};
  const state = { status: 200, body: undefined as unknown };

  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(data: unknown) {
      state.body = data;
      return res;
    },
    send(data: unknown) {
      state.body = data;
      return res;
    },
    setHeader(name: string, value: string | number | readonly string[]) {
      responseHeaders[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value);
      return res;
    },
    end() {
      return res;
    },
  };

  const req = {
    method: options.method ?? 'GET',
    query: options.query ?? {},
    body: options.body,
    headers: requestHeaders,
  };

  await handler(req as unknown as VercelRequest, res as unknown as VercelResponse);
  return { status: state.status, body: state.body, headers: responseHeaders };
}

export function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}
