import { expect, test } from '@playwright/test';

const THEME_COUNT = 23;

test.describe('theme switcher', () => {
  test('defaults to Obsidian Gold and exposes 23 palette options', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    const switcher = page.locator('.theme-switch');
    await expect(switcher).toBeVisible();
    await expect(switcher.locator('summary')).toBeVisible();

    await switcher.locator('summary').click();
    const options = switcher.locator('.theme-option');
    await expect(options).toHaveCount(THEME_COUNT);
    await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
    for (let index = 1; index < THEME_COUNT; index += 1) {
      await expect(options.nth(index)).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test('selects a theme and keeps it after reload', async ({ page }) => {
    await page.goto('/');

    await page.locator('.theme-switch summary').click();
    await page.locator('.theme-option').nth(14).click(); // Solar Amber (luminous set)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'solar');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'solar');
  });

  test('previews a palette on hover and restores the saved choice on leave', async ({ page }) => {
    await page.goto('/');
    await page.locator('.theme-switch summary').click();

    const velvet = page.locator('[data-theme-option="velvet"]');
    await velvet.hover();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');

    // Leaving the option restores the persisted palette without saving the preview.
    await page.locator('h1').first().hover();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');
  });
});

test.describe('display preferences', () => {
  test('stores light intensity and keeps it after reload', async ({ page }) => {
    await page.goto('/');
    await page.locator('.pref-panel summary').click();
    await page.locator('[data-light-option="soft"]').click();

    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
  });

  test('automatic theme follows the local hour and an explicit choice exits auto mode', async ({ page }) => {
    await page.goto('/');
    const hour = await page.evaluate(() => new Date().getHours());
    const expected = hour >= 7 && hour < 19 ? 'solar' : 'sapphire';

    await page.locator('.pref-panel summary').click();
    const autoToggle = page.locator('.pref-toggle');
    await expect(autoToggle).toHaveAttribute('aria-checked', 'false');
    await autoToggle.click();
    await expect(autoToggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-theme', expected);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', expected);

    // A manual palette choice is persisted and turns the automatic rule off.
    await page.locator('.theme-switch summary').click();
    await page.locator('[data-theme-option="velvet"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');
    await page.locator('.pref-panel summary').click();
    await expect(page.locator('.pref-toggle')).toHaveAttribute('aria-checked', 'false');
  });

  test('display currency converts indicatively and persists without changing the source amount', async ({ page }) => {
    await page.goto('/listings/lst_bmw-m5-g90-2026');
    const price = page.locator('.listing-price strong .money-text');
    await expect(price).toContainText('USD');
    await expect(price).not.toHaveAttribute('data-approximate', 'true');

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-currency-option="EUR"]').click();

    await expect(price).toHaveAttribute('data-approximate', 'true');
    await expect(price).toContainText('~');
    await expect(price).toContainText('EUR');

    await page.reload();
    await page.locator('.pref-panel summary').click();
    await expect(page.locator('[data-currency-option="EUR"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.listing-price strong .money-text')).toContainText('EUR');
  });
});
