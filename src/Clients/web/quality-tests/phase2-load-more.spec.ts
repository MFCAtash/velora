import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Phase 2 catalog load-more quality coverage against MSW fixtures:
 * the mock dataset has 29 vehicles and the catalog page size is 24, so the first page must
 * render 24 cards with an explicit load-more control, and activating it appends the remaining 5
 * without duplicates and then hides the control honestly.
 */

test.describe('Phase 2 catalog load-more', () => {
  test('loads the first page and appends remaining results without duplicates', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const catalog = page.locator('#catalog');
    const cards = catalog.locator('.vehicle-grid .vehicle-card');
    await expect(cards).toHaveCount(24);
    await expect(catalog.locator('.search-summary-count')).toContainText('29');

    const loadMore = catalog.getByRole('button', { name: 'Show more results' });
    await expect(loadMore).toBeVisible();
    const nextPage = page.waitForRequest(
      (request) =>
        request.method() === 'GET' &&
        request.url().includes('/api/v1/catalog/vehicles') &&
        request.url().includes('page=2')
    );
    await loadMore.click();
    await nextPage;

    await expect(cards).toHaveCount(29);
    await expect(catalog.locator('.load-more')).toHaveCount(0);

    const ids = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.querySelector('a[href*="/vehicles/"]')?.getAttribute('href') ?? '')
    );
    expect(new Set(ids).size).toBe(29);
  });
});
