import { test, expect } from '@playwright/test';
import { MarketplacePage } from './pages/MarketplacePage';

test.describe('marketplace', () => {
  test('home renders hero + catalog + marketplace', async ({ page }) => {
    const marketplace = new MarketplacePage(page);
    await marketplace.goto();
    await marketplace.expectHome();
    await expect(marketplace.marketplace).toBeVisible();
  });

  test('every marketplace card renders a real cover image without fallback', async ({ page }) => {
    const marketplace = new MarketplacePage(page);
    await marketplace.goto();
    const cards = marketplace.marketplace.locator('.listing-card');
    await expect(cards.first()).toBeVisible();
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThan(0);

    const images = marketplace.marketplace.locator('.listing-card img');
    await expect(images).toHaveCount(cardCount);
    const sources = await images.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('src') ?? ''),
    );
    expect(sources.every((src) => src.startsWith('/media/'))).toBe(true);

    await cards.first().scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        cards
          .first()
          .locator('img')
          .evaluate((element) => {
            const image = element as HTMLImageElement;
            return image.complete && image.naturalWidth > 0;
          }),
      )
      .toBe(true);
    await expect(marketplace.marketplace.locator('.vehicle-media-fallback')).toHaveCount(0);
  });

  test('uses real API (not MSW) — no mock service worker', async ({ page }) => {
    await page.goto('/');
    // MSW is off; the app must not register a service worker for mocks.
    const sw = await page.evaluate(async () => {
      if (!navigator.serviceWorker) return null;
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs.map((r) => r.active?.scriptURL ?? null);
    });
    expect(sw ?? []).not.toContainEqual(expect.stringContaining('mockServiceWorker.js'));
  });
});
