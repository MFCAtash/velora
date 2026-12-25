import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { BASE_URL, applyExperienceCookie, applyFixedTheme } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOCK_STAFF_COOKIE = 'velora_mock_staff';

async function expectNoBlockingAxe(page: Page, label: string, includeSelector?: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (includeSelector) builder.include(includeSelector);
  const results = await builder.analyze();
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

/**
 * Hold matching API calls open until the test releases them, so the delayed
 * skeleton stays observable regardless of CPU or dev-server speed. Patching
 * `window.fetch` runs before any app request and above MSW's service worker.
 */
async function holdFetch(page: Page, fragments: string[]): Promise<void> {
  await page.addInitScript((initial: string[]) => {
    const original = window.fetch.bind(window);
    const held = new Set<string>(initial);
    const waiters: Array<() => void> = [];
    const control = {
      hold(next: string[]) {
        for (const fragment of next) held.add(fragment);
      },
      release(next?: string[]) {
        if (next) for (const fragment of next) held.delete(fragment);
        else held.clear();
        const pending = waiters.splice(0, waiters.length);
        for (const wake of pending) wake();
      }
    };
    (window as unknown as { __skeletonFetchControl?: typeof control }).__skeletonFetchControl = control;
    window.fetch = async function patched(
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      while (Array.from(held).some((fragment) => url.includes(fragment))) {
        await new Promise<void>((resolve) => {
          waiters.push(resolve);
        });
      }
      return original(input, init);
    };
  }, fragments);
}

async function releaseFetch(page: Page, fragments?: string[]): Promise<void> {
  await page.evaluate((next) => {
    const control = (
      window as unknown as {
        __skeletonFetchControl?: { release(fragments?: string[]): void };
      }
    ).__skeletonFetchControl;
    control?.release(next ?? undefined);
  }, fragments);
}

async function setStaffSession(context: BrowserContext): Promise<void> {
  await context.addCookies([{ name: MOCK_STAFF_COOKIE, value: '1', url: BASE_URL }]);
}

async function setDiscoveryCookie(
  context: BrowserContext,
  name: 'velora_favorites' | 'velora_compare',
  ids: string[]
): Promise<void> {
  await context.addCookies([
    { name, value: encodeURIComponent(JSON.stringify(ids)), url: BASE_URL }
  ]);
}

async function expectAnnouncingSkeleton(
  root: Locator,
  label: string,
  preset: string
): Promise<void> {
  await expect(root).toBeVisible();
  await expect(root).toHaveAttribute('role', 'status');
  await expect(root).toHaveAttribute('aria-busy', 'true');
  await expect(root).toHaveAttribute('data-skeleton-preset', preset);
  await expect(root).toHaveAttribute('data-skeleton-delay', '180');
  await expect(root).toHaveAttribute('data-skeleton-visible', 'true');
  await expect(root).toHaveAttribute('data-skeleton-state', 'visible');
  await expect(root.locator(':scope > .visually-hidden')).toHaveText(label);
  await expect(root.locator(':scope > .ui-skeleton-content')).toHaveAttribute('aria-hidden', 'true');
}

async function shapeStyle(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      animationName: style.animationName,
      animationDuration: style.animationDuration,
      backgroundImage: style.backgroundImage,
      backgroundColor: style.backgroundColor
    };
  });
}

async function computedTokenColor(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = `var(${name})`;
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, token);
}

