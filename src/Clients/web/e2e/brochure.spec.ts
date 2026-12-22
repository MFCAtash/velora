import { expect, test } from '@playwright/test';

test('brochure prints real vehicle data and shares the real page link', async ({ page }) => {
  // Stub the print dialog and window.open so the actions are observable.
  await page.addInitScript(() => {
    const target = window as unknown as { __printCount?: number; __opened?: string[] };
    target.__printCount = 0;
    target.__opened = [];
    window.print = () => {
      target.__printCount = (target.__printCount ?? 0) + 1;
    };
    window.open = (url?: string | URL) => {
      target.__opened?.push(String(url));
      return null;
    };
  });

  await page.goto('/vehicles/bmw-m5-g90-2026');

  const brochure = page.locator('.brochure');
  await expect(brochure).toBeVisible();
  await expect(brochure.locator('.brochure-paper-title')).toContainText('M5');
  // Three key specs plus the price row.
  await expect(brochure.locator('.brochure-paper-specs div')).toHaveCount(4);
  await expect(brochure.locator('.brochure-paper-price dd')).toContainText('USD');
  // The share link is the real vehicle URL, not a fabricated short link.
  await expect(brochure.locator('.brochure-link-box code')).toContainText('/vehicles/bmw-m5-g90-2026');

  // The PDF button marks the brochure sheet and drives the browser's print dialog (Save as PDF).
  await brochure.locator('.brochure-actions button.button-primary').click();
  const printCount = await page.evaluate(() => (window as unknown as { __printCount?: number }).__printCount);
  expect(printCount).toBe(1);
  await expect(page.locator('html')).toHaveAttribute('data-print-target', 'brochure');
  await expect(brochure.locator('.print-brand-head .print-brand-lockup')).toHaveAttribute('src', '/logo-mono.svg');
  await expect(brochure.locator('.print-watermark')).toHaveAttribute('src', '/velora-watermark.svg');

  // WhatsApp share opens the real share target with the page URL.
  await brochure.locator('.brochure-share-row button').first().click();
  const opened = await page.evaluate(() => (window as unknown as { __opened?: string[] }).__opened ?? []);
  expect(opened[0]).toContain('wa.me');
  expect(opened[0]).toContain('bmw-m5-g90-2026');
});

test('copy link reports the copy result honestly', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/vehicles/bmw-m5-g90-2026');

  const brochure = page.locator('.brochure');
  await expect(brochure).toBeVisible();
  // Copy button is the second action in the share row.
  await brochure.locator('.brochure-share-row button').nth(1).click();
  // A status message appears (copied or the manual-copy fallback), never silence.
  await expect(brochure.locator('.brochure-toast')).not.toHaveText('');
});
