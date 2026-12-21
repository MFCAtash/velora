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
  { name: 'home', path: '/en' },
  { name: 'catalog', path: '/en/catalog' },
  { name: 'vehicle detail', path: '/en/vehicles/bmw-m5-2026' },
  { name: 'about', path: '/en/about' },
  { name: 'style guide', path: '/en/styleguide' },
  { name: 'cart', path: '/en/cart' }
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
