import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { MarketPulseDto, MarketPulseSegmentDto } from '../src/api/decision';
import { marketPulseFromDto } from '../src/decision/marketPulse';
import { applyFixedTheme, BASE_URL, waitForStablePage } from './support';

/**
 * F6A public market pulse quality coverage (ADR-037):
 * - the code-owned `decision.market-pulse` flag stays off by default and the endpoint fails
 *   closed with the indistinguishable 404 decision.feature_disabled and no-store;
 * - insufficient samples are stated explicitly and never rendered as zero or an estimate;
 * - sufficient k>=10 groups expose source, as-of, sample, basis, calculation version and
 *   missing markers, with the accessible table as the primary view and no invented sparkline;
 * - the pure mapper rejects under-k or unsupported segments and strips history-free sparklines;
 * - fa/en parity and zero serious/critical axe violations for the section.
 */

function segmentDto(overrides: Partial<MarketPulseSegmentDto> = {}): MarketPulseSegmentDto {
  return {
    dimension: 'bodyType',
    key: 'SUV',
    sampleSize: 12,
    verifiedPriceSample: 12,
    medianPrice: 52_000,
    currency: 'USD',
    medianListingAgeDays: 14.5,
    listingAgeBasis: 'listing_created_at',
    weeklyChangePct: null,
    sparkline: [],
    priceBasis: 'verified_listing_price',
    missing: ['weekly_change_history'],
    ...overrides
  };
}

function pulseDto(overrides: Partial<MarketPulseDto> = {}): MarketPulseDto {
  return {
    asOf: '2026-12-30T10:00:00.000Z',
    basis:
      'public-non-concept-listings-active-or-reference; price=verified-amount; listing-age=created-at',
    calculationVersion: 'market-pulse@1',
    source: 'commerce.listings+commerce.listing_prices+catalog.vehicles',
    minimumSample: 10,
    currency: 'USD',
    hasSufficientData: true,
    segments: [segmentDto()],
    missing: ['weekly_change_history'],
    ...overrides
  };
}

async function marketPulseApi(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/v1/catalog/market-pulse');
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    return {
      status: response.status,
      cacheControl: response.headers.get('cache-control'),
      body
    };
  });
}

async function staffMarketPulseApi(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/v1/catalog/admin/market-pulse');
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    return {
      status: response.status,
      cacheControl: response.headers.get('cache-control'),
      body
    };
  });
}

test.describe('market pulse mapper (pure, ADR-037)', () => {
  test('rejects under-k, unsupported median and history-free sparkline data', () => {
    const view = marketPulseFromDto(
      pulseDto({
        hasSufficientData: true,
        segments: [
          segmentDto({ sparkline: [1, 2, 3] }),
          segmentDto({ dimension: 'bodyType', key: 'Sedan', sampleSize: 9, verifiedPriceSample: 9 }),
          segmentDto({
            dimension: 'bodyType',
            key: 'Coupe',
            medianPrice: 40_000,
            verifiedPriceSample: null
          }),
          segmentDto({ dimension: 'unknown', key: 'Other', sampleSize: 20 }),
          segmentDto({
            dimension: 'fuelType',
            key: 'Electric',
            sampleSize: 10,
            verifiedPriceSample: null,
            medianPrice: null,
            missing: ['verified_price', 'weekly_change_history']
          }),
          segmentDto({
            dimension: 'fuelType',
            key: 'Petrol',
            sampleSize: 16,
            medianPrice: 45_000,
            weeklyChangePct: 2.5,
            sparkline: [45_000, 46_000, 'bad' as unknown as number]
          })
        ]
      })
    );

    expect(view.hasSufficientData).toBe(true);
    expect(view.minimumSample).toBe(10);
    expect(view.segments.map((item) => `${item.dimension}:${item.key}`)).toEqual([
      'bodyType:SUV',
      'fuelType:Electric',
      'fuelType:Petrol'
    ]);
    // No weekly history -> no sparkline, even if a malformed response attached one.
    expect(view.segments[0]?.sparkline).toEqual([]);
    expect(view.segments[0]?.missing).toContain('weekly_change_history');
    // Existing history keeps only finite sparkline points.
    expect(view.segments[2]?.sparkline).toEqual([45_000, 46_000]);
    // Missing verified price stays null with an explicit marker; never zero or estimate.
    expect(view.segments[1]?.medianPrice).toBeNull();
    expect(view.segments[1]?.verifiedPriceSample).toBeNull();
    expect(view.segments[1]?.missing).toContain('verified_price');
  });

  test('fails closed to the explicit insufficient state without segments or zeros', () => {
    const declaredInsufficient = marketPulseFromDto(
      pulseDto({
        hasSufficientData: false,
        segments: [segmentDto()],
        missing: ['insufficient_data', 'verified_price', 'suppressed_small_samples', 'weekly_change_history']
      })
    );
    expect(declaredInsufficient.hasSufficientData).toBe(false);
    expect(declaredInsufficient.segments).toEqual([]);
    expect(declaredInsufficient.missing).toContain('insufficient_data');
    expect(declaredInsufficient.missing).toContain('suppressed_small_samples');

    const emptyButMarkedSufficient = marketPulseFromDto(
      pulseDto({ hasSufficientData: true, segments: [], missing: [] })
    );
    expect(emptyButMarkedSufficient.hasSufficientData).toBe(false);
    expect(emptyButMarkedSufficient.segments).toEqual([]);
    expect(emptyButMarkedSufficient.missing).toContain('insufficient_data');
    expect(emptyButMarkedSufficient.missing).toContain('verified_price');

    const lowThreshold = marketPulseFromDto(
      pulseDto({ minimumSample: 3, segments: [segmentDto({ sampleSize: 5 })], missing: [] })
    );
    expect(lowThreshold.minimumSample).toBe(10);
    expect(lowThreshold.hasSufficientData).toBe(false);
    expect(lowThreshold.segments).toEqual([]);
  });
});

