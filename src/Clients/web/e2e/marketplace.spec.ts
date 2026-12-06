import { test, expect } from '@playwright/test';
import { MarketplacePage } from './pages/MarketplacePage';

test.describe('marketplace', () => {
  test('home renders hero + catalog + marketplace', async ({ page }) => {
    const marketplace = new MarketplacePage(page);
    await marketplace.goto();
    await marketplace.expectHome();
    await expect(marketplace.marketplace).toBeVisible();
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
