import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  applyUnknownSuggestion,
  parseStructuredSearch,
  removeSearchSegment,
  replaceSearchSegment
} from '../src/search/structuredSearch';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * I-13 Persian structured search quality coverage.
 * - Pure rule-based parser: normalization, ordered typed segments, honest price parsing,
 *   unknown suggestions and segment removal/editing (no LLM, no network).
 * - Home integration against MSW: structured chips/editing, URL sync, derived API params,
 *   fallback residual search, result announcement, RTL and axe.
 * Persian/Arabic test strings use unicode escapes to keep lint:i18n's UI-copy guard strict.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Reusable test queries.
const BMW = '\u0628\u06CC\u200C\u0627\u0645\u200C\u0648';
const SEDAN = '\u0633\u062F\u0627\u0646';
const COUPE = '\u06A9\u0648\u067E\u0647';
const YEAR_FA = '\u06F2\u06F0\u06F2\u06F6';
const MERCEDES_AR = '\u0645\u0631\u0633\u064A\u062F\u0633';
const YEAR_AR = '\u0662\u0660\u0662\u0666';
const PLUGIN_HYBRID = '\u067E\u0644\u0627\u06AF\u06CC\u0646 \u0647\u06CC\u0628\u0631\u06CC\u062F';
const DUAL_CLUTCH = '\u062F\u0648 \u06A9\u0644\u0627\u0686\u0647';
const SUV = '\u0634\u0627\u0633\u06CC\u200C\u0628\u0644\u0646\u062F';
const PRICE_FA = `\u0632\u06CC\u0631 \u06F2\u06F0\u06F0 \u0647\u0632\u0627\u0631 \u062F\u0644\u0627\u0631`;
const REMOVE_M4 = '\u062D\u0630\u0641 \u00ABM4\u00BB';
const EDIT_M4 = '\u0648\u06CC\u0631\u0627\u06CC\u0634 \u00ABM4\u00BB';

async function expectNoBlockingAxe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  );
  expect(
    blocking.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({ target: node.target.join(' '), summary: node.failureSummary }))
    })),
    `serious/critical violations on ${label}`
  ).toEqual([]);
}

async function trackCatalogVehicleRequests(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const originalFetch = window.fetch;
    const urls: string[] = [];
    (window as unknown as { __catalogVehicleUrls: string[] }).__catalogVehicleUrls = urls;
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/v1/catalog/vehicles?')) urls.push(url);
      return originalFetch(input, init);
    }) as typeof window.fetch;
  });
}

async function lastCatalogVehicleQuery(page: Page): Promise<URLSearchParams> {
  const urls = await page.evaluate(
    () => (window as unknown as { __catalogVehicleUrls: string[] }).__catalogVehicleUrls
  );
  expect(urls.length).toBeGreaterThan(0);
  const last = urls[urls.length - 1] ?? '';
  return new URL(last, 'http://127.0.0.1:5175').searchParams;
}

