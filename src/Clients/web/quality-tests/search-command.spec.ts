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

/**
 * Dispatches an explicit paste event with clipboard text, exactly like a user paste.
 * Smart Paste listens only to this event and never reads the clipboard in the background.
 */
async function pasteIntoPalette(page: Page, text: string): Promise<void> {
  await page.locator('.command-input').evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
    );
  }, text);
}

async function stubClipboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __copied: string | null }).__copied = null;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as unknown as { __copied: string | null }).__copied = text;
        }
      }
    });
  });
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

test.describe('D1 search assist and D2 smart paste', () => {
  test('removable query chips and no-results assist offer simpler queries and filter hints', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/en?search=${encodeURIComponent('BMW M4 zzzz')}`);
    await waitForStablePage(page);

    const searchInput = page.locator('.search-input');
    await expect(searchInput).toHaveValue('BMW M4 zzzz');
    const chips = page.locator('.search-chips .search-chip');
    await expect(chips).toHaveCount(3);
    await expect(chips.nth(0)).toContainText('BMW');
    await expect(chips.nth(0)).toHaveAttribute('aria-label', 'Remove “BMW”');

    // Removing one term keeps the remaining terms in order and restores matching results.
    await chips.nth(2).click();
    await expect(searchInput).toHaveValue('BMW M4');
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(2);
    await expect(page.locator('.vehicle-card').first()).toContainText('M4');

    // No results with several terms: the assist offers one-term-dropped queries.
    await page.goto(`/en?search=${encodeURIComponent('BMW M4 zzzz')}`);
    await waitForStablePage(page);
    const assist = page.locator('.search-assist');
    await expect(assist).toBeVisible();
    await expect(assist).toContainText('Smart search suggestions');
    await expect(assist.locator('.search-assist-list li')).toHaveCount(3);
    const relaxButton = assist.getByRole('button', { name: 'Remove “zzzz” from search' });
    await expect(relaxButton).toBeVisible();
    await relaxButton.click();
    await expect(page).toHaveURL(/[?&]search=BMW(\+|%20)M4/);
    await expect(page.locator('.vehicle-card').first()).toContainText('M4');

    // An equivalent server suggestion is offered as "did you mean" and applies on click.
    await page.goto('/en?search=bnw');
    await waitForStablePage(page);
    const typoAssist = page.locator('.search-assist');
    await expect(typoAssist).toBeVisible();
    const didYouMean = typoAssist.locator('.search-assist-didyoumean');
    await expect(didYouMean).toContainText('Did you mean “BMW M5”?');
    await didYouMean.getByRole('button', { name: 'Search “BMW M5”' }).click();
    await expect(page).toHaveURL(/[?&]search=BMW(\+|%20)M5/);
    await expect(page.locator('.vehicle-card').first()).toContainText('M5');

    // With an active filter the assist does not invent query suggestions; it explains
    // that the active filters should be simplified instead.
    await page.goto('/en?search=zzz&brand=bmw');
    await waitForStablePage(page);
    const filterAssist = page.locator('.search-assist');
    await expect(filterAssist).toBeVisible();
    await expect(filterAssist).toContainText('Simplify the active filters or choose a suggested brand.');
    await expect(filterAssist.locator('.search-assist-didyoumean')).toHaveCount(0);
    await expect(filterAssist.locator('.search-assist-list')).toHaveCount(0);
  });

  test('explicit paste in the command palette validates VINs locally and copies only on request', async ({
    page
  }) => {
    await stubClipboard(page);
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);
    const input = page.locator('.command-input');
    const smart = page.locator('.command-smart');

    // Typing a VIN is an ordinary query; Smart Paste only runs for an explicit paste.
    await input.fill('1M8GDM9AXKP042788');
    await expect(input).toHaveValue('1M8GDM9AXKP042788');
    await expect(smart).toHaveCount(0);
    await input.fill('');
    await expect(smart).toHaveCount(0);

    await pasteIntoPalette(page, '1M8GDM9AXKP042788');
    await expect(smart).toBeVisible();
    await expect(smart).toContainText('VIN detected');
    await expect(smart.locator('.command-smart-vin')).toHaveText('1M8GDM9AXKP042788');
    await expect(smart).toContainText('The VIN structure is valid.');
    await expect(smart).toContainText('The VIN check digit is valid.');
    await expect(smart).toContainText('Validation is local only and does not call an external service.');

    // The focus trap includes the notice actions as well as the search and close controls.
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(smart.getByRole('button', { name: 'Copy VIN' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();

    await smart.getByRole('button', { name: 'Copy VIN' }).click();
    await expect(smart).toContainText('VIN copied.');
    expect(
      await page.evaluate(() => (window as unknown as { __copied: string | null }).__copied)
    ).toBe('1M8GDM9AXKP042788');

    await input.fill('bmw');
    await expect(smart).toHaveCount(0);
    await input.fill('');

    // Wrong length: honest count, no copy action.
    await pasteIntoPalette(page, '1M8GDM9AXKP04278');
    await expect(smart).toContainText('A VIN must be 17 characters (currently 16).');
    await expect(smart.getByRole('button', { name: 'Copy VIN' })).toHaveCount(0);

    // Forbidden letters (I, O, Q) are rejected.
    await input.fill('');
    await pasteIntoPalette(page, '1M8GDM9AXKP04O788');
    await expect(smart).toContainText('A VIN cannot contain I, O or Q.');
    await expect(smart.getByRole('button', { name: 'Copy VIN' })).toHaveCount(0);

    // Valid structure with a non-North-American check digit is a warning, not a rejection.
    await input.fill('');
    await pasteIntoPalette(page, '1M8GDM9A1KP042788');
    await expect(smart).toContainText('The VIN structure is valid.');
    await expect(smart).toContainText('The check digit does not match the North American standard');
    await expect(smart.getByRole('button', { name: 'Copy VIN' })).toBeVisible();
  });

  test('explicit paste of specs applies them to catalog search and ignores ordinary text', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);
    const smart = page.locator('.command-smart');

    // Ordinary pasted text is left to normal command-palette search.
    await pasteIntoPalette(page, 'hello world');
    await expect(smart).toHaveCount(0);

    await pasteIntoPalette(page, 'BMW M4 2026 503 hp 12,000 km');
    await expect(smart).toBeVisible();
    await expect(smart).toContainText('Specs detected');
    const list = smart.locator('dl');
    await expect(list).toContainText('BMW');
    await expect(list).toContainText('M4');
    await expect(list).toContainText('2026');
    await expect(list).toContainText('503 hp');
    await expect(list).toContainText('12,000 km');

    await smart.getByRole('button', { name: 'Apply to search' }).click();
    await expect(page.locator('.command-palette')).toHaveCount(0);
    await expect(page).toHaveURL(/[?&]brand=bmw/);
    await expect(page).toHaveURL(/[?&]search=M4(\+|%20)2026/);
    await expect(page.locator('.vehicle-card').first()).toContainText('M4');

    // Persian digits and keywords normalize to the same structured specs.
    await openPalette(page);
    await pasteIntoPalette(
      page,
      '\u067E\u0648\u0631\u0634\u0647 \u0633\u0627\u0644 \u06F2\u06F0\u06F2\u06F3 \u0642\u062F\u0631\u062A \u06F6\u06F5\u06F0 \u0627\u0633\u0628'
    );
    await expect(smart).toBeVisible();
    const persianList = smart.locator('dl');
    await expect(persianList).toContainText('Porsche');
    await expect(persianList).toContainText('2023');
    await expect(persianList).toContainText('650 hp');

    // Explicit "specs" text with no reliable fields is reported honestly.
    await pasteIntoPalette(page, 'specs');
    await expect(smart).toContainText('No reliable specs were detected.');
    await expect(smart.getByRole('button', { name: 'Apply to search' })).toHaveCount(0);
  });

  test('command palette searches published articles server-side and respects the content flag', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);
    const input = page.locator('.command-input');
    await input.fill('ownership cost');

    const articleItem = page.locator('.command-item', { hasText: 'Five-year ownership cost' });
    await expect(articleItem.first()).toBeVisible({ timeout: 5_000 });
    await expect(articleItem.first()).toContainText('Articles');
    await articleItem.first().click();
    await expect(page).toHaveURL(/\/en\/articles\/ownership-cost-basics$/);
    await expect(page.locator('h1')).toContainText('Five-year ownership cost');

    // Flag disabled: no article search request is sent and no content suggestion appears.
    let contentRequests = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/content/articles?')) contentRequests += 1;
    });
    await context.addCookies([
      { name: 'velora_mock_flag_content.articles', value: '0', url: 'http://127.0.0.1:5175' }
    ]);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);
    await page.locator('.command-input').fill('ownership cost');
    await expect(
      page.locator('.command-item', { hasText: 'Five-year ownership cost' }),
    ).toHaveCount(0);
    await page.waitForTimeout(350);
    expect(contentRequests).toBe(0);
  });

  test('command palette lists article and offline routes only while their public flags are enabled', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await openPalette(page);
    const input = page.locator('.command-input');

    await input.fill('articles');
    await expect(page.locator('.command-item', { hasText: 'Articles & guides' })).toHaveCount(1);
    await input.fill('offline');
    await expect(page.locator('.command-item', { hasText: 'Offline content pack' })).toHaveCount(1);
    await page.keyboard.press('Escape');

    // Flags disabled by the server: the routes are not offered at all.
    await context.addCookies([
      { name: 'velora_mock_flag_content.articles', value: '0', url: 'http://127.0.0.1:5175' },
      { name: 'velora_mock_flag_content.offline-pack', value: '0', url: 'http://127.0.0.1:5175' }
    ]);
    await page.reload();
    await waitForStablePage(page);
    await openPalette(page);
    await input.fill('articles');
    await expect(page.locator('.command-item', { hasText: 'Articles & guides' })).toHaveCount(0);
    await input.fill('offline');
    await expect(page.locator('.command-item', { hasText: 'Offline content pack' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Flag service failure fails closed: content routes stay hidden.
    await context.clearCookies();
    await page.addInitScript(() => {
      const originalFetch = window.fetch;
      window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('/api/v1/platform/feature-flags')) {
          return Promise.reject(new Error('Simulated flag service failure'));
        }
        return originalFetch(input, init);
      }) as typeof window.fetch;
    });
    await page.reload();
    await waitForStablePage(page);
    await openPalette(page);
    await input.fill('articles');
    await expect(page.locator('.command-item', { hasText: 'Articles & guides' })).toHaveCount(0);
    await input.fill('offline');
    await expect(page.locator('.command-item', { hasText: 'Offline content pack' })).toHaveCount(0);
  });
});
