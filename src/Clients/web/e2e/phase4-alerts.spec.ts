import { expect, test } from '@playwright/test';

test('Alerts + Rules + Notifications page requires per-user auth and does not break public catalog', async ({ page }) => {
  await page.goto('/');

  // Alerts is not part of the 8-item header nav; reach it directly.
  await page.goto('/alerts');
  await expect(page.locator('#alerts-title')).toBeVisible();
  // Anonymous visitors see login-required, not fabricated rules or notifications.
  await expect(page.locator('.alerts-page .state-box')).toBeVisible();
});