test.describe('skeleton page integrations', () => {
  test.beforeEach(async ({ page }) => {
    await applyFixedTheme(page);
  });

  test('home catalog reserves vehicle cards, announces loading and passes axe', async ({ page }) => {
    await holdFetch(page, ['/api/v1/catalog/vehicles?']);
    await page.goto('/en', { waitUntil: 'commit' });
    const skeleton = page.locator('#catalog .ui-skeleton--card');
    await expectAnnouncingSkeleton(skeleton, 'Loading vehicles…', 'card');
    await expect(skeleton).toHaveClass(/vehicle-grid/);
    await expect(skeleton.locator('.ui-skeleton-card-item--vehicle')).toHaveCount(6);
    await expect(skeleton.locator('.ui-skeleton-card-media')).toHaveCount(6);
    await expect(skeleton.locator('.ui-skeleton-specs')).toHaveCount(6);
    await expect(skeleton.locator('.ui-skeleton-price-row')).toHaveCount(6);
    await expect(skeleton.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);

    const box = await skeleton.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    expect(box?.height ?? 0).toBeGreaterThan(240);

    const reduced = await shapeStyle(skeleton.locator('.ui-skeleton-shape').first());
    expect(reduced.animationName).toBe('none');
    expect(reduced.backgroundImage).toBe('none');
    await expectNoBlockingAxe(page, 'home catalog skeleton', '#catalog');

    await releaseFetch(page);
    await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('#catalog .vehicle-card').first()).toBeVisible();
  });

  test('catalog brand skeleton mirrors the brand grid and recovers', async ({ page }) => {
    await holdFetch(page, ['/api/v1/catalog/brands']);
    await page.goto('/en/catalog', { waitUntil: 'commit' });
    const skeleton = page.locator('main .ui-skeleton--brand');
    await expectAnnouncingSkeleton(skeleton, 'Loading brands…', 'card');
    await expect(skeleton).toHaveClass(/brand-grid/);
    await expect(skeleton.locator('.ui-skeleton-card-item--brand')).toHaveCount(8);
    await expect(skeleton.locator('.ui-skeleton-brand-mark')).toHaveCount(8);
    await expectNoBlockingAxe(page, 'catalog brand skeleton', 'main');

    await releaseFetch(page);
    await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.brand-tile').first()).toBeVisible();
  });

  test('marketplace shows listing card skeleton with its own label', async ({ page }) => {
    await holdFetch(page, ['/api/v1/commerce/listings/?']);
    await page.goto('/en', { waitUntil: 'commit' });
    const skeleton = page.locator('#marketplace .ui-skeleton--card');
    await expectAnnouncingSkeleton(skeleton, 'Loading listings…', 'card');
    await expect(skeleton.locator('.ui-skeleton-card-item--vehicle')).toHaveCount(3);
    await expectNoBlockingAxe(page, 'marketplace skeleton', '#marketplace');

    await releaseFetch(page);
    await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('#marketplace .listing-card').first()).toBeVisible();
  });

  test('favorites and compare skeletons match stored discovery ids', async ({ page, context }) => {
    await setDiscoveryCookie(context, 'velora_favorites', ['bmw-m5-g90-2026']);
    await setDiscoveryCookie(context, 'velora_compare', ['bmw-m5-g90-2026']);
    await holdFetch(page, ['/api/v1/catalog/vehicles/bmw-m5-g90-2026']);

    await page.goto('/en/favorites', { waitUntil: 'commit' });
    const favorites = page.locator('.favorites-page .ui-skeleton--card');
    await expectAnnouncingSkeleton(favorites, 'Loading favorites…', 'card');
    await expect(favorites.locator('.ui-skeleton-card-item--vehicle')).toHaveCount(1);
    await expectNoBlockingAxe(page, 'favorites skeleton', '.favorites-page');
    await releaseFetch(page);
    await expect(favorites).toHaveCount(0, { timeout: 10_000 });

    await page.goto('/en/compare', { waitUntil: 'commit' });
    const compare = page.locator('.compare-table-wrap .ui-skeleton--table');
    await expectAnnouncingSkeleton(compare, 'Loading comparison…', 'table');
    await expect(compare.locator('.ui-skeleton-table-row')).toHaveCount(13);
    await expect(compare.locator('.ui-skeleton-table-row').first()).toHaveClass(/is-head/);
    await expect(compare.locator('.ui-skeleton-table-row').nth(1).locator('.ui-skeleton-table-cell')).toHaveCount(2);
    await expectNoBlockingAxe(page, 'compare skeleton', '.compare-page');
    await releaseFetch(page);
    await expect(compare).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.compare-table')).toBeVisible();
  });

  test('listing detail composite skeleton has one status and decorative parts', async ({ page }) => {
    await holdFetch(page, ['/api/v1/commerce/listings/by-reference/']);
    await page.goto('/en/listings/lst_bmw-m5-g90-2026', { waitUntil: 'commit' });
    const skeleton = page.locator('main .listing-skeleton');
    await expectAnnouncingSkeleton(skeleton, 'Loading listing…', 'text');
    await expect(skeleton).toHaveAttribute('data-skeleton-composite', 'true');
    await expect(skeleton.locator('[role="status"]')).toHaveCount(0);
    await expect(skeleton.locator('.ui-skeleton[aria-hidden="true"]').first()).toBeVisible();
    await expect(skeleton.locator('.listing-ad')).toBeAttached();
    await expect(skeleton.locator('.listing-media .ui-skeleton-gallery-hero')).toBeAttached();
    await expect(skeleton.locator('.listing-media .ui-skeleton-gallery-thumb')).toHaveCount(4);
    await expect(skeleton.locator('.listing-skeleton-specs .ui-skeleton-card-item--kpi')).toHaveCount(3);
    await expect(skeleton.locator('.listing-facts')).toBeAttached();
    await expectNoBlockingAxe(page, 'listing detail skeleton', 'main');

    await releaseFetch(page);
    await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.listing-ad .listing-panel h1')).toBeVisible();
  });

  test('admin console shows auth, phase and checklist skeletons without shifting layout classes', async ({
    page,
    context
  }) => {
    await setStaffSession(context);
    await holdFetch(page, ['/api/v1/auth/me']);
    await page.goto('/en/admin', { waitUntil: 'commit' });
    const authSkeleton = page.locator('main.admin-console--loading .admin-skeleton');
    await expectAnnouncingSkeleton(authSkeleton, 'Loading operations data…', 'text');
    await expect(authSkeleton.locator('.admin-skeleton-side .ui-skeleton-line')).toHaveCount(8);
    await expect(authSkeleton.locator('.admin-kpis .ui-skeleton-card-item--kpi')).toHaveCount(4);
    await expect(authSkeleton.locator('.admin-chart .ui-skeleton-chart-bar')).toHaveCount(8);
    await expect(authSkeleton.locator('.admin-chart .ui-skeleton-chart-bar').first()).toHaveAttribute(
      'style',
      /--skeleton-bar/
    );
    await expect(authSkeleton.locator('.admin-table-card .ui-skeleton-table-row')).toHaveCount(11);
    await expect(authSkeleton.locator('.admin-table-card .ui-skeleton-table-row.is-head')).toHaveCount(2);
    await expect(authSkeleton.locator('.admin-table-card .ui-skeleton-table-row:not(.is-head)')).toHaveCount(9);
    await expectNoBlockingAxe(page, 'admin console skeleton', 'main');
    await releaseFetch(page);
    await expect(authSkeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.admin-main #admin-overview')).toBeVisible();
  });

  test('admin phase loading and publication checklist use the shared skeleton', async ({ page, context }) => {
    await setStaffSession(context);
    await holdFetch(page, ['/api/v1/commerce/sales/leads', '/publication-checklist']);
    await page.goto('/en/admin', { waitUntil: 'commit' });
    const phaseSkeleton = page.locator('main.admin-console--loading .admin-skeleton');
    await expectAnnouncingSkeleton(phaseSkeleton, 'Loading operations data…', 'text');
    await expect(phaseSkeleton.locator('.admin-kpis .ui-skeleton-card-item--kpi')).toHaveCount(4);
    await releaseFetch(page, ['/api/v1/commerce/sales/leads']);
    await expect(phaseSkeleton).toHaveCount(0, { timeout: 10_000 });

    const section = page.locator('#admin-publication');
    await expect(section).toBeVisible();
    const row = section.locator('tbody tr', { hasText: 'BMW' });
    await row.getByRole('button', { name: 'Checklist' }).click();
    const checklist = section.locator('.admin-checklist-skeleton');
    await expectAnnouncingSkeleton(checklist, 'Loading checklist…', 'text');
    await expect(checklist.locator('.ui-skeleton-line')).toHaveCount(5);
    await expectNoBlockingAxe(page, 'admin checklist skeleton', '#admin-publication');
    await releaseFetch(page, ['/publication-checklist']);
    await expect(checklist).toHaveCount(0, { timeout: 10_000 });
    await expect(section.locator('.admin-publication-detail')).toContainText('Ready to publish');
  });

  test('CRM board skeleton covers auth and phase loading with one live status', async ({ page, context }) => {
    await setStaffSession(context);
    await holdFetch(page, ['/api/v1/auth/me', '/api/v1/commerce/sales/leads']);
    await page.goto('/en/crm', { waitUntil: 'commit' });

    const authSkeleton = page.locator('.crm-page-skeleton');
    await expectAnnouncingSkeleton(authSkeleton, 'Loading leads…', 'text');
    await expect(authSkeleton.locator('.crm-column--skeleton')).toHaveCount(4);
    await expect(authSkeleton.locator('.crm-cards--skeleton .ui-skeleton-card-item--compact')).toHaveCount(8);
    await expect(authSkeleton.locator('[role="status"]')).toHaveCount(0);

    await releaseFetch(page, ['/api/v1/auth/me']);
    await expect(authSkeleton).toHaveCount(0, { timeout: 10_000 });
    const phaseSkeleton = page.locator('main.crm-page > .crm-board.ui-skeleton');
    await expect(phaseSkeleton).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#crm-title')).toBeVisible();
    await expect(phaseSkeleton).toHaveAttribute('role', 'status');
    await expect(phaseSkeleton).toHaveAttribute('aria-busy', 'true');
    await expect(phaseSkeleton.locator(':scope > .visually-hidden')).toHaveText('Loading leads…');
    await expect(phaseSkeleton.locator('.crm-column--skeleton')).toHaveCount(4);
    await expect(page.locator('.crm-page [role="status"]')).toHaveCount(1);
    await expectNoBlockingAxe(page, 'CRM board skeleton', 'main');

    await releaseFetch(page, ['/api/v1/commerce/sales/leads']);
    await expect(phaseSkeleton).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.crm-board .crm-column')).toHaveCount(4);
  });

  test('alerts composite skeleton renders inline form and both lists before resolving', async ({ page }) => {
    await holdFetch(page, ['/api/v1/catalog/me/alerts/']);
    await page.goto('/en/alerts', { waitUntil: 'commit' });
    const skeleton = page.locator('.alerts-skeleton');
    await expectAnnouncingSkeleton(skeleton, 'Loading alerts…', 'text');
    await expect(skeleton).toHaveAttribute('data-skeleton-composite', 'true');
    await expect(skeleton.locator('[role="status"]')).toHaveCount(0);
    await expect(skeleton.locator('.alerts-create .ui-skeleton-field')).toHaveCount(5);
    await expect(skeleton.locator('.alerts-create .ui-skeleton-form')).toHaveClass(/is-inline/);
    await expect(skeleton.locator('.alerts-rules .ui-skeleton-card-item--compact')).toHaveCount(3);
    await expect(skeleton.locator('.alerts-inbox .ui-skeleton-card-item--compact')).toHaveCount(3);
    await expectNoBlockingAxe(page, 'alerts skeleton', 'main');

    await releaseFetch(page);
    await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
  });
});