test.describe('public market pulse (F6A / ADR-037)', () => {
  test('flag off hides the component and the endpoint fails closed', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/');
    await waitForStablePage(page);

    await expect(page.locator('.decision-market')).toHaveCount(0);
    const api = await marketPulseApi(page);
    expect(api.status).toBe(404);
    expect(api.cacheControl).toBe('no-store');
    expect(api.body?.code).toBe('decision.feature_disabled');
    expect(api.body?.segments).toBeUndefined();
    expect(api.body?.medianPrice).toBeUndefined();
  });

  test('enabled default fixture states insufficient data explicitly with metadata and markers', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL }
    ]);
    await page.goto('/en/');
    await waitForStablePage(page);

    const section = page.locator('.decision-market');
    await expect(section.getByRole('heading', { name: 'Market pulse' })).toBeVisible();
    const warning = section.locator('.decision-market-insufficient');
    await expect(warning).toContainText('Not enough data for an aggregate view');
    await expect(warning).toContainText('no figure is shown instead of a zero or an estimate');
    await expect(section.locator('.decision-market-table')).toHaveCount(0);
    expect(await section.innerText()).not.toMatch(/0 USD/);

    const meta = section.locator('.decision-market-meta');
    await expect(meta).toContainText('commerce.listings+commerce.listing_prices+catalog.vehicles');
    await expect(meta).toContainText('market-pulse@1');
    await expect(meta).toContainText('At least 10 listings per group');
    await expect(meta).toContainText('public-non-concept-listings-active-or-reference');
    await expect(meta).toContainText('USD');

    const missing = section.locator('.decision-market-missing');
    await expect(missing).toContainText('not enough data', { ignoreCase: true });
    await expect(missing).toContainText('hidden because their sample is below');
    await expect(missing).toContainText('Weekly change history has not been recorded');
    await expect(section).toContainText('aggregated and non-identifying');

    const axe = await new AxeBuilder({ page }).include('.decision-market').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('unavailable state is honest, recovers on retry, and the API carries no identifiers', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL },
      { name: 'velora_mock_fail', value: 'decision', url: BASE_URL }
    ]);
    await page.goto('/en/');
    await waitForStablePage(page);

    const section = page.locator('.decision-market');
    await expect(section.locator('.decision-warning')).toContainText(
      'The decision result is unavailable from the server'
    );
    await context.clearCookies({ name: 'velora_mock_fail' });
    await section.getByRole('button', { name: 'Retry' }).click();
    await expect(section.locator('.decision-market-table tbody tr')).toHaveCount(4);

    const api = await marketPulseApi(page);
    expect(api.status).toBe(200);
    expect(api.cacheControl).toBe('public, max-age=30');
    expect(api.body?.calculationVersion).toBe('market-pulse@1');
    expect(api.body?.minimumSample).toBe(10);
    expect(api.body?.hasSufficientData).toBe(true);
    expect(api.body?.asOf).toBeTruthy();
    expect(api.body?.source).toBeTruthy();
    const bodyText = JSON.stringify(api.body);
    expect(bodyText).not.toMatch(/listingId|sellerId|vin["':]|email|phone/i);
  });

  test('sufficient fixture renders groups, medians, ages, missing markers and an accessible table', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL }
    ]);
    await page.goto('/en/');
    await waitForStablePage(page);

    const section = page.locator('.decision-market');
    const table = section.getByRole('table', {
      name: 'Market pulse aggregate segments with a minimum sample of 10'
    });
    await expect(table).toBeVisible();
    await expect(table.locator('thead th')).toHaveCount(8);
    const rows = table.locator('tbody tr');
    await expect(rows).toHaveCount(4);

    const suv = table.locator('tbody tr', { hasText: 'SUV' });
    await expect(suv).toContainText('Body type');
    await expect(suv).toContainText('12');
    await expect(suv).toContainText('52,000 USD');
    await expect(suv).toContainText('14.5 days');
    await expect(suv).toContainText('Verified listing price');
    await expect(suv).toContainText('Listing creation date');
    await expect(suv).toContainText('Weekly change history has not been recorded');

    const electric = table.locator('tbody tr', { hasText: 'Electric' });
    await expect(electric).toContainText('10');
    await expect(electric).toContainText('Not enough verified prices are recorded');
    expect(await electric.innerText()).not.toMatch(/0 USD/);
    await expect(electric.locator('td.is-missing').first()).toHaveText('Unknown');

    const meta = section.locator('.decision-market-meta');
    await expect(meta).toContainText('At least 10 listings per group');
    await expect(meta).toContainText('market-pulse@1');
    const missing = section.locator('.decision-market-missing');
    await expect(missing).toContainText('hidden because their sample is below');
    await expect(missing).toContainText('Weekly change history has not been recorded');
    // No trend chart is drawn while weekly history is missing.
    await expect(section.locator('svg')).toHaveCount(0);
    const tableText = await table.innerText();
    expect(tableText).not.toMatch(/\bVIN\b|@|listingId/i);

    const axe = await new AxeBuilder({ page }).include('.decision-market').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('Persian locale renders the same aggregate with RTL labels and no axe violations', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL }
    ]);
    await page.goto('/');
    await waitForStablePage(page);

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const section = page.locator('.decision-market');
    await expect(
      section.getByRole('heading', {
        name: '\u0646\u0628\u0636 \u0628\u0627\u0632\u0627\u0631 \u062e\u0648\u062f\u0631\u0648'
      })
    ).toBeVisible();
    await expect(section.locator('table tbody tr')).toHaveCount(4);
    await expect(section).toContainText('\u0628\u062f\u0646\u0647');
    await expect(section).toContainText('\u0633\u0648\u062e\u062a');
    await expect(section).toContainText(
      '\u0642\u06cc\u0645\u062a \u062a\u0623\u06cc\u06cc\u062f\u0634\u062f\u0647\u0654 \u0622\u06af\u0647\u06cc'
    );
    await expect(section).toContainText(
      '\u062a\u0627\u0631\u06cc\u062e \u0627\u06cc\u062c\u0627\u062f \u0622\u06af\u0647\u06cc'
    );
    await expect(section).toContainText(
      '\u062f\u0627\u062f\u0647\u200c\u0647\u0627\u06cc \u0646\u0627\u0645\u0648\u062c\u0648\u062f'
    );
    expect(await section.innerText()).toMatch(/[\u06F0-\u06F9]/);
    expect(await section.innerText()).not.toMatch(/0 USD/);

    const axe = await new AxeBuilder({ page }).include('.decision-market').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });
});

