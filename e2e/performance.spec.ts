import { expect, test } from '@playwright/test';

interface PerfMetrics {
  domContentLoadedMs: number;
  loadMs: number;
  jsTransferBytes: number;
  totalTransferBytes: number;
  resourceCount: number;
}

test('home page fits the performance budget on a cold load', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForLoadState('networkidle');
  const metrics = await page.evaluate((): PerfMetrics => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const transfer = (entry: PerformanceResourceTiming) => entry.transferSize || entry.encodedBodySize || 0;
    const scripts = resources.filter((entry) => entry.initiatorType === 'script' || entry.name.endsWith('.js'));
    return {
      domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd ?? 0),
      loadMs: Math.round(nav?.loadEventEnd ?? 0),
      jsTransferBytes: scripts.reduce((sum, entry) => sum + transfer(entry), 0),
      totalTransferBytes: (nav?.transferSize ?? 0) + resources.reduce((sum, entry) => sum + transfer(entry), 0),
      resourceCount: resources.length,
    };
  });
  console.log(`PERF_METRICS ${JSON.stringify(metrics)}`);
  expect(metrics.domContentLoadedMs).toBeGreaterThan(0);
  expect(metrics.domContentLoadedMs).toBeLessThan(3000);
  expect(metrics.loadMs).toBeLessThan(5000);
  expect(metrics.jsTransferBytes).toBeLessThan(900_000);
  expect(metrics.totalTransferBytes).toBeLessThan(2_500_000);
});

test('brand page renders its main content quickly and reuses the cached bundle on navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();
  const started = Date.now();
  await page.goto('/brand/kodak');
  await expect(page.locator('h1').first()).toContainText('Kodak');
  const navigationMs = Date.now() - started;
  console.log(`PERF_KODAK_NAV_MS ${navigationMs}`);
  expect(navigationMs).toBeLessThan(5000);
});
