import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { BASE_URL, applyFixedTheme, waitForStablePage } from './support';

/**
 * Phase 2 cart checkout quality coverage against MSW fixtures:
 * - anonymous cart shows the sign-in CTA instead of a checkout form;
 * - signed-in checkout submits one purchase request per line, shows success and clears the cart;
 * - server failure keeps the line and reports the partial failure honestly.
 */

async function addFirstVehicleToCart(page: Page): Promise<void> {
  await page.goto('/en/vehicles/bmw-m5-2026');
  await waitForStablePage(page);
  const add = page.locator('.detail-add');
  await expect(add).toBeVisible();
  await add.click();
  await expect(page.locator('.cart-drawer')).toBeVisible();
  // Navigate client-side so the in-page MSW cart state survives (a full reload resets it).
  await page.locator('.cart-drawer-cta').click();
  await waitForStablePage(page);
}

async function setFailMode(context: BrowserContext, mode: string): Promise<void> {
  await context.addCookies([{ name: 'velora_mock_fail', value: mode, url: BASE_URL }]);
}

test.describe('Phase 2 cart checkout', () => {
  test('anonymous user with items sees sign-in CTA instead of checkout form', async ({ page }) => {
    await applyFixedTheme(page);
    await addFirstVehicleToCart(page);

    await expect(page.locator('.cart-page-line')).toHaveCount(1);
    const signIn = page.getByRole('link', { name: 'Sign in to continue' });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute('href', /\/en\/login\?returnTo=%2Fcart$/);
    await expect(page.locator('#cart-checkout-name')).toHaveCount(0);
  });

  test('signed-in checkout submits purchase request, clears cart and reports success', async ({ page, context }) => {
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
    await applyFixedTheme(page);
    await addFirstVehicleToCart(page);

    await expect(page.locator('.cart-page-line')).toHaveCount(1);
    await page.getByRole('button', { name: 'Continue coordination' }).click();
    await expect(page.getByRole('heading', { name: 'Submit purchase requests' })).toBeVisible();

    // Prefilled identity from the session, phone is required for the request.
    await expect(page.locator('#cart-checkout-name')).toHaveValue('Mock Staff');
    await expect(page.locator('#cart-checkout-email')).toHaveValue('staff@velora.test');
    await page.locator('#cart-checkout-phone').fill('+15550101010');
    await page.locator('#cart-checkout-note').fill('Please confirm availability.');

    const requestPromise = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/v1/commerce/sales/purchase-requests')
    );
    await page.getByRole('button', { name: 'Request quotes for all vehicles' }).click();
    const request = await requestPromise;
    expect(request.headers()['idempotency-key']).toMatch(/\S+/);

    await expect(page.locator('.state-box.cart-empty-page')).toContainText(
      'Purchase requests submitted. Our sales team will contact you to confirm price and availability.'
    );
    await expect(page.locator('.cart-page-line')).toHaveCount(0);
  });

  test('failed purchase request keeps the cart and explains how many requests failed', async ({ page, context }) => {
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
    await setFailMode(context, 'sales');
    await applyFixedTheme(page);
    await addFirstVehicleToCart(page);

    await page.getByRole('button', { name: 'Continue coordination' }).click();
    await page.locator('#cart-checkout-phone').fill('+15550101010');
    await page.getByRole('button', { name: 'Request quotes for all vehicles' }).click();

    await expect(page.locator('.auth-error[role="alert"]')).toContainText(
      'Could not submit 1 request(s); please try again.'
    );
    await expect(page.locator('.cart-page-line')).toHaveCount(1);
  });
});
