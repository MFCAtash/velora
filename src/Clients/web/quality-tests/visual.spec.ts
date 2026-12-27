import { expect, test } from '@playwright/test';
import type { ThemeId } from '../src/theme/themes';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Visual baselines for key routes. Mock data (MSW), fixed palette cookies,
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

const lightThemes: Array<{ id: ThemeId; name: string }> = [
  { id: 'pearl-daylight', name: 'pearl-daylight' },
  { id: 'ivory-sand', name: 'ivory-sand' },
  { id: 'zarrin-qalam', name: 'zarrin-qalam' },
  { id: 'mah-kavir', name: 'mah-kavir' },
  { id: 'firouzeh-dawn', name: 'firouzeh-dawn' }
];

const lightRoutes: Array<{ name: string; path: string }> = [
  { name: 'home-fa', path: '/' },
  { name: 'catalog-en', path: '/en/catalog' },
  { name: 'vehicle-detail', path: '/vehicles/bmw-m5-2026' },
  { name: 'styleguide', path: '/styleguide' },
  { name: 'cart', path: '/cart' }
];

for (const route of routes) {
  test(`visual baseline: ${route.name}`, async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(route.path);
    await waitForStablePage(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await expect(page).toHaveScreenshot(`${route.name}.png`);
  });
}

for (const theme of lightThemes) {
  for (const route of lightRoutes) {
    test(`visual baseline: ${theme.name} ${route.name}`, async ({ page }) => {
      await applyFixedTheme(page, { theme: theme.id });
      await page.goto(route.path);
      await waitForStablePage(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      await expect(page).toHaveScreenshot(`${theme.name}-${route.name}.png`);
    });
  }
}
