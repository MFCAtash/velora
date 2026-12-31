import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Engine-agnostic smoke suite for Chromium, Firefox and WebKit. Avoids pixel assertions
 * (those stay in the visual suite) and checks DOM/lang/dir/heading/keyboard basics.
 */
const routes: Array<{ path: string; lang: string; dir: 'ltr' | 'rtl'; heading: RegExp }> = [
  { path: '/en', lang: 'en', dir: 'ltr', heading: /A different experience/i },
  { path: '/', lang: 'fa', dir: 'rtl', heading: /[\u0600-\u06FF]/ },
  { path: '/en/catalog', lang: 'en', dir: 'ltr', heading: /./ },
  { path: '/en/vehicles/bmw-m5-2026', lang: 'en', dir: 'ltr', heading: /./ },
  { path: '/en/compare', lang: 'en', dir: 'ltr', heading: /./ }
];

/** Anonymous session/collection probes legitimately answer 401 in the mock and real API. */
function isExpectedAnonymousProbe(message: string): boolean {
  return /Failed to load resource: the server responded with a status of 401/.test(message);
}

for (const route of routes) {
  test(`renders ${route.path} (${route.lang}/${route.dir})`, async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !isExpectedAnonymousProbe(message.text())) {
        consoleErrors.push(message.text());
      }
    });

    await applyFixedTheme(page);
    await page.goto(route.path);
    await waitForStablePage(page);

    await expect(page.locator('html')).toHaveAttribute('lang', route.lang);
    await expect(page.locator('html')).toHaveAttribute('dir', route.dir);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('h1').first()).toContainText(route.heading);
    await expect(page.locator('.skip-link')).toBeAttached();
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    expect(consoleErrors, `console errors on ${route.path}`).toEqual([]);
  });
}

test('keyboard skip link moves focus to main content', async ({ page, browserName }) => {
  // WebKit (Safari) does not move Tab focus to links unless the OS "Press Tab to highlight
  // each item" preference is enabled; Playwright's WebKit build keeps the default off.
  test.skip(browserName === 'webkit', 'WebKit default tab order skips links; covered in Chromium/Firefox');
  await applyFixedTheme(page);
  await page.goto('/en');
  await waitForStablePage(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
});
