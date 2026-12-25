import { expect, test } from '@playwright/test';

test.describe('Brandora journeys', () => {
  test('home page loads and the brand archive is reachable', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Brandora/);
    await expect(page.locator('h1').first()).toBeVisible();

    await page.goto('/explore');
    const apple = page.locator('a.stretched[href="/brand/apple"]').first();
    await expect(apple).toBeVisible();
    await apple.click();
    await expect(page).toHaveURL(/\/brand\/apple$/);
    await expect(page.locator('h1').first()).toContainText('Apple');
  });

  test('save a bookmark, see it on the saved page, then remove it', async ({ page }) => {
    await page.goto('/saved');
    await expect(page.getByText('Nothing saved yet')).toBeVisible();

    await page.goto('/brand/apple');
    const saveButton = page.locator('button.bookmark-btn').first();
    await expect(saveButton).toBeVisible();
    await saveButton.click();
    await expect(page.locator('button.bookmark-btn.is-saved').first()).toBeVisible();

    await page.goto('/saved');
    await expect(page.getByText('1 saved item')).toBeVisible();
    await expect(page.locator('.saved-item__title').first()).toContainText('Apple');

    await page.reload();
    await expect(page.locator('.saved-item__title').first()).toContainText('Apple');

    await page.locator('.saved-item__remove').first().click();
    await expect(page.getByText('Nothing saved yet')).toBeVisible();
  });

  test('the Researcher answers a suggested question from the archive', async ({ page }) => {
    await page.goto('/researcher');
    const suggestion = page.locator('button.research-suggestion').first();
    await expect(suggestion).toBeVisible();
    await suggestion.click();

    const letter = page.locator('article.research-letter').first();
    await expect(letter).toBeVisible({ timeout: 15_000 });
    await expect(letter.locator('.research-letter__title')).not.toBeEmpty();
    await expect(letter.locator('.research-facts li').first()).toBeVisible();
  });

  test('an unknown address shows the not-found page', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByText('This shelf is empty')).toBeVisible();
  });
});