test.describe('I-13 structured search parser', () => {
  test('normalizes Persian/Arabic text, digits, ZWNJ and diacritics into ordered typed segments', () => {
    const parsed = parseStructuredSearch(
      `\u0628\u064A\u200C\u0627\u0645\u200C\u0648 M4 ${YEAR_FA} ${SEDAN} \u0628\u0646\u0632\u064A\u0646\u064A \u0627\u062A\u0648\u0645\u0627\u062A\u064A\u06A9`
    );

    expect(parsed.segments.map((segment) => segment.kind)).toEqual([
      'brand',
      'model',
      'year',
      'body',
      'fuel',
      'transmission'
    ]);
    expect(parsed.filters).toEqual({
      brand: 'bmw',
      model: 'm4',
      year: 2026,
      bodyType: 'Sedan',
      fuelType: 'Petrol',
      transmission: 'automatic'
    });
    expect(parsed.residual).toBe('');
    expect(parsed.unknownTerms).toEqual([]);
    expect(parsed.price).toBeNull();
    expect(parsed.normalized).toContain('2026');

    // Segment offsets slice the user's raw text so chips stay removable/editable in order.
    const model = parsed.segments[1];
    expect(model?.raw).toBe('M4');
    expect(parsed.segments[2]?.raw).toBe(YEAR_FA);
    const withoutModel = removeSearchSegment(parsed.raw, model!);
    const reparsed = parseStructuredSearch(withoutModel);
    expect(reparsed.filters.model).toBeUndefined();
    expect(reparsed.filters.brand).toBe('bmw');
    expect(reparsed.filters.year).toBe(2026);
    expect(reparsed.segments).toHaveLength(5);

    // Editing the model preserves the rest of the query and resolves the new structured model.
    const edited = replaceSearchSegment(parsed.raw, model!, 'X5 M');
    const editedParse = parseStructuredSearch(edited);
    expect(editedParse.filters.model).toBe('x5-m');
    expect(editedParse.filters.bodyType).toBe('Sedan');
    expect(editedParse.segments.find((segment) => segment.kind === 'model')?.raw).toBe('X5 M');
  });

  test('matches Arabic letter variants, diacritics and Persian/Arabic digits for brands and years', () => {
    const arabicBrand = parseStructuredSearch(`${MERCEDES_AR} ${YEAR_AR}`);
    expect(arabicBrand.filters).toEqual({ brand: 'mercedes-benz', year: 2026 });
    expect(arabicBrand.segments.map((segment) => segment.kind)).toEqual(['brand', 'year']);

    const diacritics = parseStructuredSearch(
      '\u0628\u0650\u06CC \u0627\u064E\u0645 \u0648 M4'
    );
    expect(diacritics.filters.brand).toBe('bmw');
    expect(diacritics.filters.model).toBe('m4');

    const zwnjBody = parseStructuredSearch(SUV);
    expect(zwnjBody.filters.bodyType).toBe('SUV');

    const yearSuffix = parseStructuredSearch(
      `\u067E\u0648\u0631\u0634\u0647 911 GT3 RS \u0645\u062F\u0644 ${YEAR_FA} ${COUPE}`
    );
    expect(yearSuffix.filters).toMatchObject({
      brand: 'porsche',
      model: '911-gt3-rs',
      year: 2026,
      bodyType: 'Coupe'
    });
    expect(yearSuffix.segments.map((segment) => segment.kind)).toEqual([
      'brand',
      'model',
      'year',
      'body'
    ]);
  });

  test('uses longest lexicon phrases so model names and plug-in hybrid are not split into body/fuel words', () => {
    const amg = parseStructuredSearch('\u0645\u0631\u0633\u062F\u0633 AMG GT 63 Coupe');
    expect(amg.filters).toEqual({ brand: 'mercedes-benz', model: 'amg-gt-63-coupe' });
    expect(amg.segments.map((segment) => segment.kind)).toEqual(['brand', 'model']);

    const plugIn = parseStructuredSearch(`BMW ${PLUGIN_HYBRID}`);
    expect(plugIn.filters).toEqual({ brand: 'bmw', fuelType: 'Plug-in Hybrid' });

    const pdk = parseStructuredSearch(
      `\u067E\u0648\u0631\u0634\u0647 911 GT3 RS ${DUAL_CLUTCH}`
    );
    expect(pdk.filters).toEqual({
      brand: 'porsche',
      model: '911-gt3-rs',
      transmission: 'dual-clutch'
    });
  });

  test('parses price expressions only to report honestly and never as a catalog filter', () => {
    const parsed = parseStructuredSearch(`${BMW} ${PRICE_FA}`);
    expect(parsed.filters).toEqual({ brand: 'bmw' });
    expect(parsed.segments.map((segment) => segment.kind)).toEqual(['brand', 'price']);
    expect(parsed.price).toMatchObject({ raw: PRICE_FA, amount: 200_000, currency: 'USD' });
    expect(parsed.residual).toBe('');
    expect('price' in parsed.filters).toBe(false);

    const toman = parseStructuredSearch(
      `\u0642\u06CC\u0645\u062A \u06F2\u06F0\u06F0 \u0645\u06CC\u0644\u06CC\u0648\u0646 \u062A\u0648\u0645\u0627\u0646`
    );
    expect(toman.filters).toEqual({});
    expect(toman.price).toMatchObject({ amount: 200_000_000, currency: 'IRT' });
    expect(toman.residual).toBe('');

    // A bare number is not treated as a price without a cue or currency.
    const bare = parseStructuredSearch('BMW 500');
    expect(bare.price).toBeNull();
    expect(bare.filters).toEqual({ brand: 'bmw' });
    expect(bare.residual).toBe('500');
  });

  test('keeps unknown terms as residual free-text search and offers local lexicon suggestions', () => {
    const parsed = parseStructuredSearch('BMV M4 zzzz');
    expect(parsed.segments.map((segment) => segment.kind)).toEqual(['unknown', 'model', 'unknown']);
    expect(parsed.residual).toBe('BMV zzzz');
    expect(parsed.filters).toEqual({ model: 'm4' });

    const typo = parsed.segments[0]!;
    expect(typo.raw).toBe('BMV');
    expect(typo.suggestions[0]).toMatchObject({
      kind: 'brand',
      value: 'bmw',
      label: 'BMW',
      replacement: 'BMW'
    });
    const applied = applyUnknownSuggestion(parsed.raw, typo, typo.suggestions[0]!);
    expect(applied).toBe('BMW M4 zzzz');
    const reparsed = parseStructuredSearch(applied);
    expect(reparsed.segments.map((segment) => segment.kind)).toEqual(['brand', 'model', 'unknown']);
    expect(reparsed.residual).toBe('zzzz');

    const pureUnknown = parseStructuredSearch('zzz');
    expect(pureUnknown.filters).toEqual({});
    expect(pureUnknown.residual).toBe('zzz');
  });

  test('sanitizes control characters and bounds query length without storing anything', () => {
    const parsed = parseStructuredSearch('BMW\u0000\u001fM4');
    expect(parsed.raw).toBe('BMW M4');
    expect(parsed.filters).toEqual({ brand: 'bmw', model: 'm4' });

    const long = parseStructuredSearch(`BMW ${'x'.repeat(200)}`);
    expect(long.raw.length).toBeLessThanOrEqual(120);
    expect(long.filters.brand).toBe('bmw');
  });
});

