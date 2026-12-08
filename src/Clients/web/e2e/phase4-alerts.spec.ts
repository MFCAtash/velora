import { expect, test } from '@playwright/test';

test('Alerts + Rules + Notifications page requires per-user auth and does not break public catalog', async ({ page }) => {
  await page.goto('/');

  await page.locator('a[href="/alerts"]').click();
  await expect(page.locator('#alerts-title')).toBeVisible();
  // Anonymous visitors see login-required, not fabricated rules or notifications.
  await expect(page.locator('.alerts-page .state-box')).toBeVisible();
});
