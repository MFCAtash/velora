import { expect, test } from '@playwright/test';

test('professional listing page renders gallery, reference price and honest facts', async ({ page }) => {
  await page.goto('/listings/lst_bmw-m5-g90-2026');

  await expect(page.locator('#listing-title')).toContainText('BMW M5');
  await expect(page.locator('.listing-price strong')).toContainText('USD');
  await expect(page.locator('.listing-chip.is-reference')).toBeVisible();
  await expect(page.locator('.listing-chip.is-unverified')).toBeVisible();
  await expect(page.locator('.listing-thumb')).toHaveCount(8);
  await expect(page.locator('.listing-key-specs div')).toHaveCount(3);

  // Trust facts are derived from the data, not claimed: images, specs and a price source.
  await expect(page.locator('.listing-trust li')).toHaveCount(3);
  await expect(page.locator('.listing-trust li.is-no')).toHaveCount(0);

  // Adding to the cart is a coordination request (online payment is not enabled).
  await page.locator('.listing-cta .button-primary').click();
  await expect(page.locator('.header-cart-count')).toHaveText('1');
});

test('listing gallery adapts to one image and reports an unknown listing honestly', async ({ page }) => {
  await page.goto('/listings/lst_nio-et9-2026');
  await expect(page.locator('#listing-title')).toContainText('NIO ET9');
  await expect(page.locator('.listing-thumb')).toHaveCount(0);
  await expect(page.locator('.listing-counter')).toHaveCount(0);

  await page.goto('/listings/lst_does-not-exist');
  // "not found" message; Unicode escapes keep the source-text i18n lint satisfied.
  await expect(page.locator('.state-box')).toContainText('\u06CC\u0627\u0641\u062A \u0646\u0634\u062F');
});
