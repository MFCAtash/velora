import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * D3 compare sharing quality coverage against MSW fixtures:
 * - URL `ids` (and `diff`) drive a shared comparison without relying on local state;
 * - the difference-only toggle and summary stay in the URL and in the share link;
 * - share copy works or fails honestly, and the QR code is rendered inline;
 * - removal in link mode edits the URL, single/failed vehicles are handled honestly;
 * - a comparison with all-equal rows reports "no differences" instead of inventing some.
 */

const M5 = 'bmw-m5-g90-2026';
const M4 = 'bmw-m4-competition-2026';
const SHARE_INPUT = 'Share link address';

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

test.describe('D3 compare sharing, difference view and diff-only mode', () => {
  test('loads a shared link, summarises differences, toggles diff-only and keeps a shareable link + QR', async ({
    page
  }) => {
    await stubClipboard(page);
    await applyFixedTheme(page);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Compare vehicles' })).toBeVisible();
    await expect(page.locator('.compare-note[role="status"]')).toContainText('Comparison loaded from link.');
    const headers = page.locator('.compare-vehicle-header strong');
    await expect(headers).toHaveCount(2);
    await expect(headers.nth(0)).toHaveText('BMW M5');
    await expect(headers.nth(1)).toHaveText('BMW M4 Competition');
    await expect(page.locator('.compare-table tbody tr')).toHaveCount(16);

    // Missing data is labelled honestly and reflected in the summary caveat.
    await expect(page.locator('.compare-table td.is-missing').first()).toContainText('Unknown — no data');
    await expect(page.locator('.compare-summary-missing')).toContainText(
      'Some data is unknown; the summary relies only on available data.'
    );
    const summaryCount = page.locator('.compare-summary-count');
    await expect(summaryCount).toContainText('differences across 16 rows');
    const diffCount = Number(((await summaryCount.textContent()) ?? '').match(/\d+/)?.[0]);
    expect(diffCount).toBeGreaterThan(0);
    expect(diffCount).toBeLessThan(16);

    const shareInput = page.getByLabel(SHARE_INPUT);
    await expect(shareInput).toHaveValue(
      /\/en\/compare\?ids=bmw-m5-g90-2026%2Cbmw-m4-competition-2026$/
    );
    await expect(page.getByRole('img', { name: 'QR code for the comparison link' })).toBeVisible();

    // Keyboard toggle of "Differences only" filters rows and stays in the URL + share link.
    const diffToggle = page.getByLabel('Differences only');
    await diffToggle.focus();
    await page.keyboard.press('Space');
    await expect(diffToggle).toBeChecked();
    await expect(page).toHaveURL(/[?&]diff=1/);
    await expect(page.locator('.compare-table tbody tr')).toHaveCount(diffCount);
    await expect(page.locator('.compare-toggle-note')).toContainText('Only differing rows are shown.');
    await expect(page.getByRole('rowheader', { name: /Concept/ })).toHaveCount(0);
    await expect(page.getByRole('rowheader', { name: /Power/ })).toBeVisible();
    await expect(shareInput).toHaveValue(
      /\/en\/compare\?ids=bmw-m5-g90-2026%2Cbmw-m4-competition-2026&diff=1$/
    );

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.locator('.compare-share-status')).toContainText('Link copied.');
    expect(
      await page.evaluate(() => (window as unknown as { __copied: string | null }).__copied)
    ).toBe(await shareInput.inputValue());

    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('reports a failed copy honestly when the clipboard API rejects', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('clipboard denied');
          }
        }
      });
    });
    await applyFixedTheme(page);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('alert')).toContainText('Copy failed; copy the address manually.');
    await expect(page.locator('.compare-share-status.is-error')).toBeVisible();
  });

  test('removing a vehicle from a shared link updates the URL and clearing returns to the empty state', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await page.locator('.compare-vehicle-header').first().getByRole('button', { name: 'Remove' }).click();
    await expect(page).toHaveURL(new RegExp(`[?&]ids=${M4}(?:$|&)`));
    await expect(page).not.toHaveURL(new RegExp(M5));
    const headers = page.locator('.compare-vehicle-header strong');
    await expect(headers).toHaveCount(1);
    await expect(headers.first()).toHaveText('BMW M4 Competition');

    // With a single vehicle there is nothing to diff: no summary and no diff-only toggle.
    await expect(page.locator('.compare-summary')).toHaveCount(0);
    await expect(page.getByLabel('Differences only')).toHaveCount(0);
    await expect(page.locator('.compare-table tbody tr')).toHaveCount(16);
    await expect(page.getByLabel(SHARE_INPUT)).toHaveValue(
      /\/en\/compare\?ids=bmw-m4-competition-2026$/
    );

    await page.getByRole('button', { name: 'Clear compare' }).click();
    await expect(page).not.toHaveURL(/[?&]ids=/);
    await expect(page.locator('.state-box')).toContainText('Select at least one vehicle to compare.');
    await expect(page.locator('.compare-note[role="status"]')).toHaveCount(0);
    await expect(page.locator('.compare-table')).toHaveCount(0);
  });

  test('a failing shared id keeps the loaded vehicle visible and explains the failure', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/en/compare?ids=${M5},does-not-exist`);
    await waitForStablePage(page);

    await expect(page.getByRole('alert')).toContainText('Some vehicles failed to load.');
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    const headers = page.locator('.compare-vehicle-header strong');
    await expect(headers).toHaveCount(1);
    await expect(headers.first()).toHaveText('BMW M5');
    await expect(page.locator('.compare-table tbody tr')).toHaveCount(16);
    await expect(page.locator('.compare-summary')).toHaveCount(0);
  });

  test('reports no differences when every compared row is equal', async ({ page }) => {
    // Serve the M5 detail for the M4 id too, so every compared row is identical.
    await page.addInitScript(() => {
      const originalFetch = window.fetch;
      window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith('/api/v1/catalog/vehicles/bmw-m4-competition-2026')) {
          return originalFetch(url.replace('bmw-m4-competition-2026', 'bmw-m5-g90-2026'), init);
        }
        return originalFetch(input, init);
      }) as typeof window.fetch;
    });
    await applyFixedTheme(page);
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await expect(page.locator('.compare-vehicle-header strong')).toHaveCount(2);
    await expect(page.locator('.compare-summary-count')).toContainText('0 differences across 16 rows');
    await expect(page.locator('.compare-summary-empty')).toContainText(
      'No differences were found among these vehicles in the available rows.'
    );

    await page.getByLabel('Differences only').check();
    await expect(page).toHaveURL(/[?&]diff=1/);
    await expect(page.locator('.compare-table')).toHaveCount(0);
    await expect(page.locator('.state-box')).toContainText(
      'No differences were found among these vehicles in the available rows.'
    );
    await expect(page.getByLabel(SHARE_INPUT)).toHaveValue(
      /\/en\/compare\?ids=bmw-m5-g90-2026%2Cbmw-m4-competition-2026&diff=1$/
    );
  });

  test('local compare selection still drives the page without URL ids and shares the same ids', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const cards = page.locator('.vehicle-card');
    await expect(cards.first()).toBeVisible();
    await cards.nth(0).locator('.icon-chip').nth(1).click();
    await expect(cards.nth(0).locator('.icon-chip').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await cards.nth(1).locator('.icon-chip').nth(1).click();
    await expect(cards.nth(1).locator('.icon-chip').nth(1)).toHaveAttribute('aria-pressed', 'true');

    await page.locator('.compare-dock').getByRole('link', { name: 'Compare' }).click();
    await expect(page).toHaveURL(/\/en\/compare$/);
    await expect(page.locator('.compare-note[role="status"]')).toHaveCount(0);
    await expect(page.locator('.compare-vehicle-header strong')).toHaveCount(2);
    await expect(page.getByLabel('Differences only')).toBeVisible();
    const shareValue = await page.getByLabel(SHARE_INPUT).inputValue();
    expect(shareValue).toMatch(/\/en\/compare\?ids=[a-z0-9-]+%2C[a-z0-9-]+$/);
  });

  test('clearing a shared link also removes any hidden local selection', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    const cards = page.locator('.vehicle-card');
    await expect(cards.first()).toBeVisible();
    await cards.nth(0).locator('.icon-chip').nth(1).click();
    await cards.nth(1).locator('.icon-chip').nth(1).click();
    await expect(cards.nth(1).locator('.icon-chip').nth(1)).toHaveAttribute('aria-pressed', 'true');

    // The shared link takes precedence; clearing it must not reveal the hidden local pair.
    await page.goto(`/en/compare?ids=${M5},${M4}`);
    await waitForStablePage(page);
    await expect(page.locator('.compare-vehicle-header strong')).toHaveCount(2);
    await page.locator('main').getByRole('button', { name: 'Clear compare' }).click();
    await expect(page).not.toHaveURL(/[?&]ids=/);
    await expect(page.locator('.state-box')).toContainText('Select at least one vehicle to compare.');
    await expect(page.locator('.compare-table')).toHaveCount(0);

    await page.goto('/en/compare');
    await waitForStablePage(page);
    await expect(page.locator('.state-box')).toContainText('Select at least one vehicle to compare.');
    await expect(page.locator('.compare-table')).toHaveCount(0);
  });
});