test.describe('staff market pulse view (F6A / ADR-037)', () => {
  test('staff endpoint requires authentication, Catalog:read and the flag, and is never cached', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en/');
    await waitForStablePage(page);

    // Anonymous caller is rejected before any aggregate is read.
    const anonymous = await staffMarketPulseApi(page);
    expect(anonymous.status).toBe(401);
    expect(anonymous.body?.segments).toBeUndefined();

    // Staff role without Catalog:read (Support) gets 403.
    await context.addCookies([
      { name: 'velora_mock_staff', value: '1', url: BASE_URL },
      { name: 'velora_mock_role', value: 'Support', url: BASE_URL },
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL }
    ]);
    const forbidden = await staffMarketPulseApi(page);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body?.segments).toBeUndefined();

    // DataReviewer has Catalog:read; the flag still fails closed with the same 404.
    await context.addCookies([
      { name: 'velora_mock_role', value: 'DataReviewer', url: BASE_URL },
      { name: 'velora_mock_flag_decision.market-pulse', value: '0', url: BASE_URL }
    ]);
    const disabled = await staffMarketPulseApi(page);
    expect(disabled.status).toBe(404);
    expect(disabled.cacheControl).toBe('no-store');
    expect(disabled.body?.code).toBe('decision.feature_disabled');

    await context.addCookies([
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL }
    ]);
    const allowed = await staffMarketPulseApi(page);
    expect(allowed.status).toBe(200);
    expect(allowed.cacheControl).toBe('no-store');
    expect(allowed.body?.calculationVersion).toBe('market-pulse@1');
    expect(allowed.body?.minimumSample).toBe(10);
    expect(allowed.body?.hasSufficientData).toBe(true);
    const bodyText = JSON.stringify(allowed.body);
    expect(bodyText).not.toMatch(/listingId|sellerId|vin["':]|email|phone/i);
  });

  test('admin console renders the staff aggregate table and refresh control with zero axe violations', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([
      { name: 'velora_mock_staff', value: '1', url: BASE_URL },
      { name: 'velora_mock_role', value: 'Admin', url: BASE_URL },
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL }
    ]);
    await page.goto('/en/admin');
    await waitForStablePage(page);

    const panel = page.locator('#admin-market-pulse');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Market pulse — staff view' })).toBeVisible();
    await expect(panel).toContainText('same k>=10 suppression');
    const table = panel.getByRole('table', {
      name: 'Market pulse aggregate segments with a minimum sample of 10'
    });
    await expect(table).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(4);
    await expect(panel.locator('.decision-market-meta')).toContainText('market-pulse@1');
    await expect(panel.locator('.decision-market-meta')).toContainText(
      'commerce.listings+commerce.listing_prices+catalog.vehicles'
    );
    await expect(panel.locator('.decision-market-missing')).toContainText(
      'Weekly change history has not been recorded'
    );
    await expect(panel.getByRole('button', { name: 'Refresh' })).toBeVisible();
    await expect(panel).toContainText('Access is enforced server-side by the Catalog:read permission');
    expect(await table.innerText()).not.toMatch(/\bVIN\b|@|listingId/i);

    const axe = await new AxeBuilder({ page }).include('#admin-market-pulse').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('staff panel surfaces flag-off as disabled and missing Catalog:read as denied', async ({
    page,
    context
  }) => {
    await applyFixedTheme(page);
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
    await page.goto('/en/admin');
    await waitForStablePage(page);

    const panel = page.locator('#admin-market-pulse');
    await expect(panel.locator('.decision-warning')).toContainText(
      'This decision feature is not available right now.'
    );
    await expect(panel.locator('.decision-market-table')).toHaveCount(0);

    await context.addCookies([
      { name: 'velora_mock_role', value: 'Support', url: BASE_URL },
      { name: 'velora_mock_flag_decision.market-pulse', value: '1', url: BASE_URL },
      { name: 'velora_mock_market_pulse', value: 'sufficient', url: BASE_URL }
    ]);
    await page.reload();
    await waitForStablePage(page);
    const deniedPanel = page.locator('#admin-market-pulse');
    await expect(deniedPanel.locator('.decision-warning')).toContainText(
      'Your account is not permitted to read the staff market pulse.'
    );
    await expect(deniedPanel.locator('table')).toHaveCount(0);
  });
});
