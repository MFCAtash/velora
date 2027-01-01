import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Public content + feature-flag quality coverage (P1/P2/C1/C3) against MSW fixtures:
 * - gated article routes fail closed while loading or on error and respect server flags;
 * - the article reader renders structured blocks safely, tracks reading progress and
 *   falls back to an explicitly saved offline copy;
 * - the offline pack stores only public articles in its dedicated cache bucket;
 * - the admin flag panel edits only allowlisted public flags with ETag preconditions.
 */

test.describe('public feature flags and articles (P1/C1/C3)', () => {
  test('gated article routes respect server flags and fail closed on flag errors', async ({ page, context }) => {
    await applyFixedTheme(page);
    await page.goto('/en/articles');
    await waitForStablePage(page);
    await expect(page.getByRole('heading', { name: 'Articles & guides' })).toBeVisible();
    await expect(page.locator('.article-card')).toHaveCount(3);

    await context.addCookies([
      { name: 'velora_mock_flag_content.articles', value: '0', url: 'http://127.0.0.1:5175' }
    ]);
    await page.reload();
    await waitForStablePage(page);
    await expect(page.getByRole('heading', { name: 'This section is coming soon' })).toBeVisible();
    await expect(page.locator('.article-card')).toHaveCount(0);
  });

  test('flag service failure keeps gated routes closed', async ({ page }) => {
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
    await applyFixedTheme(page);
    await page.goto('/en/articles');
    await waitForStablePage(page);
    await expect(page.getByRole('heading', { name: 'Feature status is unavailable' })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('stays safely off');
    await expect(page.locator('.article-card')).toHaveCount(0);
  });

  test('article list, reader blocks and reading progress are accessible', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/articles');
    await waitForStablePage(page);

    const indexAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      indexAxe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);

    await page.getByRole('link', { name: 'A practical guide to comparing trim levels' }).first().click();
    await expect(page).toHaveURL(/\/en\/articles\/trim-comparison-guide$/);
    await expect(page.getByRole('heading', { name: 'A practical guide to comparing trim levels' })).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Reading progress' })).toBeVisible();
    await expect(page.locator('.article-steps li')).toHaveCount(3);
    await expect(page.locator('.article-callout')).toContainText('Data honesty principle');
    await expect(page).toHaveTitle(/A practical guide to comparing trim levels/);

    const readerAxe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      readerAxe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('article reader reports a missing article honestly', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/articles/does-not-exist');
    await waitForStablePage(page);
    await expect(page.getByText('This article was not found.')).toBeVisible();
    await expect(
      page.getByRole('alert').getByRole('link', { name: 'Back to articles' })
    ).toBeVisible();
  });
});

test.describe('explicit opt-in offline pack (C3)', () => {
  test('stores only public articles in its own cache bucket and serves a saved article offline', async ({
    page
  }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch;
      window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('/api/v1/content/articles/trim-comparison-guide')) {
          return Promise.reject(new Error('Simulated lost article API response'));
        }
        return originalFetch(input, init);
      }) as typeof window.fetch;
    });
    await applyFixedTheme(page);
    await page.goto('/en/offline');
    await waitForStablePage(page);
    await expect(page.getByRole('heading', { name: 'Offline content pack' })).toBeVisible();
    await expect(page.getByText('No offline pack is saved yet.')).toBeVisible();

    await page.getByRole('button', { name: 'Save public content for offline reading' }).click();
    await expect(page.getByText('Public pack saved for offline reading.')).toBeVisible();
    await expect(page.getByText('Ready for offline reading')).toBeVisible();

    const cacheSnapshot = await page.evaluate(async () => {
      const names = await window.caches.keys();
      const packNames = names.filter((name) => name.startsWith('velora-offline-pack-'));
      const entries = await Promise.all(
        packNames.map(async (name) => {
          const cache = await window.caches.open(name);
          const requests = await cache.keys();
          return { name, urls: requests.map((request) => new URL(request.url).pathname) };
        })
      );
      return { packNames, entries };
    });

    expect(cacheSnapshot.packNames).toEqual(['velora-offline-pack-2026-12-24.1']);
    const urls = cacheSnapshot.entries[0]?.urls ?? [];
    expect(urls).toContain('/__velora_offline_pack__/meta.json');
    expect(urls.some((url) => url.startsWith('/__velora_offline_pack__/article/en/'))).toBeTruthy();
    expect(urls.filter((url) => url.startsWith('/api/'))).toEqual([]);

    // The article API request rejects (see init script): the reader must use the saved public copy.
    await page.goto('/en/articles/trim-comparison-guide');
    await waitForStablePage(page);
    await expect(page.getByRole('heading', { name: 'A practical guide to comparing trim levels' })).toBeVisible();
    await expect(page.getByText(/Saved offline copy/)).toBeVisible();

    await page.goto('/en/offline');
    await waitForStablePage(page);
    await page.getByRole('button', { name: 'Delete saved pack' }).click();
    await expect(page.getByText('Offline pack deleted.')).toBeVisible();
    const remaining = await page.evaluate(() =>
      window.caches.keys().then((names) => names.filter((name) => name.startsWith('velora-offline-pack-')))
    );
    expect(remaining).toEqual([]);
  });

  test('offline pack page has no serious or critical accessibility violations', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/offline');
    await waitForStablePage(page);
    const axe = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });
});

test.describe('admin feature flags (P2)', () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: 'http://127.0.0.1:5175' }]);
  });

  test('lists public allowlist flags only and saves with an ETag precondition', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en/admin');
    await waitForStablePage(page);

    const section = page.locator('#admin-flags');
    await expect(section).toBeVisible();
    const rows = section.locator('tbody tr');
    await expect(rows).toHaveCount(7);
    await expect(section).not.toContainText('experience.');

    const row = section.locator('tbody tr', { hasText: 'decision.tco' });
    await expect(row).toContainText('Disabled');
    await row.getByRole('button', { name: 'Edit' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Edit flag decision.tco');
    await dialog.getByLabel('Enabled', { exact: true }).check();
    await dialog.getByLabel('Rollout percentage (0–100)').fill('100');
    await dialog.getByRole('button', { name: 'Save change' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(section.getByText('Feature flag updated.')).toBeVisible();
    await expect(row).toContainText('Enabled');
    await expect(row).toContainText('100%');

    const axe = await new AxeBuilder({ page }).include('#admin-flags').analyze();
    expect(
      axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    ).toEqual([]);
  });

  test('a concurrent change closes the editor and explains the reload', async ({ page, context }) => {
    await applyFixedTheme(page);
    await page.goto('/en/admin');
    await waitForStablePage(page);

    const section = page.locator('#admin-flags');
    const row = section.locator('tbody tr', { hasText: 'content.reading' });
    await row.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await context.addCookies([{ name: 'velora_mock_fail', value: 'flag-conflict', url: 'http://127.0.0.1:5175' }]);
    await dialog.getByRole('button', { name: 'Save change' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(
      section.getByRole('alert').filter({ hasText: 'The flag changed in the meantime; the latest version was reloaded.' })
    ).toBeVisible();
  });
});
