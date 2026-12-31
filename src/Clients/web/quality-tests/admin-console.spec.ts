import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { applyFixedTheme, BASE_URL, waitForStablePage } from './support';

/**
 * Staff overview honesty (item 26): every KPI and panel is read from an existing endpoint and
 * distinguishes three states instead of collapsing them into zero or "no data": allowed reads,
 * RBAC denials (401/403) and server/network errors. The header shows the browser-side last
 * refreshed time and provides a manual refresh; it is never labelled as server data freshness.
 */
test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
});

function kpiValue(page: Page, label: string) {
  return page
    .locator('.admin-kpi')
    .filter({ has: page.locator('span', { hasText: new RegExp(`^${label}$`) }) })
    .locator('b');
}

test('denied and failed resources are distinct and never rendered as zero or "nothing to show"', async ({
  page,
  context
}) => {
  await applyFixedTheme(page);
  await context.addCookies(
    [
      'velora_mock_admin_fail_leads-forbidden',
      'velora_mock_admin_fail_quotations-error',
      'velora_mock_admin_fail_orders-error',
      'velora_mock_admin_fail_listings-error'
    ].map((name) => ({ name, value: '1', url: BASE_URL }))
  );

  await page.goto('/en/admin');
  await waitForStablePage(page);

  await expect(page.locator('.admin-head')).toContainText('Last refreshed:');
  await expect(kpiValue(page, 'Listings')).toHaveText('Unavailable');
  await expect(kpiValue(page, 'Leads')).toHaveText('No access');
  await expect(kpiValue(page, 'Quotations')).toHaveText('Unavailable');
  await expect(kpiValue(page, 'Orders')).toHaveText('Unavailable');

  await expect(page.locator('.admin-chart')).toContainText(
    'Your account is not permitted to read this section.'
  );

  const listings = page.locator('#admin-listings');
  await expect(listings).toContainText(
    'This section could not be loaded from the server; no data is shown.'
  );
  await expect(listings).not.toContainText('Nothing to show.');
  await expect(listings.locator('.admin-count')).toHaveCount(0);

  // The publication read is still allowed and remains rendered independently.
  await expect(page.locator('#admin-publication tbody tr').first()).toBeVisible();

  const axe = await new AxeBuilder({ page })
    .include('.admin-head')
    .include('#admin-overview')
    .include('.admin-chart')
    .include('#admin-listings')
    .analyze();
  expect(
    axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
  ).toEqual([]);
});

test('a leads server error is reported as unavailable in the chart and refresh re-reads the data', async ({
  page,
  context
}) => {
  await applyFixedTheme(page);
  await context.addCookies([
    { name: 'velora_mock_admin_fail_leads-error', value: '1', url: BASE_URL }
  ]);
  let leadReads = 0;
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.url().endsWith('/api/v1/commerce/sales/leads')) {
      leadReads += 1;
    }
  });

  await page.goto('/en/admin');
  await waitForStablePage(page);

  await expect(kpiValue(page, 'Leads')).toHaveText('Unavailable');
  await expect(page.locator('.admin-chart')).toContainText(
    'This section could not be loaded from the server; no data is shown.'
  );
  await expect(page.locator('.admin-chart')).not.toContainText(
    'Your account is not permitted to read this section.'
  );
  await expect(page.locator('.admin-chart')).not.toContainText('No data recorded yet to draw the chart.');
  const readsBeforeRefresh = leadReads;
  expect(readsBeforeRefresh).toBeGreaterThanOrEqual(1);

  await page.getByRole('button', { name: 'Refresh data' }).click();
  await expect(page.locator('#admin-overview')).toBeVisible();
  await expect(page.locator('.admin-head')).toContainText('Last refreshed:');
  await expect.poll(() => leadReads).toBeGreaterThan(readsBeforeRefresh);
});

test('chart explains its window, total and peak in text and the accessible image label', async ({
  page,
  context
}) => {
  await applyFixedTheme(page);
  await context.addCookies([{ name: 'velora_mock_admin_leads', value: '1', url: BASE_URL }]);
  await page.goto('/en/admin');
  await waitForStablePage(page);

  const chart = page.locator('.admin-chart');
  await expect(chart.locator('.admin-chart-note')).toContainText(
    'Leads recorded over the last 8 weeks. 8 bars from oldest to newest;'
  );
  await expect(chart.locator('.admin-bars')).toHaveAttribute(
    'aria-label',
    /Leads recorded over the last 8 weeks\. 8 bars from oldest to newest; \d+ leads total, peak \d+ in week \d+\./
  );
});
