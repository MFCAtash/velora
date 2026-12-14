import { expect, test, type Page } from '@playwright/test';

async function registerAndSignIn(page: Page): Promise<string> {
  const email = `e2e-admin-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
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

test('admin console asks anonymous visitors to sign in', async ({ page }) => {
  await page.goto('/admin');
  const loginLink = page.locator('.admin-console .state-box a.button-primary');
  await expect(loginLink).toBeVisible();
  await expect(loginLink).toHaveAttribute('href', /\/login\?returnTo=%2Fadmin/);
  await expect(page.locator('.admin-kpis')).toHaveCount(0);
});

test('a customer account is refused and sees no operations data', async ({ page }) => {
  await registerAndSignIn(page);

  // The admin entry point is not offered to customers...
  await expect(page.locator('.account-chip a[href="/admin"]')).toHaveCount(0);

  // ...and the page itself refuses with an honest staff-only message.
  await page.goto('/admin');
  await expect(page.locator('.admin-console .state-box')).toBeVisible();
  await expect(page.locator('.admin-kpis')).toHaveCount(0);
  await expect(page.locator('.admin-table')).toHaveCount(0);
});
