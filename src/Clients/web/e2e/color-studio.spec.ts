import { expect, test } from '@playwright/test';

test('colour studio previews an approximate colour and records a wheel preference', async ({ page }) => {
  await page.goto('/vehicles/bmw-m5-g90-2026');

  const studio = page.locator('.studio');
  await expect(studio).toBeVisible();

  // Eight approximate colours plus an "original image" option; three wheel finishes.
  await expect(studio.locator('.studio-swatch')).toHaveCount(9);
  await expect(studio.locator('.studio-wheel')).toHaveCount(3);

  // The default view is the untouched published photo (no preview code in the badge).
  await expect(studio.locator('.studio-badge')).not.toContainText('#');

  // Picking a colour tints the image and shows a preview code.
  await studio.locator('.studio-swatch').nth(3).click();
  await expect(studio.locator('.studio-badge')).toContainText('#');
  await expect(studio.locator('.studio-stage img')).toHaveAttribute('style', /filter/);

  // The wheel choice is a preference marker only.
  const gold = studio.locator('.studio-wheel').nth(2);
  await gold.click();
  await expect(gold).toHaveAttribute('aria-pressed', 'true');

  // The honesty note stays visible.
  await expect(studio.locator('.studio-note')).toHaveCount(2);
});
