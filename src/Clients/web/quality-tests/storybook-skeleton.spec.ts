import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Browser behaviour checks for the shared Skeleton (F2 capability 9), exercised
 * through the built Storybook harness story (UI/Skeleton → Remount harness).
 * Runs under `test:storybook` next to the axe checks.
 */
const HARNESS_URL = '/iframe.html?id=ui-skeleton--harness&viewMode=story';
const CALM_CARDS_URL = '/iframe.html?id=ui-skeleton--calm-vehicle-cards&viewMode=story';
const COMPOSITE_URL = '/iframe.html?id=ui-skeleton--composite&viewMode=story';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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

async function analyzeStoryRoot(page: Page) {
  for (let attempt = 0; ; attempt += 1) {
    await waitForStorybookAxeIdle(page);
    try {
      return await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#storybook-root').analyze();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('Axe is already running') || attempt >= 5) throw error;
      await page.waitForTimeout(250 * (attempt + 1));
    }
  }
}

async function expectNoBlockingAxe(page: Page, label: string): Promise<void> {
  const results = await analyzeStoryRoot(page);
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

async function shapeStyle(page: Page) {
  return page.locator('#storybook-root .ui-skeleton-shape').first().evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      animationName: style.animationName,
      backgroundImage: style.backgroundImage,
      backgroundColor: style.backgroundColor
    };
  });
}

test.describe('skeleton accessibility, keyboard and reduced motion (Storybook harness)', () => {
  test('announces once, exposes no focusable elements and skips the placeholder in tab order', async ({
    page
  }) => {
    await page.goto(HARNESS_URL);
    const skeleton = page.locator('[data-testid="skeleton-host"] .ui-skeleton');
    await expect(skeleton).toHaveAttribute('data-skeleton-state', 'visible');
    await expect(skeleton).toHaveAttribute('role', 'status');
    await expect(skeleton).toHaveAttribute('aria-busy', 'true');
    await expect(skeleton.locator(':scope > .visually-hidden')).toHaveText('Loading vehicles');
    await expect(skeleton.locator(':scope > .ui-skeleton-content')).toHaveAttribute('aria-hidden', 'true');
    await expect(skeleton.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);
    await expect(page.locator('#storybook-root [role="status"]')).toHaveCount(1);

    const style = await shapeStyle(page);
    expect(style.animationName).toBe('none');
    expect(style.backgroundImage).toBe('none');

    await page.getByTestId('focus-before-skeleton').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('focus-after-skeleton')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByTestId('focus-before-skeleton')).toBeFocused();
    await expectNoBlockingAxe(page, 'skeleton harness (reduced motion)');
  });

  test('composite announces exactly once while decorative parts stay aria-hidden', async ({ page }) => {
    await page.goto(COMPOSITE_URL);
    await expect(page.locator('#storybook-root .ui-skeleton[data-skeleton-state="visible"]').first()).toBeVisible();
    await expect(page.locator('#storybook-root [role="status"]')).toHaveCount(1);
    await expect(page.locator('#storybook-root [role="status"]')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#storybook-root [role="status"] > .visually-hidden')).toHaveText(
      'Loading listing'
    );
    const decorative = page.locator('#storybook-root .ui-skeleton[aria-hidden="true"]');
    expect(await decorative.count()).toBeGreaterThan(2);
    await expect(decorative.locator('[role="status"]')).toHaveCount(0);
    await expectNoBlockingAxe(page, 'composite skeleton');
  });
});

