import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BASE_URL, applyFixedTheme, waitForStablePage } from './support';

/**
 * Phase 2 account self-service quality coverage against MSW fixtures:
 * - anonymous visitors get an honest sign-in prompt;
 * - profile, password (mismatch + success), sessions, export and MFA state work through the
 *   real forms without hiding errors or faking server persistence;
 * - no serious/critical axe violations on the account page.
 */

async function signInAsMockStaff(context: import('@playwright/test').BrowserContext): Promise<void> {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
}

test.describe('Phase 2 account self-service', () => {
  test('anonymous visitor sees sign-in prompt instead of account data', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/account');
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Sign in' })).toBeVisible();
    await expect(page.locator('#account-display-name')).toHaveCount(0);
  });

  test('signed-in user can update profile, change password, inspect sessions, export data and see MFA state', async ({
    page,
    context
  }) => {
    await signInAsMockStaff(context);
    await applyFixedTheme(page);
    await page.goto('/en/account');
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await expect(page.locator('#main-content').getByText('Email: staff@velora.test')).toBeVisible();
    await expect(page.getByText('Two-factor authentication is enabled.')).toBeVisible();

    // Profile form.
    await page.locator('#account-display-name').fill('New Display Name');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.locator('.auth-success[role="status"]').filter({ hasText: 'Profile saved.' })).toBeVisible();

    // Password mismatch is reported inline without submitting.
    await page.locator('#account-current-password').fill('CurrentSecret!123');
    await page.locator('#account-new-password').fill('NewSecret!12345');
    await page.locator('#account-confirm-password').fill('DifferentSecret!123');
    await page.locator('form.auth-form').filter({ hasText: 'Change password' }).getByRole('button', { name: 'Change password' }).click();
    await expect(page.locator('.auth-error[role="alert"]').filter({ hasText: 'The passwords do not match.' })).toBeVisible();

    // Matching passwords succeed through the API contract.
    await page.locator('#account-confirm-password').fill('NewSecret!12345');
    await page.locator('form.auth-form').filter({ hasText: 'Change password' }).getByRole('button', { name: 'Change password' }).click();
    await expect(
      page.locator('.auth-success[role="status"]').filter({ hasText: 'Password changed; please sign in again.' })
    ).toBeVisible();

    // Sessions list and revoke request (the mock keeps the row, so assert the request fired).
    await expect(page.locator('.saved-list li')).toHaveCount(2);
    const revoke = page.waitForRequest(
      (request) =>
        request.method() === 'DELETE' &&
        request.url().endsWith('/api/v1/auth/me/sessions/00000000-0000-0000-0000-0000000000bb')
    );
    await page
      .locator('.saved-list li')
      .filter({ hasText: 'mobile' })
      .getByRole('button', { name: 'Revoke session' })
      .click();
    await revoke;

    // Data export reports success honestly after producing the download.
    await page.getByRole('button', { name: 'Export my data' }).click();
    await expect(page.locator('.auth-success[role="status"]').filter({ hasText: 'Export file downloaded.' })).toBeVisible();

    const axe = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });
});
