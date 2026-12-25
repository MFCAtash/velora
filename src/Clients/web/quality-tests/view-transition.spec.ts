import { expect, test } from '@playwright/test';
import { applyExperienceCookie, applyFixedTheme, waitForStablePage } from './support';

interface TransitionSpyWindow extends Window {
  __vtCalls?: number;
}

function spyOnViewTransitions() {
  const scope = window as TransitionSpyWindow;
  scope.__vtCalls = 0;
  const original = Document.prototype.startViewTransition;
  if (typeof original !== 'function') return;
  Document.prototype.startViewTransition = function patched(this: Document, ...args: Parameters<typeof original>) {
    scope.__vtCalls = (scope.__vtCalls ?? 0) + 1;
    return original.apply(this, args);
  } as typeof original;
}

test.describe('view transitions enabled', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('SPA navigation starts a view transition by default (showcase)', async ({ page }) => {
    await page.addInitScript(spyOnViewTransitions);
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');

    await page.locator('nav.site-nav a[href="/en/catalog"]').first().click();
    await page.waitForURL('**/en/catalog');

    const calls = await page.evaluate(() => (window as TransitionSpyWindow).__vtCalls ?? 0);
    expect(calls).toBeGreaterThan(0);
  });

  test('explicit calm suppresses view transitions even without reduced motion', async ({ page }) => {
    await page.addInitScript(spyOnViewTransitions);
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'calm', calm: true });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');

    await page.locator('nav.site-nav a[href="/en/catalog"]').first().click();
    await page.waitForURL('**/en/catalog');

    const calls = await page.evaluate(() => (window as TransitionSpyWindow).__vtCalls ?? 0);
    expect(calls).toBe(0);
  });
});

test.describe('view transitions disabled for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('SPA navigation does not start a view transition', async ({ page }) => {
    await page.addInitScript(spyOnViewTransitions);
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    await page.locator('nav.site-nav a[href="/en/catalog"]').first().click();
    await page.waitForURL('**/en/catalog');

    const calls = await page.evaluate(() => (window as TransitionSpyWindow).__vtCalls ?? 0);
    expect(calls).toBe(0);
  });
});

test.describe('view transitions unsupported', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('navigation still works without document.startViewTransition', async ({ page }) => {
    await page.addInitScript(() => {
      // Simulate browsers without the View Transitions API.
      delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
    });
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    await page.locator('nav.site-nav a[href="/en/catalog"]').first().click();
    await page.waitForURL('**/en/catalog');
    await expect(page.locator('body')).toBeVisible();
  });
});