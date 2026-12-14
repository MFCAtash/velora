import { expect, test, type Page } from '@playwright/test';

async function registerAndSignIn(page: Page): Promise<string> {
  const email = `e2e-orders-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
  const password = 'Sup3rSecret!Pass';

  await page.goto('/register');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').nth(0).fill(password);
  await page.locator('input[type="password"]').nth(1).fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();

  await expect(page.locator('.auth-success')).toBeVisible();
  await page.locator('.auth-card a.button-primary').click();

  await page.waitForURL(/\/login/);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();

  await expect(page.locator('.account-email')).toHaveText(email);
  return email;
}

test('order tracking asks anonymous visitors to sign in', async ({ page }) => {
  await page.goto('/orders');
  const loginLink = page.locator('.order-track-page .state-box a.button-primary');
  await expect(loginLink).toBeVisible();
  await expect(loginLink).toHaveAttribute('href', /\/login\?returnTo=%2Forders/);
});

test('a signed-in account with no orders sees an honest empty state', async ({ page }) => {
  await registerAndSignIn(page);

  // The account chip links to the tracking page.
  await page.locator('.account-chip a[href="/orders"]').click();
  await page.waitForURL(/\/orders/);
  await expect(page.locator('#order-track-title')).toBeVisible();

  // A fresh account has no orders: the page shows the empty state, never a fabricated timeline.
  await expect(page.locator('.order-track-page .state-box')).toBeVisible();
  await expect(page.locator('.order-track-page .state-box a[href="/catalog"]')).toBeVisible();
  await expect(page.locator('.order-card')).toHaveCount(0);
  await expect(page.locator('.track-steps')).toHaveCount(0);
});
