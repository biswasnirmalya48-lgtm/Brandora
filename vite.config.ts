import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const API_ENV_KEYS = [
  'GROQ_API_KEY',
  'AI_API_KEY',
  'AI_MODEL',
  'AI_BASE_URL',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'PUBLIC_SITE_URL',
  'DEVICE_TOKEN_TTL_DAYS',
  'DEVICE_TOKEN_GRACE_MINUTES',
  'DB_TIMEOUT_MS',
  'DB_RETRY_DELAY_MS',
  'AI_TIMEOUT_MS',
  'AI_RETRY_DELAY_MS',
  'AI_MAX_ATTEMPTS',
  'ERROR_REPORT_WEBHOOK_URL',
  'LOG_LEVEL',
];

/**
 * Runs the files in /api during local development, the same way Vercel runs them
 * in production. On Vercel this plugin does nothing.
 */
function devApi(): Plugin {
  return {
    name: 'brandora-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '';
        if (!rawUrl.startsWith('/api/')) {
          next();
          return;
        }
        void (async () => {
          const url = new URL(rawUrl, 'http://127.0.0.1');
          const route = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '');
          const root = path.resolve(server.config.root, 'api');
          const file = path.resolve(root, `${route}.ts`);
          const sendJson = (status: number, data: unknown) => {
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(data));
          };
          if (!route || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
            sendJson(404, { error: 'Not found' });
            return;
          }

          let body: unknown = undefined;
          try {
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(Buffer.from(chunk as Buffer));
            const raw = Buffer.concat(chunks).toString('utf8');
            if (raw) body = JSON.parse(raw);
          } catch {
            sendJson(400, { error: 'Invalid JSON body.' });
            return;
          }

          let statusCode = 200;
          let payload: unknown = undefined;
          const headers = new Map<string, string | number | readonly string[]>();
          const shim = {
            method: req.method,
            url: rawUrl,
            headers: req.headers,
            query: Object.fromEntries(url.searchParams.entries()),
            body,
            status(code: number) {
              statusCode = code;
              return shim;
            },
            setHeader(name: string, value: string | number | readonly string[]) {
              headers.set(name, value);
              return shim;
            },
            json(data: unknown) {
              payload = data;
              return shim;
            },
            send(data: unknown) {
              payload = data;
              return shim;
            },
            end(data?: unknown) {
              if (data !== undefined && payload === undefined) payload = data;
              return shim;
            },
          };

          try {
            const mod = (await server.ssrLoadModule(`/api/${route}.ts`)) as {
              default?: (request: unknown, response: unknown) => Promise<void> | void;
            };
            if (typeof mod.default !== 'function') {
              sendJson(500, { error: 'API route has no handler.' });
              return;
            }
            await mod.default(shim, shim);
            if (payload === undefined) {
              res.statusCode = 404;
              res.end();
              return;
            }
            res.statusCode = statusCode;
            for (const [name, value] of headers) res.setHeader(name, value);
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
          } catch (error) {
            console.error('[dev-api]', error);
            sendJson(500, { error: 'Server error.' });
          }
        })();
      });
    },
  };
}

/**
 * Reads the baseline security headers from vercel.json. The preview server sends
 * the same headers as production, so the E2E suite tests the real policy.
 */
function securityHeaders(): Record<string, string> {
  try {
    const config = JSON.parse(fs.readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const baseline = config.headers?.find((entry) => entry.source === '/(.*)')?.headers ?? [];
    return Object.fromEntries(baseline.map((header) => [header.key, header.value]));
  } catch {
    return {};
  }
}

export default defineConfig(({ mode }) => {
  // Make the server keys from `.env` visible to process.env for the local API routes.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of API_ENV_KEYS) {
    if (!process.env[key] && env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [react(), devApi()],
    server: { host: '127.0.0.1', port: 5173 },
    preview: { host: '127.0.0.1', port: 4173, headers: securityHeaders() },
  };
});