test.describe('I-13 Persian structured search UI', () => {
  test('derives structured API filters from a Persian query, removes/edits chips and restores URL state', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await trackCatalogVehicleRequests(page);
    const query = `${BMW} M4 ${YEAR_FA} ${COUPE}`;
    await page.goto(`/?search=${encodeURIComponent(query)}`);
    await waitForStablePage(page);

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const searchInput = page.locator('.search-input');
    await expect(searchInput).toHaveValue(query);
    await expect(searchInput).toHaveAttribute('dir', 'auto');

    const chips = page.locator('.search-chips .search-chip');
    await expect(chips).toHaveCount(4);
    await expect(chips.nth(0)).toContainText(BMW);
    await expect(chips.nth(1)).toContainText('M4');
    await expect(chips.nth(2)).toContainText(YEAR_FA);
    await expect(chips.nth(3)).toContainText(COUPE);
    await expect(chips.nth(1)).toHaveAttribute('aria-label', REMOVE_M4);

    // Structured tokens are sent as filters, not as free-text search.
    await expect(page.locator('.vehicle-card').first()).toContainText('M4');
    const params = await lastCatalogVehicleQuery(page);
    expect(params.get('brand')).toBe('bmw');
    expect(params.get('model')).toBe('m4');
    expect(params.get('year')).toBe('2026');
    expect(params.get('bodyType')).toBe('Coupe');
    expect(params.get('search') ?? '').toBe('');

    // Result summary is a polite live region that announces the query.
    const summary = page.locator('.search-summary');
    await expect(summary).toHaveAttribute('role', 'status');
    await expect(summary).toHaveAttribute('aria-atomic', 'true');
    await expect(summary).toContainText('M4');

    // Removing the model chip keeps the remaining tokens in order and updates the URL.
    await chips.nth(1).click();
    await expect(searchInput).toHaveValue(`${BMW} ${YEAR_FA} ${COUPE}`);
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(3);
    await expect(page).not.toHaveURL(/M4/);
    await expect(page.locator('.vehicle-card').first()).toBeVisible();

    // Editing a chip replaces that raw segment and re-parses the structured filters.
    await page.goto('/?search=M4');
    await waitForStablePage(page);
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(1);
    await page.getByRole('button', { name: EDIT_M4 }).click();
    const editor = page.locator('.search-chip-input');
    await expect(editor).toBeFocused();
    await editor.fill('X5 M');
    await editor.press('Enter');
    await expect(page.locator('.search-input')).toHaveValue('X5 M');
    await expect(page).toHaveURL(/[?&]search=X5(\+|%20)M/);
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(1);
    await expect(page.locator('.vehicle-card').first()).toContainText('X5 M');
    const editedParams = await lastCatalogVehicleQuery(page);
    expect(editedParams.get('model')).toBe('x5-m');
  });

  test('normalizes Arabic/Persian variants for brand, fuel, body, transmission and year and reaches matching results', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await trackCatalogVehicleRequests(page);
    await page.goto('/');
    await waitForStablePage(page);

    const searchInput = page.locator('.search-input');
    const arabicQuery = `${MERCEDES_AR} ${YEAR_AR}`;
    await searchInput.fill(arabicQuery);
    await expect(page.locator('.vehicle-card').first()).toContainText('Mercedes-Benz');
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(2);
    const arabicParams = await lastCatalogVehicleQuery(page);
    expect(arabicParams.get('brand')).toBe('mercedes-benz');
    expect(arabicParams.get('year')).toBe('2026');
    expect(arabicParams.get('search') ?? '').toBe('');

    // Fuel/body/transmission aliases map to canonical facet values (BMW XM: SUV PHEV dual-clutch).
    const structuredQuery = `${BMW} ${PLUGIN_HYBRID} ${DUAL_CLUTCH} ${SUV} ${YEAR_FA}`;
    await searchInput.fill(structuredQuery);
    await expect(page.locator('.vehicle-card').first()).toContainText('XM');
    const chips = page.locator('.search-chips .search-chip');
    await expect(chips).toHaveCount(5);
    const params = await lastCatalogVehicleQuery(page);
    expect(params.get('brand')).toBe('bmw');
    expect(params.get('fuelType')).toBe('Plug-in Hybrid');
    expect(params.get('bodyType')).toBe('SUV');
    expect(params.get('transmission')).toBe('dual-clutch');
    expect(params.get('year')).toBe('2026');
    expect(params.get('search') ?? '').toBe('');

    // Explicit facet controls stay synchronized with parsed tokens.
    await page.locator('.brand-chips .chip').first().click();
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(4);
    await expect(page.locator('.search-input')).toHaveValue(
      `${PLUGIN_HYBRID} ${DUAL_CLUTCH} ${SUV} ${YEAR_FA}`
    );
    await expect(page).not.toHaveURL(/brand=/);
  });

  test('offers local suggestions for unknown terms, explains price honestly and keeps free-text fallback', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await trackCatalogVehicleRequests(page);

    // Unknown typo: chip + suggestion; applying it resolves the brand filter locally.
    await page.goto('/en?search=BMV%20M4');
    await waitForStablePage(page);
    const chips = page.locator('.search-chips .search-chip');
    await expect(chips).toHaveCount(2);
    await expect(chips.nth(0)).toContainText('BMV');
    const hint = page.locator('.search-structured-hint');
    await expect(hint).toBeVisible();
    const applySuggestion = hint.getByRole('button', { name: 'Replace with \u201CBMW\u201D' });
    await expect(applySuggestion).toBeVisible();
    await applySuggestion.click();
    await expect(page.locator('.search-input')).toHaveValue('BMW M4');
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(2);
    await expect(page.locator('.vehicle-card').first()).toContainText('M4');
    const brandParams = await lastCatalogVehicleQuery(page);
    expect(brandParams.get('brand')).toBe('bmw');
    expect(brandParams.get('model')).toBe('m4');

    // Unknown residual still reaches the existing server search path.
    await page.goto('/en?search=BMW%20zzzz-no-match');
    await waitForStablePage(page);
    await expect(page.locator('.state-box')).toBeVisible();
    const residualParams = await lastCatalogVehicleQuery(page);
    expect(residualParams.get('brand')).toBe('bmw');
    expect(residualParams.get('search')).toBe('zzzz-no-match');

    // Price is parsed, shown as unavailable honestly, never sent to Catalog (ADR-006).
    await page.goto(`/en?search=${encodeURIComponent(`BMW ${PRICE_FA}`)}`);
    await waitForStablePage(page);
    const note = page.locator('.search-structured-note');
    await expect(note).toHaveAttribute('role', 'note');
    await expect(note).toContainText(PRICE_FA);
    await expect(note).toContainText('reference-only');
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(2);
    await expect(page.locator('.vehicle-card').first()).toContainText('BMW');
    const priceParams = await lastCatalogVehicleQuery(page);
    expect(priceParams.get('brand')).toBe('bmw');
    expect(priceParams.get('search') ?? '').toBe('');
    expect([...priceParams.keys()].some((key) => key.toLowerCase().includes('price'))).toBe(false);

    const priceChip = page.locator('.search-chips .search-chip', { hasText: PRICE_FA });
    await priceChip.click();
    await expect(page.locator('.search-input')).toHaveValue('BMW');
    await expect(page.locator('.search-structured-note')).toHaveCount(0);
    await expect(page.locator('.search-chips .search-chip')).toHaveCount(1);
  });

  test('restores structured URL parameters as removable/editable chips and passes them to the API', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await trackCatalogVehicleRequests(page);
    await page.goto('/en?model=model-y&year=2026&transmission=single-speed');
    await waitForStablePage(page);

    const chips = page.locator('.search-chips .search-chip');
    await expect(chips).toHaveCount(3);
    await expect(chips.nth(0)).toContainText('model-y');
    await expect(chips.nth(1)).toContainText('2026');
    await expect(chips.nth(2)).toContainText('single-speed');
    await expect(page.locator('.vehicle-card').first()).toContainText('Model Y');
    const params = await lastCatalogVehicleQuery(page);
    expect(params.get('model')).toBe('model-y');
    expect(params.get('year')).toBe('2026');
    expect(params.get('transmission')).toBe('single-speed');

    // Removing a URL-backed chip clears only that parameter.
    await chips.nth(1).click();
    await expect(page).not.toHaveURL(/year=/);
    await expect(chips).toHaveCount(2);
    await expect(page.locator('.vehicle-card').first()).toContainText('Model Y');

    // Editing a URL-backed chip writes the new parameter value.
    await page.getByRole('button', { name: 'Edit \u201Cmodel-y\u201D' }).click();
    const editor = page.locator('.search-chip-input');
    await editor.fill('model-3');
    await editor.press('Enter');
    await expect(page).toHaveURL(/[?&]model=model-3/);
    await expect(page.locator('.vehicle-card').first()).toContainText('Model 3');
  });

  test('keeps structured chips, hints and price note accessible in Persian RTL', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/?search=${encodeURIComponent(`BMV ${PRICE_FA}`)}`);
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('.search-structured-hint')).toBeVisible();
    await expect(page.locator('.search-structured-note')).toBeVisible();
    await expectNoBlockingAxe(page, 'structured search chips and notes (fa)');

    // Keyboard order moves from the search combobox to the first removable chip.
    const searchInput = page.locator('.search-input');
    await searchInput.focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.search-chips .search-chip').first()).toBeFocused();
  });
});
