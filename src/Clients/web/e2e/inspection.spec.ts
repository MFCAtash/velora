import { expect, test } from '@playwright/test';

test('inspection section never invents a condition when no report is recorded', async ({ page }) => {
  await page.goto('/vehicles/bmw-m5-g90-2026');

  const section = page.locator('section.inspection');
  // The report is requested once the below-the-fold section approaches the viewport.
  await section.scrollIntoViewIfNeeded();
  await expect(section).toBeVisible();
  await expect(section.locator('h2')).not.toHaveText('');

  // With no recorded inspection the honest empty state is shown: no gauge, no score.
  await expect(section.locator('.inspection-empty h3')).not.toHaveText('');
  await expect(section.locator('.inspection-gauge')).toHaveCount(0);
  await expect(section.locator('.inspection-score-caption')).toHaveCount(0);

  // The section still explains exactly what an inspection covers.
  await expect(section.locator('.inspection-checklist li')).toHaveCount(6);

  // The section is a standalone print sheet with branded print chrome.
  await expect(section).toHaveAttribute('data-print-sheet', 'inspection');
  await expect(section.locator('.print-brand-head .print-brand-lockup')).toHaveAttribute('src', '/logo-mono.svg');
  await expect(section.locator('.print-watermark')).toHaveAttribute('src', '/velora-watermark.svg');
});
