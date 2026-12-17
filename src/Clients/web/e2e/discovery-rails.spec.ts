import { expect, test } from '@playwright/test';

test('similar rail suggests same-class vehicles with reference prices', async ({ page }) => {
  await page.goto('/vehicles/bmw-m5-g90-2026');
  await expect(page.locator('.detail-title')).toContainText('M5');

  // The rail sits at the foot of the page and loads once it approaches the viewport.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

  // First visit in a fresh context: no history yet, so only the similar rail exists.
  await expect(page.locator('.discovery-rail')).toHaveCount(1);

  const similar = page.locator('.discovery-rail').nth(0);
  await expect(similar.locator('.discovery-card-price').first()).toContainText('USD');
  // The vehicle being viewed is never suggested back to the visitor.
  await expect(similar.locator('a[href="/vehicles/bmw-m5-g90-2026"]')).toHaveCount(0);
});

test('recently viewed rail follows the visitor across the catalogue', async ({ page }) => {
  await page.goto('/vehicles/bmw-m3-competition-2026');
  await expect(page.locator('.detail-title')).toContainText('M3');

  await page.goto('/vehicles/bmw-m5-g90-2026');
  await expect(page.locator('.detail-title')).toContainText('M5');

  // Recently viewed renders immediately; the similar rail loads when scrolled near.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

  const rails = page.locator('.discovery-rail');
  await expect(rails).toHaveCount(2);

  // "Recently viewed" is the first rail and points back to the car we just left.
  const recent = rails.nth(0);
  await expect(recent.locator('a[href="/vehicles/bmw-m3-competition-2026"]')).toBeVisible();
  await expect(recent.locator('a[href="/vehicles/bmw-m5-g90-2026"]')).toHaveCount(0);
});
