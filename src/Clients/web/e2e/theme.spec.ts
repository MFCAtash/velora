import { expect, test } from '@playwright/test';

test.describe('theme switcher', () => {
  test('defaults to Obsidian Gold and exposes 19 palette options', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    const switcher = page.locator('.theme-switch');
    await expect(switcher).toBeVisible();
    await expect(switcher.locator('summary')).toBeVisible();

    await switcher.locator('summary').click();
    const options = switcher.locator('.theme-option');
    await expect(options).toHaveCount(19);
    await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
    for (let index = 1; index < 19; index += 1) {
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
});
