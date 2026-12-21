import { expect, test } from '@playwright/test';
import { useFixedTheme, waitForStablePage } from './support';

/**
 * Visual baselines for key routes. Mock data (MSW), fixed obsidian palette,
 * reduced motion and a fixed viewport make the captures deterministic.
 * Baselines live in `quality-tests/visual.spec.ts-snapshots/`.
 */
const routes: Array<{ name: string; path: string }> = [
  { name: 'home-fa', path: '/' },
  { name: 'home-en', path: '/en' },
  { name: 'catalog-fa', path: '/catalog' },
  { name: 'catalog-en', path: '/en/catalog' },
  { name: 'vehicle-detail', path: '/vehicles/bmw-m5-2026' },
  { name: 'listing-detail', path: '/listings/lst_bmw-m5-g90-2026' },
  { name: 'about', path: '/about' },
  { name: 'styleguide', path: '/styleguide' },
  { name: 'cart', path: '/cart' }
];

for (const route of routes) {
  test(`visual baseline: ${route.name}`, async ({ page }) => {
    await useFixedTheme(page);
    await page.goto(route.path);
    await waitForStablePage(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await expect(page).toHaveScreenshot(`${route.name}.png`);
  });
}