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

  test('SPA navigation starts a view transition when the visitor opts into showcase', async ({ page }) => {
    await page.addInitScript(spyOnViewTransitions);
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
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

  test('vehicle cards carry unique shared-element names that pair with the detail page', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const cardNames = await page.locator('.vehicle-card').evaluateAll((cards) =>
      cards.map((card) => {
        const media = card.querySelector<HTMLElement>('.vehicle-media');
        const title = card.querySelector<HTMLElement>('h3');
        return {
          media: media?.style.viewTransitionName ?? '',
          title: title?.style.viewTransitionName ?? ''
        };
      })
    );
    expect(cardNames.length).toBeGreaterThan(1);
    expect(new Set(cardNames.map((item) => item.media)).size).toBe(cardNames.length);
    expect(new Set(cardNames.map((item) => item.title)).size).toBe(cardNames.length);

    await page.goto('/en/vehicles/bmw-m5-2026');
    await waitForStablePage(page);
    const detail = await page.evaluate(() => ({
      media: document.querySelector<HTMLElement>('.gallery-stage')?.style.viewTransitionName ?? '',
      title: document.querySelector<HTMLElement>('.detail-title')?.style.viewTransitionName ?? ''
    }));
    expect(detail).toEqual({
      media: 'vehicle-media-bmw-m5-2026',
      title: 'vehicle-title-bmw-m5-2026'
    });
    expect(cardNames.some((item) => item.media === detail.media && item.title === detail.title)).toBe(true);
  });

  test('theme sunrise runs only outside calm/reduced motion and falls back to a plain swap', async ({ page }) => {
    await page.addInitScript(spyOnViewTransitions);
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);

    await page.locator('.theme-switch-summary').click();
    const option = page.locator('[data-theme-option]:not(.is-active)').first();
    const targetTheme = await option.getAttribute('data-theme-option');
    await option.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', targetTheme ?? '');
    expect(await page.evaluate(() => (window as TransitionSpyWindow).__vtCalls ?? 0)).toBeGreaterThan(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-theme-transition', 'sunrise');

    await applyExperienceCookie(page, { preset: 'calm', calm: true });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await page.evaluate(() => {
      (window as TransitionSpyWindow).__vtCalls = 0;
    });
    await page.locator('.theme-switch-summary').click();
    const calmOption = page.locator('[data-theme-option]:not(.is-active)').first();
    const calmTarget = await calmOption.getAttribute('data-theme-option');
    await calmOption.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', calmTarget ?? '');
    expect(await page.evaluate(() => (window as TransitionSpyWindow).__vtCalls ?? 0)).toBe(0);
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