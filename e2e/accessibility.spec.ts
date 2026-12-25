import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = [
  { path: '/', heading: /Brandora|museum/i },
  { path: '/explore', heading: /Explore|brands/i },
  { path: '/brand/apple', heading: /Apple/i },
  { path: '/saved', heading: /Bookmarks/i },
  { path: '/researcher', heading: /Ask the archive/i },
  { path: '/about', heading: /About|Brandora/i },
];

for (const entry of PAGES) {
  test(`accessibility: ${entry.path} has no serious or critical axe violations`, async ({ page }) => {
    await page.goto(entry.path);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const serious = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
    const summary = serious.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.slice(0, 4).map((node) => ({
        target: node.target.join(' '),
        why: node.failureSummary?.slice(0, 900),
      })),
    }));
    expect(summary).toEqual([]);
  });
}
