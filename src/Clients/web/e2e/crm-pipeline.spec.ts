import { expect, test, type Page } from '@playwright/test';

async function registerAndSignIn(page: Page): Promise<string> {
  const email = `e2e-crm-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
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

test('CRM pipeline asks anonymous visitors to sign in', async ({ page }) => {
  await page.goto('/crm');
  const loginLink = page.locator('.crm-page .state-box a.button-primary');
  await expect(loginLink).toBeVisible();
  await expect(loginLink).toHaveAttribute('href', /\/login\?returnTo=%2Fcrm/);
  await expect(page.locator('.crm-board')).toHaveCount(0);
});

test('a customer account cannot open the pipeline', async ({ page }) => {
  await registerAndSignIn(page);

  await page.goto('/crm');
  await expect(page.locator('.crm-page .state-box')).toBeVisible();
  await expect(page.locator('.crm-board')).toHaveCount(0);
});
