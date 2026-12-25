import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test('stored bookmark text is escaped and never runs script', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  const payload = '<img src=x onerror="window.__brandoraXss = true"><script>window.__brandoraXss = true</script>';
  await page.addInitScript((title) => {
    window.localStorage.setItem(
      'brandora.prefs.v1',
      JSON.stringify({
        settings: { textScale: 'md', readMode: 'paper', easyRead: false },
        bookmarks: [
          {
            id: 'brand:apple',
            kind: 'brand',
            title,
            subtitle: 'Safe subtitle',
            path: '/brand/apple',
            savedAt: Date.now(),
          },
        ],
      }),
    );
  }, payload);

  await page.goto('/saved');
  const title = page.locator('.saved-item__title').first();
  await expect(title).toBeVisible();
  await expect(title).toHaveText(payload);
  await expect(page.locator('.saved-item img')).toHaveCount(0);
  const executed = await page.evaluate(() => Boolean((window as unknown as { __brandoraXss?: boolean }).__brandoraXss));
  expect(executed).toBe(false);
  expect(dialogs).toEqual([]);
});

test('the built browser bundle does not contain server keys or env names', () => {
  const assetsDir = path.resolve(process.cwd(), 'dist/assets');
  const scripts = readdirSync(assetsDir).filter((name) => name.endsWith('.js'));
  expect(scripts.length).toBeGreaterThan(0);
  const bundle = scripts.map((name) => readFileSync(path.join(assetsDir, name), 'utf8')).join('\n');
  for (const marker of ['SUPABASE_SERVICE_ROLE_KEY', 'GROQ_API_KEY', 'AI_API_KEY', 'ERROR_REPORT_WEBHOOK_URL', 'DEVICE_TOKEN_TTL_DAYS']) {
    expect(bundle).not.toContain(marker);
  }
});

test('responses send a restrictive Content Security Policy and security headers', async ({ request }) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);
  const headers = response.headers();
  const csp = headers['content-security-policy'] ?? '';
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src-elem 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ]) {
    expect(csp).toContain(directive);
  }
  expect(csp).not.toContain("'unsafe-eval'");
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
});

test('pages load under the CSP without violations and inline script is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as unknown as { __cspViolations: string[] };
    store.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      store.__cspViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });

  for (const route of ['/', '/brand/apple', '/researcher']) {
    await page.goto(route);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  const style = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(style).toBe('rgb(244, 239, 229)');

  const violationsBefore = await page.evaluate(
    () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
  );
  expect(violationsBefore).toEqual([]);

  const inlineRan = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const script = document.createElement('script');
        script.textContent = 'window.__brandoraCspInlineRan = true;';
        document.head.appendChild(script);
        setTimeout(() => resolve(Boolean((window as unknown as { __brandoraCspInlineRan?: boolean }).__brandoraCspInlineRan)), 100);
      }),
  );
  expect(inlineRan).toBe(false);
  const violationsAfter = await page.evaluate(
    () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
  );
  expect(violationsAfter).toEqual(['script-src-elem inline']);
});

test('unknown API route does not leak stack traces or server internals', async ({ request }) => {
  const response = await request.get('/api/does-not-exist');
  expect(response.status()).toBeLessThan(500);
  const body = await response.text();
  expect(body).not.toMatch(/node_modules|at\s+\w+\s+\(|stack/i);
});