test.describe('skeleton shimmer, calm and reduced motion', () => {
  test.describe('showcase motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('shimmer plays in showcase and is fully disabled in calm', async ({ page }) => {
      await applyFixedTheme(page);
      await applyExperienceCookie(page, { preset: 'showcase', calm: false });
      await holdFetch(page, ['/api/v1/catalog/vehicles?']);
      await page.goto('/en', { waitUntil: 'commit' });
      await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');
      const skeleton = page.locator('#catalog .ui-skeleton--card');
      await expectAnnouncingSkeleton(skeleton, 'Loading vehicles…', 'card');
      const shape = skeleton.locator('.ui-skeleton-shape').first();
      const showcaseStyle = await shapeStyle(shape);
      expect(showcaseStyle.animationName).toBe('ui-skeleton-shimmer');
      expect(showcaseStyle.animationDuration).toBe('1.4s');
      expect(showcaseStyle.backgroundImage).toContain('linear-gradient');
      await expect
        .poll(async () => {
          const child = await skeleton.locator('.ui-skeleton-content > *').first().evaluate((element) => {
            const style = getComputedStyle(element);
            return {
              fading: Number.parseFloat(style.opacity) > 0.5,
              property: style.transitionProperty,
              duration: style.transitionDuration
            };
          });
          return child.fading && child.property === 'opacity' && child.duration === '0.22s';
        })
        .toBe(true);

      await applyExperienceCookie(page, { preset: 'calm', calm: true });
      await page.goto('/en', { waitUntil: 'commit' });
      await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
      const calmSkeleton = page.locator('#catalog .ui-skeleton--card');
      await expectAnnouncingSkeleton(calmSkeleton, 'Loading vehicles…', 'card');
      const calmShapeStyle = await shapeStyle(calmSkeleton.locator('.ui-skeleton-shape').first());
      expect(calmShapeStyle.animationName).toBe('none');
      expect(calmShapeStyle.backgroundImage).toBe('none');
      expect(calmShapeStyle.backgroundColor).toBe(await computedTokenColor(page, '--skeleton-a'));
      const calmChild = await calmSkeleton.locator('.ui-skeleton-content > *').first().evaluate((element) => {
        const style = getComputedStyle(element);
        return { transition: style.transitionDuration, opacity: style.opacity };
      });
      expect(calmChild.transition).toBe('0s');
      expect(calmChild.opacity).toBe('1');
    });
  });

  test('reduced motion renders a static token fill with no shimmer', async ({ page }) => {
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await holdFetch(page, ['/api/v1/catalog/vehicles?']);
    await page.goto('/en', { waitUntil: 'commit' });
    const skeleton = page.locator('#catalog .ui-skeleton--card');
    await expectAnnouncingSkeleton(skeleton, 'Loading vehicles…', 'card');
    const style = await shapeStyle(skeleton.locator('.ui-skeleton-shape').first());
    expect(style.animationName).toBe('none');
    expect(style.backgroundImage).toBe('none');
    expect(style.backgroundColor).toBe(await computedTokenColor(page, '--skeleton-a'));
    const child = await skeleton.locator('.ui-skeleton-content > *').first().evaluate((element) => {
      const computed = getComputedStyle(element);
      return { transition: computed.transitionDuration, opacity: computed.opacity };
    });
    expect(child.transition).toBe('0s');
    expect(child.opacity).toBe('1');
  });
});

