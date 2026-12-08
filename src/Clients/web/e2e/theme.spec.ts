import { expect, test } from '@playwright/test';

test.describe('theme switcher', () => {
  test('defaults to Obsidian Gold and exposes accessible controls', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');
    await expect(page.locator('.theme-switch[role="group"]')).toBeVisible();

    const dots = page.locator('.theme-dot');
    await expect(dots).toHaveCount(4);
    await expect(dots.nth(0)).toHaveAttribute('aria-pressed', 'true');
    for (let index = 1; index < 4; index += 1) {
      await expect(dots.nth(index)).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test('selects a theme and keeps it after reload', async ({ page }) => {
    await page.goto('/');

    const dots = page.locator('.theme-dot');
    await dots.nth(2).click(); // Midnight Sapphire
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sapphire');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sapphire');
  });
});
