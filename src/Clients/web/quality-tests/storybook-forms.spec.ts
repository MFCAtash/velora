import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Browser behaviour checks for the shared form foundation (F2 capabilities 28
 * and 107), exercised through the built Storybook harness stories
 * (UI/Forms → Error summary / draft harnesses).
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const STORY_COOKIE = 'velora_story_form_draft';

function storyUrl(id: string, locale: 'fa' | 'en' = 'en', theme = 'obsidian'): string {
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

async function storyCookie(page: Page): Promise<string | undefined> {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name === STORY_COOKIE)?.value;
}

test.describe('form foundation accessibility and keyboard (Storybook harness)', () => {
  test('error summary announces once and its links focus the invalid fields', async ({ page }) => {
    await page.goto(storyUrl('ui-forms--error-summary'));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const summary = page.locator('#storybook-root .form-error-summary');
    await expect(summary).toHaveAttribute('role', 'alert');
    await expect(page.locator('#storybook-root [role="alert"]')).toHaveCount(1);
    await expect(summary).toContainText('Please fix the following errors:');
    await expect(summary).toContainText('Rule name is required.');
    await expect(summary).toContainText('You have reached the limit of 50 alert rules.');
    await expect(page.locator('#storybook-root .field-error-icon')).toHaveCount(2);
    await expect(page.locator('#storybook-root .field-error-icon').first()).toHaveText('!');

    await summary.locator('a').first().click();
    await expect(page.locator('#story-summary-name')).toBeFocused();
    await summary.locator('a').nth(1).click();
    await expect(page.locator('#story-summary-brand')).toBeFocused();
    await expectNoBlockingAxe(page, 'form error summary story');
  });

  test('cookie draft harness saves, restores, blocks sensitive data, discards and validates', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-forms--harness-cookie'));
    const form = page.locator('#storybook-root .alerts-create');
    await expect(form).toBeVisible();
    const name = page.locator('#story-alert-rule-name');
    const draftBar = form.locator('.form-draft-bar');
    const status = form.locator('.form-draft-status');

    await name.fill('Weekend');
    await expect(draftBar).toHaveAttribute('data-draft-status', 'saved', { timeout: 5000 });
    await expect(status).toHaveText('Draft saved.');
    const raw = await storyCookie(page);
    expect(raw).toBeTruthy();
    const envelope = JSON.parse(decodeURIComponent(raw!)) as {
      version: number;
      key: string;
      owner: string;
      expiresAt: number;
      updatedAt: number;
      data: Record<string, unknown>;
    };
    expect(envelope.version).toBe(1);
    expect(envelope.key).toBe('story-alert-rule');
    expect(envelope.owner).toBe('story-user');
    expect(envelope.expiresAt - envelope.updatedAt).toBe(24 * 60 * 60 * 1000);
    expect(envelope.data).toEqual({
      name: 'Weekend',
      query: '',
      brand: '',
      bodyType: '',
      fuelType: '',
      isActive: true
    });

    await page.locator('[data-testid="remount-form"]').click();
    await expect(page.locator('#story-alert-rule-name')).toHaveValue('Weekend');
    await expect(page.locator('#storybook-root .form-draft-status')).toHaveText(
      'Saved draft restored.'
    );

    await page.locator('#story-alert-rule-name').fill('buy@example.com');
    await expect(page.locator('#storybook-root .form-draft-bar')).toHaveAttribute(
      'data-draft-status',
      'blocked',
      { timeout: 5000 }
    );
    await expect(page.locator('#storybook-root .form-draft-status')).toHaveText(
      'Draft not saved because it contains sensitive data.'
    );
    expect(await storyCookie(page)).toBeUndefined();

    await page.locator('#story-alert-rule-name').fill('Safe name');
    await expect(page.locator('#storybook-root .form-draft-bar')).toHaveAttribute(
      'data-draft-status',
      'saved',
      { timeout: 5000 }
    );
    await page.locator('#storybook-root .form-draft-discard').click();
    await expect(page.locator('#story-alert-rule-name')).toHaveValue('');
    await expect(page.locator('#storybook-root .form-draft-status')).toHaveText('');
    expect(await storyCookie(page)).toBeUndefined();

    await page.locator('#storybook-root .alerts-create button[type="submit"]').click();
    await expect(page.locator('#storybook-root .form-error-summary')).toContainText(
      'Rule name is required.'
    );
    await expect(page.locator('#story-alert-rule-name')).toBeFocused();
    await expect(page.locator('#story-alert-rule-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#storybook-root .form-error-summary')).toHaveAttribute(
      'role',
      'alert'
    );
    await expectNoBlockingAxe(page, 'cookie draft harness story');
  });

  test('memory draft harness restores on remount, never writes a cookie and clears on reload', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-forms--harness-memory'));
    const name = page.locator('#story-alert-rule-name');
    await expect(name).toBeVisible();
    await name.fill('Memory draft');
    await expect(page.locator('#storybook-root .form-draft-bar')).toHaveAttribute(
      'data-draft-status',
      'saved',
      { timeout: 5000 }
    );
    await expect(page.locator('#storybook-root .form-draft-hint')).toContainText('memory');
    expect(await storyCookie(page)).toBeUndefined();

    await page.locator('[data-testid="remount-form"]').click();
    await expect(page.locator('#story-alert-rule-name')).toHaveValue('Memory draft');
    await expect(page.locator('#storybook-root .form-draft-status')).toHaveText(
      'Saved draft restored.'
    );

    await page.reload();
    await expect(page.locator('#story-alert-rule-name')).toHaveValue('');
    await expect(page.locator('#storybook-root .form-draft-status')).toHaveText('');
    expect(await storyCookie(page)).toBeUndefined();
    await expectNoBlockingAxe(page, 'memory draft harness story');
  });
});

test.describe('form stories at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const locale of [
    { code: 'fa', dir: 'rtl' },
    { code: 'en', dir: 'ltr' }
  ] as const) {
    test(`draft harness validation fits in ${locale.dir} and passes axe`, async ({ page }) => {
      await page.goto(storyUrl('ui-forms--harness-cookie', locale.code, 'pearl-daylight'));
      await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
      await page.locator('#storybook-root .alerts-create button[type="submit"]').click();
      await expect(page.locator('#storybook-root .form-error-summary')).toBeVisible();
      await expect(page.locator('#story-alert-rule-name')).toBeFocused();
      const metrics = await page.evaluate(() => {
        const rect = document
          .querySelector('#storybook-root .alerts-create')
          ?.getBoundingClientRect();
        return {
          left: rect?.left ?? -1,
          right: rect?.right ?? Number.POSITIVE_INFINITY,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      });
      expect(metrics.left).toBeGreaterThanOrEqual(-1);
      expect(metrics.right).toBeLessThanOrEqual(320);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
      await expectNoBlockingAxe(page, `form harness ${locale.dir} at 320px`);
    });
  }
});
