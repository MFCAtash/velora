import { expect, test } from '@playwright/test';

test('skip link is the first tab stop, visible on focus and moves focus to main content', async ({ page }) => {
  await page.goto('/en');
  await page.waitForSelector('html[data-hydrated="true"]');
  await page.keyboard.press('Tab');

  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText('Skip to main content');
  await expect(skip).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? '')).toBe('main-content');
});

test('skip link works on the auth layout and moves focus to the form main content', async ({ page }) => {
  await page.goto('/en/login');
  await page.waitForSelector('html[data-hydrated="true"]');
  await page.keyboard.press('Tab');

  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText('Skip to main content');

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? '')).toBe('main-content');
});

test('static shell sets html lang and dir for english paths before hydration', async ({ page }) => {
  await page.route('**/src/main.tsx*', (route) => route.abort());
  await page.goto('/en/login');
  await expect
    .poll(() => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir })))
    .toEqual({ lang: 'en', dir: 'ltr' });

  await page.goto('/');
  await expect
    .poll(() => page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir })))
    .toEqual({ lang: 'fa', dir: 'rtl' });
  await page.unroute('**/src/main.tsx*');
});

test('skip link and not-found copy follow the active locale', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('html[data-hydrated="true"]');
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText(/[\u0600-\u06FF]/);

  await page.goto('/en/does-not-exist');
  await expect(page.locator('main h1')).toHaveText('404');
  await expect(page.locator('main')).toContainText('This page could not be found.');
  await expect(page.locator('main a')).toHaveText('Back to home');

  await page.goto('/does-not-exist');
  await expect(page.locator('main h1')).toHaveText('404');
  await expect(page.locator('main')).toContainText(/[\u0600-\u06FF]/);
  await expect(page.locator('main')).not.toContainText('This page could not be found.');
});
