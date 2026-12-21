import { expect, test, type Page } from '@playwright/test';

/**
 * Notification center: the header bell, its unread counter and the drawer, all driven by the real
 * per-user alerts inbox. A fresh account proves the empty state and that the counter only appears
 * once the existing check pipeline has created genuine rows.
 */
async function registerAndSignIn(page: Page): Promise<string> {
  const email = `e2e-notify-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.com`;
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

test('anonymous visitors never see a notification bell', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-header')).toBeVisible();
  await expect(page.locator('.header-bell')).toHaveCount(0);
});

test('signed-in user gets a bell, counter and drawer from the real inbox', async ({ page }) => {
  await registerAndSignIn(page);

  const bell = page.locator('.header-bell');
  await expect(bell).toBeVisible();
  // A brand-new account has no notifications, so there is no counter to fabricate.
  await expect(page.locator('.header-bell-count')).toHaveCount(0);

  // Drawer opens and honestly reports the empty inbox.
  await bell.click();
  await expect(page.locator('.notif-panel')).toBeVisible();
  await expect(page.locator('.notif-state')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.notif-panel')).toHaveCount(0);

  // Create a matching rule and run the existing check so the inbox receives real rows.
  await page.goto('/alerts');
  await page.locator('.alerts-create input').first().fill('Everything');
  await page.locator('.alerts-create button[type="submit"]').click();
  // Wait for the rule to be persisted before checking, otherwise the check sees no rules.
  await expect(page.locator('.alerts-rules li').first()).toBeVisible();
  await page.locator('.section-heading button').click();
  await expect(page.locator('.notification-list li').first()).toBeVisible();

  // Opening the drawer re-syncs the inbox, so the counter reflects the new unread rows.
  await bell.click();
  const firstRow = page.locator('.notif-item').first();
  await expect(firstRow).toBeVisible();
  // Every row links straight to the real vehicle page.
  await expect(firstRow.locator('.notif-body')).toHaveAttribute('href', /\/vehicles\//);
  const count = page.locator('.header-bell-count');
  await expect(count).toBeVisible();

  // The unread tab keeps real rows and switching back to all preserves the inbox.
  await page.locator('.notif-tab').nth(1).click();
  await expect(page.locator('.notif-tab').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.notif-item').first()).toBeVisible();
  await page.locator('.notif-tab').nth(0).click();
  await expect(page.locator('.notif-tab').nth(0)).toHaveAttribute('aria-pressed', 'true');

  // "Mark all read" clears the counter.
  await page.locator('.notif-head button').click();
  await expect(count).toHaveCount(0);

  // With nothing unread the unread view reports its own empty state.
  await page.locator('.notif-tab').nth(1).click();
  await expect(page.locator('.notif-state')).toBeVisible();
});
