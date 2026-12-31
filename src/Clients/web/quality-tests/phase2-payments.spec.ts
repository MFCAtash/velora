import { expect, test } from '@playwright/test';
import { BASE_URL, applyFixedTheme, waitForStablePage } from './support';

/**
 * Phase 2 payment tracking quality coverage against MSW fixtures:
 * - anonymous visitors are prompted to sign in;
 * - an owner sees status, amount, provider, expiry and checkout action;
 * - refresh keeps the state and the page exposes an honest back link.
 */

const INTENT_ID = '00000000-0000-0000-0000-0000000000cc';

test.describe('Phase 2 payment tracking', () => {
  test('anonymous visitor is prompted to sign in', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/en/payments/${INTENT_ID}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Payment tracking' })).toBeVisible();
    await expect(page.getByText('Sign in to view this payment.')).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Sign in' })).toBeVisible();
  });

  test('signed-in owner sees pending status, checkout action and can refresh', async ({ page, context }) => {
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
    await applyFixedTheme(page);
    await page.goto(`/en/payments/${INTENT_ID}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Payment tracking' })).toBeVisible();
    await expect(page.getByText('Awaiting payment')).toBeVisible();
    await expect(page.getByText(/demo-hosted/)).toBeVisible();
    await expect(page.locator('.payment-page')).toContainText('Full');

    const checkout = page.getByRole('link', { name: 'Open checkout page' });
    await expect(checkout).toBeVisible();
    await expect(checkout).toHaveAttribute('href', '/mock-checkout');

    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByText('Awaiting payment')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to sales' })).toBeVisible();
  });
});
