import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { ThemeId } from '../src/theme/themes';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Automated accessibility checks for key routes with mock data. Automated
 * rules cannot prove accessibility (manual keyboard, screen-reader and content
 * review still required); the gate is zero serious/critical violations.
 * Every route runs in English/LTR and Persian/RTL. Light palettes run the same
 * routes because their surfaces, borders and accents use a different token set
 * from the dark catalogue. Mobile reflow checks run key routes at 320 CSS px
 * (WCAG 1.4.10 equivalent of a 1280 px viewport at 400% zoom).
 */
interface RouteDefinition {
  name: string;
  path: string;
  faPath: string;
}

const routes: RouteDefinition[] = [
  // Public discovery and commerce routes.
  { name: 'home', path: '/en', faPath: '/' },
  { name: 'catalog', path: '/en/catalog', faPath: '/catalog' },
  { name: 'vehicle detail', path: '/en/vehicles/bmw-m5-2026', faPath: '/vehicles/bmw-m5-2026' },
  { name: 'listing detail', path: '/en/listings/lst_bmw-m5-g90-2026', faPath: '/listings/lst_bmw-m5-g90-2026' },
  { name: 'about', path: '/en/about', faPath: '/about' },
  { name: 'style guide', path: '/en/styleguide', faPath: '/styleguide' },
  { name: 'cart', path: '/en/cart', faPath: '/cart' },
  { name: 'compare', path: '/en/compare', faPath: '/compare' },
  { name: 'favorites', path: '/en/favorites', faPath: '/favorites' },
  { name: 'sell', path: '/en/sell', faPath: '/sell' },
  // Public content and offline routes (gated by public flags; enabled in mock fixtures).
  { name: 'articles', path: '/en/articles', faPath: '/articles' },
  { name: 'article reader', path: '/en/articles/trim-comparison-guide', faPath: '/articles/trim-comparison-guide' },
  { name: 'offline pack', path: '/en/offline', faPath: '/offline' },
  // Utility routes.
  { name: 'not found', path: '/en/does-not-exist', faPath: '/does-not-exist' },
  // Auth routes.
  { name: 'login', path: '/en/login', faPath: '/login' },
  { name: 'register', path: '/en/register', faPath: '/register' },
  { name: 'forgot password', path: '/en/forgot-password', faPath: '/forgot-password' },
  { name: 'reset password', path: '/en/reset-password', faPath: '/reset-password' },
  { name: 'verify email', path: '/en/verify-email', faPath: '/verify-email' },
  { name: 'mfa', path: '/en/mfa', faPath: '/mfa' },
  // Private routes in their signed-out (login-required) state under MSW.
  { name: 'garage (signed out)', path: '/en/garage', faPath: '/garage' },
  { name: 'alerts (signed out)', path: '/en/alerts', faPath: '/alerts' },
  { name: 'orders (signed out)', path: '/en/orders', faPath: '/orders' },
  { name: 'account (signed out)', path: '/en/account', faPath: '/account' },
  {
    name: 'payment tracking (signed out)',
    path: '/en/payments/00000000-0000-0000-0000-0000000000cc',
    faPath: '/payments/00000000-0000-0000-0000-0000000000cc'
  },
  { name: 'admin (signed out)', path: '/en/admin', faPath: '/admin' },
  { name: 'crm (signed out)', path: '/en/crm', faPath: '/crm' },
  { name: 'sales (signed out)', path: '/en/sales', faPath: '/sales' }
];

const locales = [
  { id: 'en', path: (route: RouteDefinition) => route.path },
  { id: 'fa', path: (route: RouteDefinition) => route.faPath }
] as const;

const lightThemes: Array<{ id: ThemeId; name: string }> = [
  { id: 'pearl-daylight', name: 'pearl-daylight' },
  { id: 'ivory-sand', name: 'ivory-sand' },
  { id: 'zarrin-qalam', name: 'zarrin-qalam' },
  { id: 'mah-kavir', name: 'mah-kavir' },
  { id: 'firouzeh-dawn', name: 'firouzeh-dawn' }
];

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function analyze(page: Page, routePath: string, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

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
    `serious/critical violations on ${routePath} (${label})`
  ).toEqual([]);
}

async function checkRoute(
  page: Page,
  routePath: string,
  label: string,
  theme?: ThemeId
): Promise<void> {
  await applyFixedTheme(page, theme ? { theme } : {});
  await page.goto(routePath);
  await waitForStablePage(page);
  await analyze(page, routePath, label);
}

for (const locale of locales) {
  for (const route of routes) {
    test(`no serious/critical axe violations: ${route.name} (${locale.id})`, async ({ page }) => {
      await checkRoute(page, locale.path(route), locale.id);
    });
  }
}

for (const theme of lightThemes) {
  for (const locale of locales) {
    for (const route of routes) {
      test(`no serious/critical axe violations: ${route.name} (${theme.name}, ${locale.id})`, async ({ page }) => {
        await checkRoute(page, locale.path(route), `${theme.name}, ${locale.id}`, theme.id);
      });
    }
  }
}

const switcherThemes: Array<{ id: ThemeId; name: string }> = [
  { id: 'obsidian', name: 'obsidian' },
  ...lightThemes
];

for (const theme of switcherThemes) {
  for (const locale of locales) {
    test(`no serious/critical axe violations: open theme panel with Light Recipes (${theme.name}, ${locale.id})`, async ({ page }) => {
      const home = locale.id === 'en' ? '/en' : '/';
      await applyFixedTheme(page, { theme: theme.id });
      await page.goto(home);
      await waitForStablePage(page);
      await page.locator('.theme-switch summary').click();
      await expect(page.locator('.recipe-panel-grid')).toBeVisible();
      await expect(page.locator('.recipe-option')).toHaveCount(7);
      await analyze(page, home, `open theme panel, ${theme.name}, ${locale.id}`);
    });
  }
}

const reflowRoutes = routes.filter((route) =>
  ['home', 'catalog', 'vehicle detail', 'listing detail', 'cart', 'login'].includes(route.name)
);

test.describe('mobile reflow at 320 CSS px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const locale of locales) {
    for (const route of reflowRoutes) {
      test(`no horizontal page overflow or serious/critical axe violations: ${route.name} (${locale.id})`, async ({ page }) => {
        await applyFixedTheme(page);
        await page.goto(locale.path(route));
        await waitForStablePage(page);

        const viewport = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        }));
        expect(
          viewport.scrollWidth,
          `horizontal overflow on ${locale.path(route)} at 320px (document ${viewport.scrollWidth}px vs viewport ${viewport.clientWidth}px)`
        ).toBeLessThanOrEqual(viewport.clientWidth + 1);

        await analyze(page, locale.path(route), '320px');
      });
    }
  }
});
