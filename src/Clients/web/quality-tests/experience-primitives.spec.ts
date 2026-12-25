import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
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

test.describe('vehicle card Peek preview', () => {
  test.use({ reducedMotion: 'reduce', hasTouch: true });

  test('opens from card data on focus/click without extra API calls and closes with Escape', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await page.goto('/');
    await waitForStablePage(page);

    const card = page.locator('.vehicle-grid .vehicle-card').first();
    await expect(card).toBeVisible();
    const trigger = card.locator('.vehicle-peek-trigger');
    await expect(trigger).toBeVisible();

    const requests: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('/api/')) requests.push(url);
    });

    await trigger.focus();
    const popover = page.locator('.peek-popover');
    await expect(popover).toBeVisible();
    await expect(popover).toHaveAttribute('role', 'dialog');
    await expect(popover).toHaveAttribute('aria-modal', 'false');
    await expect(popover.locator('.peek-title')).not.toBeEmpty();
    await expect(popover.locator('.peek-specs div')).toHaveCount(3);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(requests).toEqual([]);

    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(1281);
    expect(box!.y + box!.height).toBeLessThanOrEqual(901);

    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(popover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
    await expectNoBlockingAxe(page, 'home with peek preview');
  });

  test('touch viewport opens by tap and closes on outside pointer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await applyFixedTheme(page);
    await page.goto('/');
    await waitForStablePage(page);

    const trigger = page.locator('.vehicle-grid .vehicle-card').first().locator('.vehicle-peek-trigger');
    await trigger.tap();
    const popover = page.locator('.peek-popover');
    await expect(popover).toBeVisible();
    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(391);
    await page.touchscreen.tap(4, 4);
    await expect(popover).toHaveCount(0);
  });
});
