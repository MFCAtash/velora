import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { applyExperienceCookie, applyFixedTheme, waitForStablePage } from './support';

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

test.describe('F4 identity ornaments in showcase', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('renders calm-safe ornaments and caps Canvas DPR while keeping text contrast', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');

    const orosi = page.locator('.orosi-light');
    await expect(orosi).toBeVisible();
    await expect(orosi).toHaveAttribute('aria-hidden', 'true');
    await expect(orosi).toHaveCSS('pointer-events', 'none');

    const girih = page.locator('.girih-divider');
    await expect(girih).toBeVisible();
    await expect(girih).toHaveAttribute('aria-hidden', 'true');
    await expect(girih.locator('svg')).toHaveAttribute('aria-hidden', 'true');

    const canvas = page.locator('.particle-field-canvas');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    const canvasMetrics = await canvas.evaluate((element) => {
      const node = element as HTMLCanvasElement;
      const rect = node.getBoundingClientRect();
      return {
        width: node.width,
        height: node.height,
        cssWidth: rect.width,
        cssHeight: rect.height,
        pointerEvents: getComputedStyle(node.parentElement ?? node).pointerEvents
      };
    });
    expect(canvasMetrics.cssWidth).toBeGreaterThan(0);
    expect(canvasMetrics.cssHeight).toBeGreaterThan(0);
    expect(canvasMetrics.width).toBeLessThanOrEqual(Math.ceil(canvasMetrics.cssWidth * 1.5) + 1);
    expect(canvasMetrics.height).toBeLessThanOrEqual(Math.ceil(canvasMetrics.cssHeight * 1.5) + 1);
    expect(canvasMetrics.pointerEvents).toBe('none');
    await expectNoBlockingAxe(page, 'home showcase ornaments');

    // Opt-in seasonal accent persists in a first-party cookie and is clearable
    // from the Privacy Center with the rest of the appearance preferences.
    await page.locator('.pref-summary').click();
    await page.locator('[data-season-option="spring"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-season', 'spring');
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'velora_season')?.value).toBe('spring');

    await page.locator('[data-privacy-open="true"]').click();
    const privacy = page.locator('.privacy-dialog');
    await expect(privacy).toBeVisible();
    // The dialog's short pop-in animates opacity; let it settle before axe measures contrast
    // so a slow worker cannot sample a mid-animation frame as a colour-contrast failure.
    await privacy.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined)))
    );
    await expect(
      privacy.locator('[data-privacy-category="appearance"] .privacy-cookie-list')
    ).toContainText('velora_season');
    await privacy.locator('[data-privacy-clear="appearance"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-season', 'spring');
    expect((await page.context().cookies()).some((cookie) => cookie.name === 'velora_season')).toBe(false);
    await expectNoBlockingAxe(page, 'privacy center with seasonal accent cleared');
  });

  test('calm mode keeps ornaments and particle Canvas off even without reduced motion', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'calm', calm: true });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await expect(page.locator('.particle-field-canvas')).toHaveCount(0);
    await expect(page.locator('.orosi-light')).toBeHidden();
    await expect(page.locator('.girih-divider')).toBeHidden();
  });

  test('particle Canvas is registered with Motion Director and released out of view or on unmount', async ({
    page
  }) => {
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en?motionDebug=1');
    await waitForStablePage(page);
    await expect(page.locator('.particle-field-canvas')).toHaveCount(1);

    const mounted = await page.evaluate(
      () => window.__veloraMotionDirector?.snapshot().mountedIds ?? []
    );
    expect(mounted.some((id) => id.startsWith('ambient-golden-dust-'))).toBe(true);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('.particle-field-canvas')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('.particle-field-canvas')).toHaveCount(1);

    await page.goto('/en/catalog');
    await waitForStablePage(page);
    await expect(page.locator('.particle-field-canvas')).toHaveCount(0);
    const afterUnmount = await page.evaluate(
      () => window.__veloraMotionDirector?.snapshot().mountedIds ?? []
    );
    expect(afterUnmount.some((id) => id.startsWith('ambient-golden-dust-'))).toBe(false);
  });

  test('Save-Data keeps the particle Canvas off', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: { saveData: true }
      });
    });
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('.particle-field-canvas')).toHaveCount(0);
  });
});

test.describe('F4 identity ornaments under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('reduced motion removes ornaments and Canvas', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await expect(page.locator('.particle-field-canvas')).toHaveCount(0);
    await expect(page.locator('.orosi-light')).toBeHidden();
    await expect(page.locator('.girih-divider')).toBeHidden();
  });
});
