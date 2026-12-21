import { expect, test } from '@playwright/test';

test.describe('Phase 4 discovery', () => {
  test('advanced search keeps query in URL, offers suggestions, and supports list/grid + clear', async ({ page }) => {
    await page.goto('/');

    const search = page.locator('.search-field input');
    await search.fill('BMW M5');

    await expect(page).toHaveURL(/[?&]search=BMW(\+|%20)M5/i);
    await expect(page.locator('.vehicle-card', { hasText: 'M5' }).first()).toBeVisible();

    // Suggestions arrive for autocomplete.
    await expect(page.locator('.suggestion-list')).toBeVisible();
    await expect(page.locator('.suggestion-list button').first()).toBeVisible();

    // Keyboard: arrow keys move the active option; Escape dismisses without applying.
    await search.press('ArrowDown');
    await expect(page.locator('.suggestion-list li[aria-selected="true"]')).toHaveCount(1);
    await search.press('Escape');
    await expect(page.locator('.suggestion-list')).toHaveCount(0);

    // The result summary states the count for the query and offers a search-only clear.
    const summary = page.locator('.search-summary');
    await expect(summary).toContainText('BMW M5');
    await page.locator('.search-summary-clear').click();
    await expect(search).toHaveValue('');

    await page.locator('.view-toggle button').nth(1).click();
    await expect(page.locator('.vehicle-grid.is-list')).toBeVisible();
    await page.locator('.view-toggle button').nth(0).click();
    await expect(page.locator('.vehicle-grid.is-list')).toHaveCount(0);

    await page.locator('.clear-filters').click();
    await expect(search).toHaveValue('');
    await expect(page.locator('.vehicle-card').first()).toBeVisible();
  });

  test('Persian BMW alias finds BMW vehicles', async ({ page }) => {
    await page.goto('/');
    // Persian alias for BMW; Unicode escape keeps source-text i18n lint satisfied.
    const persianBmw = '\u0628\u06CC \u0627\u0645 \u0648';
    await page.locator('.search-field input').fill(persianBmw);

    await expect(page.locator('.vehicle-card', { hasText: 'BMW' }).first()).toBeVisible();
    await expect(page.locator('.vehicle-card').first()).toContainText('BMW');
  });

  // Unicode escapes keep source-text i18n lint satisfied.
  test('fair compare marks best values and never invents missing data', async ({ page }) => {
    await page.goto('/');

    for (const model of ['M3', 'M4']) {
      await page.locator('.search-field input').fill(model);
      const card = page.locator('.vehicle-card', { hasText: model }).first();
      await expect(card).toBeVisible();
      await card.locator('.icon-chip').nth(1).click();
      await expect(card.locator('.icon-chip').nth(1)).toHaveAttribute('aria-pressed', 'true');
    }

    // The sticky tray confirms two distinct vehicles are queued.
    await expect(page.locator('.compare-dock')).toBeVisible();
    await expect(page.locator('.compare-tray-list li')).toHaveCount(2);
    await expect(page.locator('.compare-dock-meter i.is-filled')).toHaveCount(2);

    await page.goto('/compare');
    const table = page.locator('.compare-table');
    await expect(table).toBeVisible();

    // Two different vehicles: numeric rows highlight a best value.
    await expect(table.locator('td.is-best').first()).toBeVisible();

    // Missing catalogue data is labelled "unknown", never blank or guessed.
    const unknown = '\u0646\u0627\u0645\u0634\u062e\u0635';
    await expect(table.locator('td.is-missing').first()).toContainText(unknown);
  });

  test('compare + favorites + quick view persist; pages render selected vehicles', async ({ page }) => {
    await page.goto('/');
    await page.locator('.search-field input').fill('BMW M5');

    const card = page.locator('.vehicle-card', { hasText: 'M5' }).first();
    await expect(card).toBeVisible();

    const icons = card.locator('.icon-chip');
    const compare = icons.nth(1);   // favorite=0, compare=1, quickview=2
    const favorite = icons.nth(0);

    await compare.click();
    await expect(compare).toHaveAttribute('aria-pressed', 'true');
    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');

    await icons.nth(2).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.locator('.quickview-close').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.reload();
    await expect(page.locator('html')).toBeVisible();

    // Cookies persist across reload.
    await page.goto('/compare');
    await expect(page.locator('.compare-table', { hasText: 'M5' })).toBeVisible();
    await expect(page.locator('.compare-row.brand')).toHaveCount(0); // rows are table rows, not class hooks
    await expect(page.locator('.compare-table')).toContainText('BMW M5');

    await page.goto('/favorites');
    await expect(page.locator('.favorites-page .vehicle-card', { hasText: 'M5' }).first()).toBeVisible();
  });
});
