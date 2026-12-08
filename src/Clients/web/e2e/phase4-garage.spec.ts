import { expect, test } from '@playwright/test';

test('Garage + per-user saved search page requires authentication without breaking public catalog', async ({ page }) => {
  await page.goto('/');

  await page.locator('a[href="/garage"]').click();
  await expect(page.locator('#garage-title')).toBeVisible();
  // Anonymous visitors get a login-required state, not a fake per-user garage.
  await expect(page.locator('.garage-page .state-box')).toBeVisible();
});
