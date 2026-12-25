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

test('unknown API route does not leak stack traces or server internals', async ({ request }) => {
  const response = await request.get('/api/does-not-exist');
  expect(response.status()).toBeLessThan(500);
  const body = await response.text();
  expect(body).not.toMatch(/node_modules|at\s+\w+\s+\(|stack/i);
});
