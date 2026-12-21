import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useFixedTheme, waitForStablePage } from './support';

/**
 * Automated accessibility checks for key routes with mock data. Automated
 * rules cannot prove accessibility (manual keyboard, screen-reader and content
 * review still required); the gate is zero serious/critical violations.
 */
const routes: Array<{ name: string; path: string }> = [
  { name: 'home', path: '/en' },
  { name: 'catalog', path: '/en/catalog' },
  { name: 'vehicle detail', path: '/en/vehicles/bmw-m5-2026' },
  { name: 'about', path: '/en/about' },
  { name: 'style guide', path: '/en/styleguide' },
  { name: 'cart', path: '/en/cart' }
];

for (const route of routes) {
  test(`no serious/critical axe violations: ${route.name}`, async ({ page }) => {
    await useFixedTheme(page);
    await page.goto(route.path);
    await waitForStablePage(page);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const blocking = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical'
    );

    expect(
      blocking.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length })),
      `serious/critical violations on ${route.path}`
    ).toEqual([]);
  });
}