test.describe('skeleton RTL, LTR and 320px layouts', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const locale of [
    { path: '/catalog', dir: 'rtl', label: '\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0631\u06af\u0630\u0627\u0631\u06cc \u0628\u0631\u0646\u062f\u0647\u0627\u2026' },
    { path: '/en/catalog', dir: 'ltr', label: 'Loading brands…' }
  ] as const) {
    test(`brand skeleton fits at 320px in ${locale.dir} and passes axe`, async ({ page }) => {
      await applyFixedTheme(page, { theme: 'ivory-sand' });
      await holdFetch(page, ['/api/v1/catalog/brands']);
      await page.goto(locale.path, { waitUntil: 'commit' });
      await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
      const skeleton = page.locator('main .ui-skeleton--brand');
      await expectAnnouncingSkeleton(skeleton, locale.label, 'card');
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        rootWidth: document.querySelector('main .ui-skeleton--brand')?.getBoundingClientRect().width ?? 0,
        rootRight: document.querySelector('main .ui-skeleton--brand')?.getBoundingClientRect().right ?? 0
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
      expect(metrics.rootWidth).toBeLessThanOrEqual(320);
      expect(metrics.rootRight).toBeLessThanOrEqual(321);
      await expectNoBlockingAxe(page, `catalog skeleton ${locale.dir} at 320px`, 'main');
      await releaseFetch(page);
      await expect(skeleton).toHaveCount(0, { timeout: 10_000 });
    });
  }
});
