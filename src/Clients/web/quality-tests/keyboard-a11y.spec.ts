import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Keyboard and overlay accessibility against mock data (no backend). These tests
 * complement the route-level axe sweep: they open real interactive surfaces (skip
 * link, command palette, confirmation dialog) and verify focus entry, focus trap,
 * Escape handling, focus restoration and axe while the overlay is open.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoBlockingAxe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  );
  expect(
    blocking.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary
      }))
    })),
    `serious/critical violations on ${label}`
  ).toEqual([]);
}

const skipLinkLocales: Array<{ code: string; path: string; expected: string | RegExp }> = [
  { code: 'en', path: '/en', expected: 'Skip to main content' },
  { code: 'fa', path: '/', expected: /[\u0600-\u06FF]/ }
];

for (const locale of skipLinkLocales) {
  test(`skip link is the first tab stop and moves focus to main content (${locale.code})`, async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(locale.path);
    await waitForStablePage(page);
    await page.keyboard.press('Tab');

    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await expect(skip).toHaveText(locale.expected);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main-content$/);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? '')).toBe('main-content');
  });
}

test.describe('command palette keyboard interaction', () => {
  test('opens with Ctrl+K, traps focus, moves the active option and restores focus to the launcher on Escape', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const launcher = page.locator('.header-command');
    await expect(launcher).toBeVisible();
    await launcher.click();

    const palette = page.locator('.command-palette');
    const input = page.locator('.command-input');
    const close = page.locator('.command-close');
    await expect(palette).toBeVisible();
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    // Only two focusable controls live inside the palette: the input and close button.
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(input).toBeFocused();

    const initialActive = await input.getAttribute('aria-activedescendant');
    expect(initialActive).toBeTruthy();
    const itemCount = await page.locator('.command-item').count();
    expect(itemCount).toBeGreaterThan(1);

    await page.keyboard.press('ArrowDown');
    const nextActive = await input.getAttribute('aria-activedescendant');
    expect(nextActive).toBeTruthy();
    expect(nextActive).not.toBe(initialActive);
    await expect(page.locator('.command-item[aria-selected="true"]')).toHaveCount(1);
    await expect(page.locator(`#${nextActive}`)).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('End');
    const lastActive = await input.getAttribute('aria-activedescendant');
    expect(lastActive).toBeTruthy();
    expect(lastActive).not.toBe(initialActive);
    await page.keyboard.press('Home');
    await expect.poll(() => input.getAttribute('aria-activedescendant')).toBe(initialActive);

    await input.fill('no-such-page-xyz');
    await expect(page.locator('.command-item')).toHaveCount(0);
    const empty = page.locator('.command-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toHaveAttribute('role', 'status');
    // The empty state replaces the listbox, so the combobox must not point at a missing element.
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).not.toHaveAttribute('aria-controls');

    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);
    await expect(launcher).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });

  test('opens from the keyboard shortcut in Persian RTL', async ({ page }) => {
    await applyFixedTheme(page, { theme: 'obsidian' });
    await page.goto('/');
    await waitForStablePage(page);

    await page.keyboard.press('Control+k');
    await expect(page.locator('.command-palette')).toBeVisible();
    const input = page.locator('.command-input');
    await expect(input).toBeFocused();
    await expect(page.locator('.command-item').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('.command-palette')).toHaveCount(0);
  });
});

const paletteScenarios: Array<{ name: string; path: string; theme: 'pearl-daylight' | 'ivory-sand' }> = [
  { name: 'en, pearl-daylight', path: '/en', theme: 'pearl-daylight' },
  { name: 'fa, ivory-sand', path: '/', theme: 'ivory-sand' }
];

for (const scenario of paletteScenarios) {
  test(`open command palette passes axe (${scenario.name})`, async ({ page }) => {
    await applyFixedTheme(page, { theme: scenario.theme });
    await page.goto(scenario.path);
    await waitForStablePage(page);
    await page.keyboard.press('Control+k');
    await expect(page.locator('.command-palette')).toBeVisible();
    await expect(page.locator('.command-input')).toBeFocused();
    await expectNoBlockingAxe(page, `open command palette (${scenario.name})`);
  });
}

test.describe('StepUpDialog keyboard interaction', () => {
  test('traps focus, closes on Escape, restores focus and passes axe in a light palette', async ({ page }) => {
    await applyFixedTheme(page, { theme: 'pearl-daylight' });
    await page.goto('/en/styleguide');
    await waitForStablePage(page);

    const trigger = page.getByRole('button', { name: 'Open confirmation dialog' });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();

    const dialog = page.locator('.step-up-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAttribute('aria-describedby');

    const cancel = dialog.locator('.step-up-actions button').first();
    const confirm = dialog.locator('.step-up-actions button').last();
    await expect(confirm).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    await page.keyboard.press('Tab');
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(confirm).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(confirm).toBeFocused();

    await expectNoBlockingAxe(page, 'open StepUpDialog (en, pearl-daylight)');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });
});
