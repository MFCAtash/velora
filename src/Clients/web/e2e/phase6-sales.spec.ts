import { expect, test } from '@playwright/test';

test('signed-in customer can request a purchase without card data', async ({ page }) => {
  const email = `e2e-sales-${Date.now()}@example.com`;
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
  await page.waitForURL(/\/garage/);

  await page.goto('/sales');
  await expect(page.locator('#sales-title')).toBeVisible();

  const purchaseForm = page.locator('.sales-grid form.auth-form').first();
  const vehicleSelect = purchaseForm.locator('select');
  await expect(vehicleSelect.locator('option').nth(1)).toBeAttached();
  await vehicleSelect.selectOption({ index: 1 });

  await purchaseForm.locator('input[type="text"]').fill('Ali Rezaei');
  await purchaseForm.locator('input[type="email"]').fill(email);
  await purchaseForm.locator('input[type="tel"]').fill('+989121234567');

  await purchaseForm.locator('textarea').fill('Contact me; no card number.');
  await purchaseForm.locator('button[type="submit"]').click();
  await expect(page.locator('.auth-success')).toBeVisible();
});

test('sales page asks anonymous users to sign in', async ({ page }) => {
  await page.goto('/sales');
  await expect(page.locator('a[href*="/login?returnTo=%2Fsales"]').first()).toBeVisible();
});
