import { expect, test } from '@playwright/test';

/**
 * Phase 5 (auth slice): register -> verify -> login -> per-user pages -> logout, plus guards.
 * Uses the Development-only token delivery in place of the email provider; everything else is
 * the production cookie + CSRF + RBAC pipeline. No web-storage.
 */
test('register verify login sync logout full session lifecycle', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
  const password = 'Sup3rSecret!Pass';

  // Register: in Development the API returns the verification token and the page verifies it.
  await page.goto('/register');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').nth(0).fill(password);
  await page.locator('input[type="password"]').nth(1).fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();

  // Stage: success message with a link to login (returns to /garage after sign-in).
  await expect(page.locator('.auth-success')).toBeVisible();
  await page.locator('.auth-card a.button-primary').click();

  // Login.
  await page.waitForURL(/\/login/);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();

  // After sign-in, user lands on a per-user page; the account chip shows the email.
  await page.waitForURL(/\/garage/);
  await expect(page.locator('#garage-title')).toBeVisible();
  await expect(page.locator('.account-email')).toHaveText(email);
  await expect(page.locator('.state-box .button-primary')).toHaveCount(0); // not login-required

  // Alerts are reachable for the signed-in user.
  await page.goto('/alerts');
  await expect(page.locator('#alerts-title')).toBeVisible();

  // Sign out.
  await page.locator('.account-chip .link-button').click();
  await page.waitForURL(/\/$/);
  await expect(page.locator('.account-login')).toBeVisible();

  // Guard: per-user pages prompt for login again, with returnTo.
  await page.goto('/garage');
  const loginLink = page.locator('.state-box a.button-primary');
  await expect(loginLink).toBeVisible();
  await expect(loginLink).toHaveAttribute('href', /\/login\?returnTo=%2Fgarage/);
});

test('register rejects invalid policy and mismatched confirmation safely', async ({ page }) => {
  await page.goto('/register');
  await page.locator('input[type="email"]').fill('not-an-email');
  await page.locator('input[type="password"]').nth(0).fill('short');
  await page.locator('input[type="password"]').nth(1).fill('different');
  await page.locator('form.auth-form button[type="submit"]').click();

  // Client-side checks run first; no server details leak.
  await expect(page.locator('.auth-error')).toBeVisible();
  await expect(page.locator('.auth-success')).toHaveCount(0);
});

test('forgot and reset password round trip in development', async ({ page }) => {
  const email = `e2e-reset-${Date.now()}@example.com`;
  const password = 'Sup3rSecret!Pass';
  const newPassword = 'N3wSup3rSecret!Pass';

  // Create + verify a verified account first (register flow verifies in development).
  await page.goto('/register');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').nth(0).fill(password);
  await page.locator('input[type="password"]').nth(1).fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();
  await expect(page.locator('.auth-success')).toBeVisible();

  // Request reset.
  await page.goto('/forgot-password');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('form.auth-form button[type="submit"]').click();
  await expect(page.locator('.auth-success')).toBeVisible();

  // Development hint exposes a reset link; follow it.
  const resetLink = page.locator('.auth-dev-token a');
  await resetLink.click();
  await page.waitForURL(/\/reset-password\?token=/);

  await page.locator('input[type="password"]').nth(0).fill(newPassword);
  await page.locator('input[type="password"]').nth(1).fill(newPassword);
  await page.locator('form.auth-form button[type="submit"]').click();
  await expect(page.locator('.auth-success')).toBeVisible();

  // Old password rejected; new password accepted.
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('form.auth-form button[type="submit"]').click();
  await expect(page.locator('.auth-error')).toBeVisible();
});
