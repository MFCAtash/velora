import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Automated accessibility checks for key routes with mock data. Automated
 * rules cannot prove accessibility (manual keyboard, screen-reader and content
 * review still required); the gate is zero serious/critical violations.
 * Light palettes run the same routes because their surfaces, borders and
 * accents use a different token set from the dark catalogue.
 */
const routes: Array<{ name: string; path: string }> = [
  // Public discovery and commerce routes.
  { name: 'home', path: '/en' },
  { name: 'catalog', path: '/en/catalog' },
  { name: 'vehicle detail', path: '/en/vehicles/bmw-m5-2026' },
  { name: 'listing detail', path: '/en/listings/lst_bmw-m5-g90-2026' },
  { name: 'about', path: '/en/about' },
  { name: 'style guide', path: '/en/styleguide' },
  { name: 'cart', path: '/en/cart' },
  { name: 'compare', path: '/en/compare' },
  { name: 'favorites', path: '/en/favorites' },
  // Utility routes.
  { name: 'not found', path: '/en/does-not-exist' },
  // Auth routes.
  { name: 'login', path: '/en/login' },
  { name: 'register', path: '/en/register' },
  { name: 'forgot password', path: '/en/forgot-password' },
  { name: 'reset password', path: '/en/reset-password' },
  { name: 'verify email', path: '/en/verify-email' },
  { name: 'mfa', path: '/en/mfa' },
  // Private routes in their signed-out (login-required) state under MSW.
  { name: 'garage (signed out)', path: '/en/garage' },
  { name: 'alerts (signed out)', path: '/en/alerts' },
  { name: 'orders (signed out)', path: '/en/orders' },
  { name: 'admin (signed out)', path: '/en/admin' },
  { name: 'crm (signed out)', path: '/en/crm' },
  { name: 'sales (signed out)', path: '/en/sales' }
];

const lightThemes: Array<{ id: 'pearl-daylight' | 'ivory-sand'; name: string }> = [
  { id: 'pearl-daylight', name: 'pearl-daylight' },
  { id: 'ivory-sand', name: 'ivory-sand' }
];

async function checkRoute(
  page: Parameters<typeof applyFixedTheme>[0],
  route: { path: string },
  theme?: 'pearl-daylight' | 'ivory-sand'
): Promise<void> {
  await applyFixedTheme(page, theme ? { theme } : {});
  await page.goto(route.path);
  await waitForStablePage(page);

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  );

  expect(
    blocking.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary
      }))
    })),
    `serious/critical violations on ${route.path}${theme ? ` (${theme})` : ''}`
  ).toEqual([]);
}

for (const route of routes) {
  test(`no serious/critical axe violations: ${route.name}`, async ({ page }) => {
    await checkRoute(page, route);
  });
}

for (const theme of lightThemes) {
  for (const route of routes) {
    test(`no serious/critical axe violations: ${route.name} (${theme.name})`, async ({ page }) => {
      await checkRoute(page, route, theme.id);
    });
  }
}
