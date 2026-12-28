import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Staff publication workflow (B-05) against MSW fixtures. This proves the admin console
 * renders the staff queue, checklist and transition controls; the real API is covered by
 * `CatalogVehiclePublicationApiTests` and the auth gate by its 401/403 cases.
 */
test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: 'http://127.0.0.1:5175' }]);
});

test('staff opens the publication queue, reads a checklist and submits a draft for review', async ({ page }) => {
  await applyFixedTheme(page);
  let submitIfMatch = '';
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/submit-review')) {
      submitIfMatch = request.headers()['if-match'] ?? '';
    }
  });
  await page.goto('/en/admin');
  await waitForStablePage(page);

  const section = page.locator('#admin-publication');
  await expect(section).toBeVisible();
  const row = section.locator('tbody tr', { hasText: 'BMW' });
  await expect(row).toContainText('Draft');
  await row.getByRole('button', { name: 'Checklist' }).click();

  const detail = section.locator('.admin-publication-detail');
  await expect(detail).toContainText('Ready to publish');
  await expect(detail).toContainText('Taxonomy link');
  await expect(detail).toContainText('Submit for review');

  const axe = await new AxeBuilder({ page }).include('#admin-publication').analyze();
  expect(axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')).toEqual([]);

  await detail.getByRole('button', { name: 'Submit for review' }).click();
  await expect(row).toContainText('In review');
  await expect(detail).toContainText('Publish');
  expect(submitIfMatch).toBe('"vehicle-bmw-m5-g90-2026-1"');
});

test('a blocked checklist disables publish and explains the blocker', async ({ page }) => {
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);

  const section = page.locator('#admin-publication');
  const row = section.locator('tbody tr', { hasText: 'Mercedes-Benz' });
  await row.getByRole('button', { name: 'Checklist' }).click();

  const detail = section.locator('.admin-publication-detail');
  await expect(detail).toContainText('Has blockers');
  const publish = detail.getByRole('button', { name: 'Publish' });
  await expect(publish).toBeDisabled();
  await expect(publish).toHaveAttribute('title', 'Resolve the checklist blockers first.');
});

test('a stale publication precondition reloads the latest state and asks for review instead of overwriting', async ({ page, context }) => {
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);

  const section = page.locator('#admin-publication');
  const row = section.locator('tbody tr', { hasText: 'Mercedes-Benz' });
  await row.getByRole('button', { name: 'Checklist' }).click();
  const detail = section.locator('.admin-publication-detail');
  await expect(detail.getByRole('button', { name: 'Reject' })).toBeVisible();

  // Simulate another editor changing the vehicle between this tab's read and write.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'publication-stale', url: 'http://127.0.0.1:5175' }]);
  await detail.getByRole('button', { name: 'Reject' }).click();

  const conflict = detail.locator('.admin-publication-conflict');
  await expect(conflict).toBeVisible();
  await expect(conflict).toContainText('Another editor changed this vehicle at the same time.');
  await expect(row).toContainText('In review');
  await expect(conflict.getByRole('button', { name: 'Reviewed' })).toBeVisible();

  // The refreshed checklist carries the new ETag, so an explicit retry now succeeds.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'none', url: 'http://127.0.0.1:5175' }]);
  await conflict.getByRole('button', { name: 'Reviewed' }).click();
  await expect(conflict).toHaveCount(0);
  await detail.getByRole('button', { name: 'Reject' }).click();
  await expect(row).toContainText('Rejected');
  await expect(detail.getByRole('button', { name: 'Submit for review' })).toBeVisible();
});
