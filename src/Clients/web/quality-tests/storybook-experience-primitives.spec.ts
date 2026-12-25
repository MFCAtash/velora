import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Browser coverage for the F2 experience primitives (Range, PeekPreview,
 * BeforeAfter, ImageReveal) through the built Storybook stories.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

function storyUrl(id: string, locale: 'fa' | 'en' = 'en', theme = 'pearl-daylight'): string {
  const params = new URLSearchParams({
    id,
    viewMode: 'story',
    globals: `theme:${theme};locale:${locale}`
  });
  return `/iframe.html?${params.toString()}`;
}

async function waitForStorybookAxeIdle(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const axe = (window as unknown as { axe?: { _running?: boolean } }).axe;
      return !axe || axe._running !== true;
    },
    undefined,
    { timeout: 30_000 }
  );
}

async function expectNoBlockingAxe(page: Page, label: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    await waitForStorybookAxeIdle(page);
    try {
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .include('#storybook-root')
        .analyze();
      const blocking = results.violations.filter(
        (violation) => violation.impact === 'serious' || violation.impact === 'critical'
      );
      expect(
        blocking.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.map((node) => node.target.join(' '))
        })),
        `serious/critical violations on ${label}`
      ).toEqual([]);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('Axe is already running') || attempt >= 5) throw error;
      await page.waitForTimeout(250 * (attempt + 1));
    }
  }
}

test.describe('experience primitives (Storybook)', () => {
  test('Range exposes output text, aria-valuetext and calm/error states', async ({ page }) => {
    await page.goto(storyUrl('ui-experienceprimitives--range-states'));
    const range = page.locator('#range-harness');
    await expect(range).toHaveAttribute('aria-valuetext', '45%');
    await range.focus();
    await page.keyboard.press('ArrowRight');
    await expect(range).toHaveValue('46');
    await expect(range).toHaveAttribute('aria-valuetext', '46%');
    await expect(page.locator('#storybook-root output[for="range-harness"]')).toHaveText('46%');

    const loading = page.locator('#range-loading');
    await expect(loading).toHaveAttribute('aria-busy', 'true');
    await expect(loading).toBeDisabled();
    await expect(page.locator('#range-error')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#range-disabled')).toBeDisabled();
    await expectNoBlockingAxe(page, 'range states story');
  });

  test('PeekPreview opens on hover/focus, pins on click and closes on Escape or outside pointer', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-experienceprimitives--peek'));
    const trigger = page.locator('#storybook-root button[aria-expanded]');
    const popover = page.locator('.peek-popover');
    await expect(popover).toHaveCount(0);

    await trigger.hover();
    await expect(popover).toBeVisible({ timeout: 2_000 });
    await expect(popover).toHaveAttribute('role', 'dialog');
    await expect(popover).toHaveAttribute('aria-modal', 'false');

    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);

    await trigger.focus();
    await expect(popover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);

    await trigger.click();
    await expect(popover).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.click(5, 5);
    await expect(popover).toHaveCount(0);
    await expectNoBlockingAxe(page, 'peek story closed');
  });

  test('BeforeAfter supports Arrow/Home/End, numeric input, RTL and clip-path', async ({ page }) => {
    await page.goto(storyUrl('ui-experienceprimitives--before-after-story', 'en'));
    const root = page.locator('.before-after');
    const range = page.locator('.before-after-range');
    await expect(root).toHaveAttribute('data-position', '50');
    await range.focus();
    await page.keyboard.press('ArrowRight');
    await expect(root).toHaveAttribute('data-position', '51');
    await page.keyboard.press('Home');
    await expect(root).toHaveAttribute('data-position', '0');
    await page.keyboard.press('End');
    await expect(root).toHaveAttribute('data-position', '100');
    await expect(range).toHaveAttribute('aria-valuetext', '100%');

    const numeric = page.locator('.before-after-number');
    await numeric.fill('25');
    await expect(root).toHaveAttribute('data-position', '25');
    await expect(page.locator('.before-after-after')).toHaveCSS('clip-path', /inset/);
    await expect(page.locator('.before-after-media')).toHaveAttribute('role', 'img');
    await expectNoBlockingAxe(page, 'before after story');

    await page.goto(storyUrl('ui-experienceprimitives--before-after-story', 'fa'));
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const rtlRange = page.locator('.before-after-range');
    await rtlRange.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.before-after')).toHaveAttribute('data-position', '51');
    const clip = await page
      .locator('.before-after-after')
      .evaluate((element) => getComputedStyle(element).clipPath);
    expect(clip).toContain('inset');
    await expectNoBlockingAxe(page, 'before after story rtl');
  });

  test('ImageReveal toggles the detail layer by keyboard and reports state', async ({ page }) => {
    await page.goto(storyUrl('ui-experienceprimitives--image-reveal-story', 'en'));
    const toggle = page.locator('.image-reveal-toggle');
    const root = page.locator('.image-reveal');
    const detail = page.locator('.image-reveal-detail');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(detail).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.image-reveal-status')).toContainText('hidden');

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(root).toHaveAttribute('data-revealed', 'true');
    await expect(detail).not.toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.image-reveal-status')).toContainText('shown');

    await page.keyboard.press('Space');
    await expect(root).toHaveAttribute('data-revealed', 'false');
    await expectNoBlockingAxe(page, 'image reveal story');
  });
});

