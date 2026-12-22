import { expect, test, type Page } from '@playwright/test';
import { waitForStablePage } from './support';

/**
 * Print system checks against MSW mock data. The print dialog is stubbed so the
 * sheet target and the `@media print` layout can be asserted in a real browser:
 * brochure and inspection report isolate themselves, the brand print kit prints
 * its A4 letterhead sheet, and pages without sheets are not hidden.
 */

async function stubPrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = window as unknown as { __printCount?: number };
    state.__printCount = 0;
    window.print = () => {
      state.__printCount = (state.__printCount ?? 0) + 1;
    };
  });
}

async function printCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __printCount?: number }).__printCount ?? 0);
}

test('vehicle detail isolates brochure and inspection prints with branded paper chrome', async ({ page }) => {
  await stubPrint(page);
  await page.goto('/vehicles/bmw-m5-g90-2026');
  await waitForStablePage(page);

  const inspection = page.locator('section.inspection');
  await inspection.scrollIntoViewIfNeeded();
  await expect(inspection.locator('.inspection-gauge')).toBeVisible();

  // A direct Ctrl+P (no target) prints only the default brochure sheet.
  await page.emulateMedia({ media: 'print' });
  const brochure = page.locator('.brochure-paper');
  await expect(brochure).toBeVisible();
  await expect(inspection).toBeHidden();
  await expect(brochure.locator('.print-brand-head .print-brand-lockup')).toBeVisible();
  await expect(brochure.locator('.print-watermark')).toBeVisible();
  await expect(brochure.locator('.print-brand-foot')).toBeVisible();
  await expect(page.locator('.site-header')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // The brochure button marks its sheet before opening the dialog.
  await page.locator('.brochure-actions button.button-primary').click();
  expect(await printCount(page)).toBe(1);
  await expect(page.locator('html')).toHaveAttribute('data-print-target', 'brochure');

  // The inspection button switches the target and prints the inspection sheet alone.
  await page.locator('.inspection-download').click();
  expect(await printCount(page)).toBe(2);
  await expect(page.locator('html')).toHaveAttribute('data-print-target', 'inspection');

  await page.emulateMedia({ media: 'print' });
  await expect(inspection).toBeVisible();
  await expect(brochure).toBeHidden();
  await expect(inspection.locator('.print-brand-head .print-brand-lockup')).toBeVisible();
  await expect(inspection.locator('.print-watermark')).toBeVisible();
  await expect(inspection.locator('.print-brand-foot')).toBeVisible();
  await expect(inspection.locator('.inspection-download')).toBeHidden();
  await expect(inspection.locator('.inspection-row').first()).toBeVisible();
  // The dark-theme report is remapped onto the light paper palette for print.
  await expect(inspection.locator('.inspection-row-label').first()).toHaveCSS('color', 'rgb(23, 24, 28)');
  expect(await inspection.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('brand print kit previews and prints the A4 letterhead sheet with mono lockup and watermark', async ({ page }) => {
  await stubPrint(page);
  await page.goto('/styleguide');
  await waitForStablePage(page);

  const kit = page.locator('[data-brand-print-kit]');
  await kit.scrollIntoViewIfNeeded();
  await expect(kit).toBeVisible();

  const sheet = kit.locator('.brand-print-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('data-print-sheet', 'brand-sheet');
  await expect(sheet).toHaveAttribute('data-print-default', 'true');

  const lockup = kit.locator('[data-brand-print-lockup]');
  await expect(lockup).toHaveAttribute('src', '/logo-mono.svg');
  await expect(lockup).toHaveAttribute('alt', /VELORA/);
  await expect
    .poll(async () => lockup.evaluate((node: Element) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(sheet.locator('.brand-print-watermark')).toHaveAttribute('src', '/velora-watermark.svg');

  await kit.locator('button.button-primary').click();
  expect(await printCount(page)).toBe(1);
  await expect(page.locator('html')).toHaveAttribute('data-print-target', 'brand-sheet');

  await page.emulateMedia({ media: 'print' });
  await expect(sheet).toBeVisible();
  await expect(lockup).toBeVisible();
  await expect(sheet.locator('.brand-print-watermark')).toBeVisible();
  await expect(kit.locator('.brand-print-kit-head')).toBeHidden();
  await expect(page.locator('.brand-playground > .card').first()).toBeHidden();
});

test('pages without a print sheet are not hidden in print', async ({ page }) => {
  await page.goto('/');
  await waitForStablePage(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeVisible();
});