test.describe('skeleton delayed reveal, CLS and shimmer (no reduced motion)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('waits ~180ms, reserves its box from the first frame and plays shimmer', async ({ page }) => {
    await page.goto(HARNESS_URL);
    const skeleton = page.locator('[data-testid="skeleton-host"] .ui-skeleton');
    await expect(skeleton).toHaveAttribute('data-skeleton-state', 'visible');

    await page.evaluate(() => {
      const scope = window as unknown as { __skeletonShifts?: number[] };
      scope.__skeletonShifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            scope.__skeletonShifts!.push(shift.value);
          }
        }
      }).observe({ type: 'layout-shift', buffered: false });
    });

    const pending = await page.evaluate(async () => {
      const button = document.querySelector<HTMLButtonElement>('[data-testid="remount-skeleton"]');
      const start = performance.now();
      (window as unknown as { __skeletonStart?: number }).__skeletonStart = start;
      button?.click();
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const node = document.querySelector<HTMLElement>('[data-testid="skeleton-host"] .ui-skeleton');
      const firstChild = node?.querySelector<HTMLElement>('.ui-skeleton-content > *');
      const shape = node?.querySelector<HTMLElement>('.ui-skeleton-shape');
      const rect = node?.getBoundingClientRect();
      const shapeStyle = shape ? getComputedStyle(shape) : null;
      return {
        state: node?.dataset.skeletonState ?? '',
        delay: node?.dataset.skeletonDelay ?? '',
        height: rect?.height ?? 0,
        width: rect?.width ?? 0,
        opacity: firstChild ? getComputedStyle(firstChild).opacity : '',
        animationName: shapeStyle?.animationName ?? '',
        backgroundImage: shapeStyle?.backgroundImage ?? ''
      };
    });

    expect(pending.state).toBe('pending');
    expect(pending.delay).toBe('180');
    expect(pending.height).toBeGreaterThan(240);
    expect(pending.width).toBeGreaterThan(250);
    expect(pending.opacity).toBe('0');
    expect(pending.animationName).toBe('none');
    await expect(skeleton).toHaveAttribute('data-skeleton-state', 'pending');
    await expect(skeleton).toHaveAttribute('aria-busy', 'true');

    const visible = await page.evaluate(async () => {
      const node = document.querySelector<HTMLElement>('[data-testid="skeleton-host"] .ui-skeleton');
      while (node?.dataset.skeletonState !== 'visible') {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      const rect = node.getBoundingClientRect();
      const shape = node.querySelector<HTMLElement>('.ui-skeleton-shape');
      const shapeStyle = shape ? getComputedStyle(shape) : null;
      return {
        elapsed: performance.now() - ((window as unknown as { __skeletonStart?: number }).__skeletonStart ?? 0),
        height: rect.height,
        width: rect.width,
        animationName: shapeStyle?.animationName ?? '',
        backgroundImage: shapeStyle?.backgroundImage ?? ''
      };
    });

    expect(visible.elapsed).toBeGreaterThanOrEqual(150);
    expect(visible.elapsed).toBeLessThanOrEqual(1000);
    expect(visible.height).toBeCloseTo(pending.height, 0);
    expect(visible.width).toBeCloseTo(pending.width, 0);
    expect(visible.animationName).toBe('ui-skeleton-shimmer');
    expect(visible.backgroundImage).toContain('linear-gradient');
    await expect(skeleton).toHaveAttribute('data-skeleton-state', 'visible');
    await expect(skeleton).toHaveAttribute('data-skeleton-visible', 'true');
    await expect(page.locator('[data-testid="skeleton-host"] .ui-skeleton-content > *').first()).toHaveCSS(
      'opacity',
      '1'
    );

    await page.waitForTimeout(350);
    const shiftTotal = await page.evaluate(() => {
      const shifts = (window as unknown as { __skeletonShifts?: number[] }).__skeletonShifts ?? [];
      return shifts.reduce((sum, value) => sum + value, 0);
    });
    expect(shiftTotal).toBe(0);
  });

  test('calm mode disables shimmer and opacity fades while keeping the static token fill', async ({
    page
  }) => {
    await page.goto(CALM_CARDS_URL);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    const skeleton = page.locator('#storybook-root .ui-skeleton');
    await expect(skeleton).toHaveAttribute('data-skeleton-state', 'visible');
    const style = await shapeStyle(page);
    expect(style.animationName).toBe('none');
    expect(style.backgroundImage).toBe('none');
    const tokenColor = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.backgroundColor = 'var(--skeleton-a)';
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    });
    expect(style.backgroundColor).toBe(tokenColor);
    const child = await skeleton
      .locator('.ui-skeleton-content > *')
      .first()
      .evaluate((element) => {
        const computed = getComputedStyle(element);
        return { transition: computed.transitionDuration, opacity: computed.opacity };
      });
    expect(child.transition).toBe('0s');
    expect(child.opacity).toBe('1');
  });
});

test.describe('skeleton RTL, LTR and 320px layouts (Storybook harness)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const locale of [
    { code: 'fa', dir: 'rtl' },
    { code: 'en', dir: 'ltr' }
  ] as const) {
    test(`vehicle card skeleton fits at 320px in ${locale.dir} and passes axe`, async ({ page }) => {
      const params = new URLSearchParams({
        id: 'ui-skeleton--vehicle-cards',
        viewMode: 'story',
        globals: `theme:pearl-daylight;locale:${locale.code}`
      });
      await page.goto(`/iframe.html?${params.toString()}`);
      await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
      const skeleton = page.locator('#storybook-root .ui-skeleton');
      await expect(skeleton).toHaveAttribute('data-skeleton-state', 'visible');
      await expect(skeleton).toHaveClass(/vehicle-grid/);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        rootWidth: document.querySelector('#storybook-root .ui-skeleton')?.getBoundingClientRect().width ?? 0
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
      expect(metrics.rootWidth).toBeLessThanOrEqual(320);
      await expectNoBlockingAxe(page, `vehicle card skeleton ${locale.dir} at 320px`);
    });
  }
});
