import { test, expect } from '@playwright/test';

test.describe('RTL / LTR', () => {
  test('Persian is rtl at the root route', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  });

  test('English is ltr under /en', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toContainText('next');
  });

  test('legacy ?lang=en normalizes to /en', async ({ page }) => {
    await page.goto('/?lang=en');
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('language switch keeps the current page under the other locale', async ({ page }) => {
    await page.goto('/catalog');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Second switch button is English (EN); navigation stays in the SPA.
    await page.locator('.lang-switch button').nth(1).click();
    await expect(page).toHaveURL(/\/en\/catalog$/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toContainText('Every brand');

    // Internal links stay inside the English prefix.
    await expect(page.locator('a.brand-tile-link').first()).toHaveAttribute('href', /^\/en\?brand=/);
    await expect(page.locator('.site-nav a').first()).toHaveAttribute('href', '/en');

    await page.locator('.lang-switch button').nth(0).click();
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  });
});