test.describe('F3 reveal and effect inspector (Storybook)', () => {
  test('Reveal keeps full text in the DOM and stays static in reduced motion', async ({ page }) => {
    await page.goto(storyUrl('experience-motionprimitives--reveal-variants', 'en', 'pearl-daylight'));
    const reveals = page.locator('.reveal');
    await expect(reveals).toHaveCount(3);
    const first = reveals.first();
    await expect(first).toHaveAttribute('data-reveal-variant', 'word');
    await expect(first).toHaveAttribute('data-reveal-state', 'visible');
    const label = await first.getAttribute('aria-label');
    expect(label?.length ?? 0).toBeGreaterThan(0);
    const text = await first.textContent();
    expect(text?.replace(/\s+/g, ' ').trim()).toBe(label);
    // Paragraph reveals are not labelable, so their real text nodes stay exposed.
    const paragraph = reveals.nth(1);
    await expect(paragraph).not.toHaveAttribute('aria-label');
    await expect(paragraph.locator('.reveal-item').first()).not.toHaveAttribute('aria-hidden', 'true');
    expect((await paragraph.textContent())?.trim().length ?? 0).toBeGreaterThan(0);
    const itemStyles = await first.locator('.reveal-item').first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { transform: style.transform, transitionDuration: style.transitionDuration };
    });
    expect(itemStyles.transform).toBe('none');
    expect(itemStyles.transitionDuration).toBe('0s');
    await expectNoBlockingAxe(page, 'reveal variants story');

    await page.goto(storyUrl('experience-motionprimitives--stagger-list', 'en', 'pearl-daylight'));
    const stagger = page.locator('.stagger');
    await expect(stagger).toHaveAttribute('data-reveal-state', 'visible');
    await expect(page.locator('.stagger-item')).toHaveCount(3);
    expect(
      await stagger.evaluate((element) => getComputedStyle(element).getPropertyValue('--stagger-step').trim())
    ).toBe('60ms');
    await expectNoBlockingAxe(page, 'stagger list story');

    await page.goto(storyUrl('experience-motionprimitives--calm-static', 'fa', 'obsidian'));
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await expect(page.locator('.reveal').first()).toHaveAttribute('data-reveal-state', 'visible');
    await expectNoBlockingAxe(page, 'calm static reveal story');
  });

  test('Effect Inspector reports context, effects and pause/resume state', async ({ page }) => {
    await page.goto(storyUrl('experience-effectinspector--default', 'en', 'pearl-daylight'));
    const inspector = page.locator('.effect-inspector');
    await expect(inspector).toBeVisible();
    await expect(inspector.locator('tbody tr')).toHaveCount(3);
    const glow = inspector.locator('[data-inspector-effect="demo-ambient-glow"]');
    await expect(glow).toBeVisible();
    await expect(glow.locator('td').nth(2)).toHaveText('Yes');
    const parallax = inspector.locator('[data-inspector-effect="demo-hero-parallax"]');
    await expect(parallax.locator('td').nth(2)).toHaveText('No');

    const pause = inspector.locator('[data-inspector-action="pause"]');
    await pause.click();
    await expect(inspector.locator('[data-inspector-action="resume"]')).toBeVisible();
    await expect(inspector.locator('[data-inspector-context] div').nth(2).locator('dd')).toHaveText('Yes');
    await expect(glow.locator('td').nth(2)).toHaveText('No');

    await inspector.locator('[data-inspector-action="resume"]').click();
    await expect(inspector.locator('[data-inspector-action="pause"]')).toBeVisible();
    await expect(glow.locator('td').nth(2)).toHaveText('Yes');
    await expectNoBlockingAxe(page, 'effect inspector story');
  });
});

test.describe('experience primitives at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const locale of [
    { code: 'fa', dir: 'rtl' },
    { code: 'en', dir: 'ltr' }
  ] as const) {
    test(`primitives fit in ${locale.dir} without overflow`, async ({ page }) => {
      for (const id of [
        'ui-experienceprimitives--range-states',
        'ui-experienceprimitives--before-after-story',
        'ui-experienceprimitives--image-reveal-story',
        'experience-motionprimitives--reveal-variants',
        'experience-effectinspector--default'
      ]) {
        await page.goto(storyUrl(id, locale.code));
        await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
        const overflow = await page.evaluate(() => {
          const root = document.querySelector('#storybook-root')?.getBoundingClientRect();
          return {
            right: root?.right ?? Number.POSITIVE_INFINITY,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth
          };
        });
        expect(overflow.right).toBeLessThanOrEqual(321);
        expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
      }
    });
  }
});
