import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { en } from '../src/i18n/messages';
import { applyFixedTheme, waitForStablePage } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoBlockingAxe(page: import('@playwright/test').Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  );
  expect(
    blocking.map((violation) => ({ id: violation.id, impact: violation.impact })),
    `serious/critical violations on ${label}`
  ).toEqual([]);
}

test.describe('onboarding tour and shortcuts help', () => {
  test('tour steps, finishes into a cookie and replays from preferences', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en?tour=1');
    await waitForStablePage(page);

    const dialog = page.locator('[data-onboarding-tour="true"]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAttribute('data-onboarding-step', '1');
    await expect(page).not.toHaveURL(/tour=1/);
    await expect(page.locator('[data-onboarding-next="true"]')).toBeFocused();

    await page.locator('[data-onboarding-next="true"]').click();
    await expect(dialog).toHaveAttribute('data-onboarding-step', '2');
    await page.locator('[data-onboarding-back="true"]').click();
    await expect(dialog).toHaveAttribute('data-onboarding-step', '1');
    await expect(page.locator('[data-onboarding-back="true"]')).toBeDisabled();

    await page.locator('[data-onboarding-next="true"]').click();
    await page.locator('[data-onboarding-next="true"]').click();
    await expect(dialog).toHaveAttribute('data-onboarding-step', '3');
    await expect(page.locator('[data-onboarding-next="true"]')).toHaveText(en['onboarding.finish']);
    await page.locator('[data-onboarding-next="true"]').click();
    await expect(dialog).toHaveCount(0);

    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'velora_onboarding')?.value).toBe('done');

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-tour-open="true"]').click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('data-onboarding-step', '1');
    await page.locator('[data-onboarding-skip="true"]').click();
    await expect(dialog).toHaveCount(0);
    const afterSkip = await page.context().cookies();
    expect(afterSkip.find((cookie) => cookie.name === 'velora_onboarding')?.value).toBe('skipped');
  });

  test('? opens the shortcuts dialog, ignores typing, closes on Escape and restores focus', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const dialog = page.locator('[data-shortcuts-dialog="true"]');
    await expect(dialog).toHaveCount(0);

    await page.locator('.brand-mark').focus();
    await page.keyboard.press('?');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.locator('.shortcuts-row')).toHaveCount(4);
    await expect(dialog.locator('kbd')).toContainText(['Ctrl/⌘ + K', '?', 'Esc', 'Ctrl/⌘ + Z']);
    await expectNoBlockingAxe(page, 'shortcuts dialog');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.brand-mark')).toBeFocused();

    // Typing `?` inside a text field must not open the dialog.
    await page.locator('.header-command').click();
    await expect(page.locator('.command-palette')).toBeVisible();
    await page.locator('.command-input').fill('?');
    await expect(dialog).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.command-palette')).toHaveCount(0);

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-shortcuts-open="true"]').click();
    await expect(dialog).toBeVisible();
    await page.locator('[data-shortcuts-close="true"]').click();
    await expect(dialog).toHaveCount(0);
  });

  test('vehicle card tooltips link to their trigger and close on Escape', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const card = page.locator('.vehicle-grid .vehicle-card').first();
    await expect(card).toBeVisible();
    const favorite = card.locator('.icon-chip').first();
    await favorite.focus();

    const tooltip = page.locator('[role="tooltip"]');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText(en['discovery.favorite']);
    const describedBy = await favorite.getAttribute('aria-describedby');
    const tooltipId = await tooltip.getAttribute('id');
    expect(describedBy?.split(' ')).toContain(tooltipId);

    await page.keyboard.press('Escape');
    await expect(tooltip).toHaveCount(0);
    await expect(favorite).not.toHaveAttribute('aria-describedby', new RegExp(tooltipId ?? '^$'));
    await expectNoBlockingAxe(page, 'vehicle card with tooltip');
  });
});
