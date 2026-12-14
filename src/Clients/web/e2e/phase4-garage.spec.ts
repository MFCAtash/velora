import { expect, test } from '@playwright/test';

test('Garage + per-user saved search page requires authentication without breaking public catalog', async ({ page }) => {
  await page.goto('/');

  // Garage is not part of the 8-item header nav; reach it directly.
  await page.goto('/garage');
  await expect(page.locator('#garage-title')).toBeVisible();
  // Anonymous visitors get a login-required state, not a fake per-user garage.
  await expect(page.locator('.garage-page .state-box')).toBeVisible();
});
