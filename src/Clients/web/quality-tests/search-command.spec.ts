import { expect, test, type Page } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * F5A search & command palette quality coverage (mock API, no backend):
 * Persian/Arabic normalization, server-backed suggestions, debounce/abort,
 * loading/error/empty states, recent searches and URL state.
 */

async function openPalette(page: Page): Promise<void> {
  await page.keyboard.press('Control+k');
  await expect(page.locator('.command-palette')).toBeVisible();
  await expect(page.locator('.command-input')).toBeFocused();
}

test.describe('F5A command palette and Persian search', () => {
  test('matches Persian/Arabic route text locally and navigates server-backed brand suggestions', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto('/');
    await waitForStablePage(page);
    await openPalette(page);

    // Arabic Kaf (U+0643) must match the Persian catalog route label.
    const input = page.locator('.command-input');
    await input.fill('\u0643\u0627\u062A\u0627\u0644\u0648\u06AF');
    const routeItem = page.locator('.command-item');
    await expect(routeItem).toHaveCount(1);
    await expect(routeItem).toContainText('\u06A9\u0627\u062A\u0627\u0644\u0648\u06AF');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.locator('.command-palette')).toHaveCount(0);

    // Arabic Yeh alias resolves to the BMW brand suggestion from the server mock.
    await page.goto('/');
    await waitForStablePage(page);
    await openPalette(page);
    await page.locator('.command-input').fill('\u0628\u064A \u0627\u0645 \u0648');
    const bmwSuggestion = page.locator('.command-item', { hasText: 'BMW' });
    await expect(bmwSuggestion.first()).toBeVisible({ timeout: 5_000 });
    await expect(bmwSuggestion.first()).toContainText('BMW');
    await bmwSuggestion.first().click();

    await expect(page).toHaveURL(/[?&]brand=bmw/);
    await expect(page.locator('.command-palette')).toHaveCount(0);
    await expect(page.locator('.vehicle-grid .vehicle-card').first()).toBeVisible();
    await expect(page.locator('.brand-chips .chip.is-active')).toContainText('BMW');
  });

  test('debounces, aborts stale suggestion requests and reports loading/error/empty honestly', async ({
    page
  }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch;
      const calls: { url: string; signal?: AbortSignal }[] = [];
      (window as unknown as { __suggestionCalls: typeof calls }).__suggestionCalls = calls;
      window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (!url.includes('/search/suggestions')) return originalFetch(input, init);
        const signal = init?.signal ?? undefined;
        calls.push({ url, signal });
        if (url.includes('failme')) {
          return Promise.reject(new Error('Simulated suggestion failure'));
        }
        return new Promise<Response>((resolve, reject) => {
          const timer = setTimeout(() => {
            originalFetch(input, init).then(resolve, reject);
          }, 450);
          signal?.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }) as typeof window.fetch;
    });

    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);

    const input = page.locator('.command-input');
    const callState = () =>
      page.evaluate(() =>
        (
          window as unknown as { __suggestionCalls: { url: string; signal?: AbortSignal }[] }
        ).__suggestionCalls.map((call) => ({
          url: call.url,
          aborted: Boolean(call.signal?.aborted)
        }))
      );

    expect(await callState()).toEqual([]);

    // Short query: no request until the debounce and minimum length are satisfied.
    await input.fill('b');
    await page.waitForTimeout(260);
    expect(await callState()).toEqual([]);

    // First real query starts after ~180ms; then editing aborts it.
    await input.fill('bmw');
    await expect(page.locator('.command-status')).toContainText('Searching');
    await expect(input).toHaveAttribute('aria-busy', 'true');
    await page.waitForTimeout(260);
    expect((await callState()).length).toBe(1);
    expect((await callState())[0]?.url).toContain('q=bmw');

    await input.fill('bmw m5');
    await page.waitForTimeout(60);
    expect((await callState())[0]?.aborted).toBe(true);

    const m5Item = page.locator('.command-item', { hasText: 'BMW M5' });
    await expect(m5Item.first()).toBeVisible({ timeout: 5_000 });
    const calls = await callState();
    expect(calls.length).toBe(2);
    expect(calls[1]?.url).toContain('q=bmw+m5');
    expect(calls[1]?.aborted).toBe(false);
    await expect(input).not.toHaveAttribute('aria-busy', 'true');

    // Server failure: empty state explains the failure, keeps the listbox contract and
    // never pretends there are results.
    await input.fill('failme');
    const empty = page.locator('.command-empty');
    await expect(empty).toBeVisible({ timeout: 5_000 });
    await expect(empty).toContainText('Server search failed');
    await expect(empty).toHaveAttribute('role', 'status');
    await expect(page.locator('.command-item')).toHaveCount(0);
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).not.toHaveAttribute('aria-controls');
  });

  test('home keeps URL state across navigation, exposes useful no-results and Persian hints, and recent searches', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en?search=BMW&view=list&sort=brand');
    await waitForStablePage(page);

    const searchInput = page.locator('.search-input');
    await expect(searchInput).toHaveValue('BMW');
    await expect(page.locator('.vehicle-grid.is-list')).toBeVisible();
    await expect(page.getByLabel('Sort')).toHaveValue('brand');
    await expect(page.locator('.vehicle-card').first()).toBeVisible();

    // Navigate to a detail page and back: the URL state is restored.
    await page.locator('.vehicle-card .vehicle-cta').first().click();
    await expect(page).toHaveURL(/\/en\/vehicles\//);
    await page.goBack();
    await expect(page).toHaveURL(/[?&]search=BMW/);
    await expect(searchInput).toHaveValue('BMW');
    await expect(page.locator('.vehicle-grid.is-list')).toBeVisible();

    // Recent search is available from the palette as a cookie-backed suggestion.
    await openPalette(page);
    const recent = page.locator('.command-item', { hasText: 'Recent searches' });
    await expect(recent.filter({ hasText: 'BMW' }).first()).toBeVisible();
    await page.keyboard.press('Escape');

    // No results: useful explanation, Persian folding hint for Arabic/zero-width input,
    // clear-search action and suggested brands (no extra API call).
    await page.goto(`/en?search=${encodeURIComponent('\u064Azzz')}`);
    await waitForStablePage(page);
    const stateBox = page.locator('.state-box');
    await expect(stateBox).toBeVisible();
    await expect(stateBox).toContainText('No vehicle matches these filters.');
    await expect(stateBox.locator('.state-box-hint')).toHaveCount(2);
    await expect(stateBox).toContainText('Arabic/Persian letter variants');
    await expect(stateBox.locator('.state-box-actions button')).toHaveCount(2);
    await expect(stateBox.locator('.state-box-suggestions')).toHaveCount(2);
    await expect(stateBox.locator('.state-box-chips .chip').first()).toBeVisible();

    await stateBox.getByRole('button', { name: 'Clear search' }).click();
    await expect(page).not.toHaveURL(/[?&]search=/);
    await expect(page.locator('.vehicle-card').first()).toBeVisible();

    // Recent searches are offered in the no-results state and restore the query.
    await page.goto('/en?search=BMW');
    await waitForStablePage(page);
    await page.goto('/en?search=zzzz-no-match');
    await waitForStablePage(page);
    const recentNoResult = page.locator('.state-box-suggestions', { hasText: 'Your recent searches' });
    await expect(recentNoResult.getByRole('button', { name: 'BMW' })).toBeVisible();
    await recentNoResult.getByRole('button', { name: 'BMW' }).click();
    await expect(page).toHaveURL(/[?&]search=BMW/);
    await expect(page.locator('.vehicle-card').first()).toBeVisible();
  });

  test('Persian/Arabic search input matches server results and suggestions', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/');
    await waitForStablePage(page);

    const searchInput = page.locator('.search-input');
    await searchInput.fill('\u0628\u064A \u0627\u0645 \u0648');
    await expect(page).toHaveURL(/[?&]search=/);
    await expect(page.locator('.vehicle-card').first()).toBeVisible();
    await expect(page.locator('.vehicle-card').first()).toContainText('BMW');
    await expect(page.locator('.suggestion-list')).toBeVisible();
    await expect(page.locator('.suggestion-list button').first()).toContainText('BMW');
  });
});
