import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { invoke } from '../helpers/http.js';
import { cleanToken, isSameOriginRequest } from '../../api/_lib/http.js';

const ROOT = path.resolve(__dirname, '../..');

function listFiles(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, extensions));
    else if (extensions.some((ext) => entry.endsWith(ext))) out.push(full);
  }
  return out;
}

describe('secret exposure review', () => {
  it('no server secret is read from browser source code', () => {
    const files = listFiles(path.join(ROOT, 'src'), ['.ts', '.tsx']);
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (/SUPABASE_SERVICE_ROLE_KEY|GROQ_API_KEY|AI_API_KEY|import\.meta\.env|process\.env/.test(text)) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('Vite config exposes only server keys to the local API, never through define', () => {
    const config = readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(config).not.toMatch(/define\s*:/);
    expect(config).not.toMatch(/SUPABASE_ANON_KEY/);
    for (const key of ['SUPABASE_SERVICE_ROLE_KEY', 'GROQ_API_KEY', 'ERROR_REPORT_WEBHOOK_URL']) {
      expect(config).toContain(key);
    }
  });

  it('.env.example contains only empty placeholders and no secrets', () => {
    const text = readFileSync(path.join(ROOT, '.env.example'), 'utf8');
    const values = text
      .split('\n')
      .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
      .map((line) => line.split('=').slice(1).join('=').trim());
    expect(values.length).toBeGreaterThan(3);
    expect(values.every((value) => value === '')).toBe(true);
    expect(text).not.toMatch(/SUPABASE_ANON_KEY=/);
  });

  it('vercel.json sets safe response headers for every path', () => {
    const config = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const headers = config.headers?.find((entry) => entry.source === '/(.*)')?.headers ?? [];
    const keys = headers.map((header) => header.key.toLowerCase());
    expect(keys).toContain('x-content-type-options');
    expect(keys).toContain('x-frame-options');
    expect(keys).toContain('referrer-policy');
    expect(keys).toContain('permissions-policy');
    expect(keys).toContain('strict-transport-security');
  });

  it('API responses carry no permissive CORS headers', async () => {
    const statusHandler = (await import('../../api/status.js')).default;
    const res = await invoke(statusHandler, { method: 'GET', headers: { origin: 'https://evil.example', host: 'brandora.example' } });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('database security invariants', () => {
  const migrations = listFiles(path.join(ROOT, 'supabase/migrations'), ['.sql'])
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  const schema = readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8');

  it('enables row level security on every data table', () => {
    for (const table of ['devices', 'bookmarks', 'research_queries', 'rate_limits']) {
      expect(migrations).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
  });

  it('revokes public/anon access and restricts functions to service_role', () => {
    for (const fn of ['revoke_device', 'rotate_device_token', 'purge_inactive_devices', 'check_rate_limit']) {
      expect(migrations).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}\\(`));
    }
    expect(migrations).not.toMatch(/GRANT .* TO (anon|authenticated)/i);
    expect(migrations).toContain('SECURITY DEFINER');
    expect(migrations).toContain('SET search_path = public');
  });

  it('has matching versioned migration functions in the fresh-install schema', () => {
    for (const fn of ['rotate_device_token', 'revoke_device', 'purge_inactive_devices', 'check_rate_limit']) {
      expect(schema).toContain(`FUNCTION public.${fn}`);
      expect(migrations).toContain(`FUNCTION public.${fn}`);
    }
  });
});

describe('injection safety on API inputs', () => {
  it('rejects a token with appended JSON, quotes or spaces', () => {
    expect(cleanToken('a'.repeat(43) + '"}')).toBeNull();
    expect(cleanToken('a'.repeat(43) + ' b')).toBeNull();
    expect(cleanToken('a'.repeat(5000))).toBeNull();
    expect(cleanToken('a'.repeat(43))).toBe('a'.repeat(43));
  });

  it('treats a mismatched Origin as cross-origin regardless of casing or port', () => {
    const req = (origin: string) => ({ headers: { origin, host: 'brandora.example' } }) as never;
    expect(isSameOriginRequest(req('https://brandora.example'))).toBe(true);
    expect(isSameOriginRequest(req('https://BRANDORA.example'))).toBe(true);
    expect(isSameOriginRequest(req('http://brandora.example'))).toBe(true);
    expect(isSameOriginRequest(req('https://brandora.example:8443'))).toBe(false);
    expect(isSameOriginRequest(req('https://evil.example'))).toBe(false);
    expect(isSameOriginRequest(req('null'))).toBe(false);
    expect(isSameOriginRequest({ headers: {} } as never)).toBe(true);
  });

  it('does not let a cross-origin request write bookmarks when the database is off', async () => {
    const { default: bookmarksHandler } = await import('../../api/bookmarks.js');
    const res = await invoke(bookmarksHandler, {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'brandora.example' },
      body: { bookmarks: [] },
    });
    expect(res.status).toBe(403);
  });
});
