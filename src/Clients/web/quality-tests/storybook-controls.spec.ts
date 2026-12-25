import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Browser coverage for the shared form controls (Field/Input/Select/Textarea/
 * Checkbox/Button/Dialog) through the built Storybook stories.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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

test.describe('shared form controls states (Storybook)', () => {
  test('input states expose messages, ARIA state and disabled semantics without color-only cues', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-formcontrols--input-states', 'en', 'pearl-daylight'));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    const idle = page.locator('#input-idle');
    await expect(idle).toHaveAttribute('data-state', 'idle');
    await expect(idle).not.toHaveAttribute('aria-invalid', 'true');

    const loading = page.locator('#input-loading');
    await expect(loading).toHaveAttribute('data-state', 'loading');
    await expect(loading).toHaveAttribute('aria-busy', 'true');
    await expect(loading).toHaveAttribute('readonly', '');
    await expect(loading).toHaveAttribute('aria-describedby', 'input-loading-hint');
    await expect(page.locator('#input-loading-hint')).toHaveText('Loading…');
    const spinnerAnimation = await page
      .locator('#storybook-root .ui-control-spinner')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(spinnerAnimation).toBe('none');

    const empty = page.locator('#input-empty');
    await expect(empty).toHaveAttribute('data-state', 'empty');
    await expect(page.locator('#input-empty-hint')).toBeVisible();

    const error = page.locator('#input-error');
    await expect(error).toHaveAttribute('data-state', 'error');
    await expect(error).toHaveAttribute('aria-invalid', 'true');
    await expect(error).toHaveAttribute('aria-describedby', 'input-error-error');
    await expect(page.locator('#input-error-error')).toContainText('Enter a valid value.');
    await expect(page.locator('#input-error-error .field-error-icon')).toHaveText('!');

    const success = page.locator('#input-success');
    await expect(success).toHaveAttribute('data-state', 'success');
    await expect(success).toHaveAttribute('aria-describedby', 'input-success-success');
    await expect(page.locator('#input-success-success')).toContainText('Value verified.');
    await expect(page.locator('#input-success-success .ui-field-success-icon')).toBeVisible();

    const disabled = page.locator('#input-disabled');
    await expect(disabled).toBeDisabled();
    await expect(disabled).toHaveAttribute('data-state', 'disabled');

    await expectNoBlockingAxe(page, 'input states story');
  });

  test('select, textarea and checkbox states cover empty/loading/error/success/disabled', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-formcontrols--select-states', 'en', 'pearl-daylight'));
    const selectEmpty = page.locator('#select-empty');
    await expect(selectEmpty).toBeDisabled();
    await expect(selectEmpty).toHaveAttribute('data-state', 'empty');
    await expect(selectEmpty.locator('option')).toHaveText('No options available');
    const selectLoading = page.locator('#select-loading');
    await expect(selectLoading).toHaveAttribute('data-state', 'loading');
    await expect(selectLoading).toHaveAttribute('aria-busy', 'true');
    await expect(selectLoading).toBeDisabled();
    await expect(selectLoading).toHaveAttribute('aria-describedby', 'select-loading-hint');
    await expect(page.locator('#select-loading-hint')).toHaveText('Loading…');
    await expect(page.locator('#select-idle option')).toHaveCount(3);
    await expect(page.locator('#select-error')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#select-success')).toHaveAttribute('data-state', 'success');
    await expect(page.locator('#select-disabled')).toBeDisabled();
    await expectNoBlockingAxe(page, 'select states story');

    await page.goto(storyUrl('ui-formcontrols--textarea-states', 'en', 'pearl-daylight'));
    const textareaLoading = page.locator('#textarea-loading');
    await expect(textareaLoading).toHaveAttribute('aria-busy', 'true');
    await expect(textareaLoading).toHaveAttribute('readonly', '');
    await expect(page.locator('#textarea-empty')).toHaveAttribute('data-state', 'empty');
    await expect(page.locator('#textarea-error')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#textarea-error')).toHaveAttribute(
      'aria-describedby',
      'textarea-error-error'
    );
    await expect(page.locator('#textarea-error-error .field-error-icon')).toHaveText('!');
    await expect(page.locator('#textarea-success-success .ui-field-success-icon')).toBeVisible();
    await expect(page.locator('#textarea-disabled')).toBeDisabled();
    await expectNoBlockingAxe(page, 'textarea states story');

    await page.goto(storyUrl('ui-formcontrols--checkbox-states', 'en', 'pearl-daylight'));
    const checkboxLoading = page.locator('#checkbox-loading');
    await expect(checkboxLoading).toHaveAttribute('data-state', 'loading');
    await expect(checkboxLoading).toHaveAttribute('aria-busy', 'true');
    await expect(checkboxLoading).toBeDisabled();
    await expect(page.locator('#checkbox-loading-hint')).toHaveText('Loading…');
    await expect(page.locator('#checkbox-empty')).toHaveAttribute('data-state', 'empty');
    await expect(page.locator('#checkbox-empty-hint')).toBeVisible();
    const checkboxError = page.locator('#checkbox-error');
    await expect(checkboxError).toHaveAttribute('aria-invalid', 'true');
    await expect(checkboxError).toHaveAttribute('aria-describedby', 'checkbox-error-error');
    await expect(page.locator('#checkbox-error-error .field-error-icon')).toHaveText('!');
    await expect(page.locator('#checkbox-success-success .ui-field-success-icon')).toBeVisible();
    await expect(page.locator('#checkbox-disabled')).toBeDisabled();
    await expectNoBlockingAxe(page, 'checkbox states story');
  });

  test('button states include idle/loading/success/error/disabled with live labels', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-formcontrols--button-states', 'en', 'pearl-daylight'));
    await expect(page.locator('#storybook-root [data-action-status="idle"][data-state="idle"]')).toHaveCount(2);
    await expect(page.locator('#storybook-root [data-action-status="loading"][data-state="loading"]')).toHaveCount(2);
    await expect(page.locator('#storybook-root [data-action-status="success"][data-state="success"]')).toHaveCount(2);
    await expect(page.locator('#storybook-root [data-action-status="error"][data-state="error"]')).toHaveCount(2);
    const disabled = page.locator('#storybook-root button:disabled[data-state="disabled"]');
    await expect(disabled).toHaveCount(2);
    const loading = page.locator('#storybook-root [data-action-status="loading"]').first();
    await expect(loading).toHaveAttribute('aria-busy', 'true');
    await expect(loading).toContainText('Saving…');
    await expect(page.locator('#storybook-root [data-action-status="success"]').first()).toContainText(
      'Saved'
    );
    await expect(page.locator('#storybook-root [data-action-status="error"]').first()).toContainText(
      'Save failed; try again'
    );
    await expectNoBlockingAxe(page, 'button states story');
  });

  test('dialog harness traps focus, locks Escape while busy, closes, restores focus and passes axe', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-formcontrols--dialog-harness', 'en', 'pearl-daylight'));
    const trigger = page.getByTestId('dialog-trigger');
    await trigger.click();

    const dialog = page.locator('#storybook-root .ui-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAttribute('aria-labelledby');
    await expect(dialog).toHaveAttribute('aria-describedby');
    await expect(page.getByTestId('dialog-state-idle')).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    await page.getByTestId('dialog-confirm').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('dialog-state-idle')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByTestId('dialog-confirm')).toBeFocused();

    await expectNoBlockingAxe(page, 'dialog harness open');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId('dialog-result')).toHaveText('closed');
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');

    await trigger.click();
    await page.getByTestId('dialog-state-loading').click();
    await expect(dialog).toHaveAttribute('data-state', 'loading');
    await expect(dialog).toHaveAttribute('aria-busy', 'true');
    await expect(dialog.locator('.ui-dialog-status')).toHaveAttribute('role', 'status');
    await expect(dialog.locator('.ui-dialog-status')).toContainText('Working…');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('dialog-cancel')).toBeDisabled();
    await expect(page.getByTestId('dialog-confirm')).toBeDisabled();

    await page.getByTestId('dialog-state-success').click();
    await expect(dialog).toHaveAttribute('data-state', 'success');
    await expect(dialog).not.toHaveAttribute('aria-busy', 'true');
    await expect(dialog.locator('.ui-dialog-status')).toContainText('Action completed.');

    await page.getByTestId('dialog-state-error').click();
    await expect(dialog).toHaveAttribute('data-state', 'error');
    await expect(dialog.locator('.ui-dialog-status')).toHaveAttribute('role', 'alert');
    await expect(dialog.locator('.ui-dialog-status .field-error-icon')).toHaveText('!');
    await expectNoBlockingAxe(page, 'dialog harness error state');

    await page.getByTestId('dialog-cancel').click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId('dialog-result')).toHaveText('cancelled');
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });

  test('dialog state stories expose loading, empty, success, error and disabled cues', async ({
    page
  }) => {
    await page.goto(storyUrl('ui-formcontrols--dialog-loading', 'en', 'pearl-daylight'));
    const loadingDialog = page.locator('#storybook-root .ui-dialog');
    await expect(loadingDialog).toHaveAttribute('data-state', 'loading');
    await expect(loadingDialog).toHaveAttribute('aria-busy', 'true');
    await expect(loadingDialog.locator('.ui-dialog-status')).toContainText('Loading…');
    await expect(loadingDialog.locator('button')).toHaveCount(2);
    await expect(loadingDialog.locator('button').first()).toBeDisabled();
    await expectNoBlockingAxe(page, 'dialog loading story');

    await page.goto(storyUrl('ui-formcontrols--dialog-error', 'en', 'pearl-daylight'));
    const errorDialog = page.locator('#storybook-root .ui-dialog');
    await expect(errorDialog).toHaveAttribute('data-state', 'error');
    await expect(errorDialog.locator('.ui-dialog-status')).toHaveAttribute('role', 'alert');
    await expect(errorDialog.locator('.field-error-icon')).toHaveText('!');
    await expectNoBlockingAxe(page, 'dialog error story');

    await page.goto(storyUrl('ui-formcontrols--dialog-empty', 'en', 'pearl-daylight'));
    await expect(page.locator('#storybook-root .ui-dialog')).toHaveAttribute('data-state', 'empty');
    await expect(page.locator('#storybook-root .ui-dialog-status')).toContainText(
      'No items are available.'
    );

    await page.goto(storyUrl('ui-formcontrols--dialog-success', 'en', 'pearl-daylight'));
    await expect(page.locator('#storybook-root .ui-dialog')).toHaveAttribute('data-state', 'success');
    await expect(page.locator('#storybook-root .ui-dialog-status .ui-control-state-icon')).toBeVisible();

    await page.goto(storyUrl('ui-formcontrols--dialog-disabled', 'en', 'pearl-daylight'));
    const disabledDialog = page.locator('#storybook-root .ui-dialog');
    await expect(disabledDialog).toHaveAttribute('data-state', 'disabled');
    await expect(disabledDialog.locator('button').first()).toBeDisabled();
    await expect(disabledDialog.locator('button').last()).toBeDisabled();
  });
});

test.describe('shared form controls calm mode', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('calm mode removes the loading spinner animation', async ({ page }) => {
    await page.goto(storyUrl('ui-formcontrols--calm-loading', 'en', 'pearl-daylight'));
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    const animation = await page
      .locator('#storybook-root .ui-control-spinner')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(animation).toBe('none');
    await expectNoBlockingAxe(page, 'calm loading story');
  });
});

test.describe('shared form controls at 320px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  const storyIds = [
    'ui-formcontrols--button-states',
    'ui-formcontrols--input-states',
    'ui-formcontrols--select-states',
    'ui-formcontrols--textarea-states',
    'ui-formcontrols--checkbox-states'
  ];

  for (const locale of [
    { code: 'fa', dir: 'rtl' },
    { code: 'en', dir: 'ltr' }
  ] as const) {
    test(`control stories fit in ${locale.dir} and pass axe`, async ({ page }) => {
      for (const id of storyIds) {
        await page.goto(storyUrl(id, locale.code, 'pearl-daylight'));
        await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
        const metrics = await page.evaluate(() => {
          const root = document.querySelector('#storybook-root')?.getBoundingClientRect();
          return {
            left: root?.left ?? -1,
            right: root?.right ?? Number.POSITIVE_INFINITY,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth
          };
        });
        expect(metrics.left).toBeGreaterThanOrEqual(-1);
        expect(metrics.right).toBeLessThanOrEqual(321);
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
        await expectNoBlockingAxe(page, `${id} ${locale.dir} at 320px`);
      }
    });

    test(`dialog error story fits in ${locale.dir} and passes axe`, async ({ page }) => {
      await page.goto(storyUrl('ui-formcontrols--dialog-error', locale.code, 'pearl-daylight'));
      await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
      const dialog = page.locator('#storybook-root .ui-dialog');
      await expect(dialog).toBeVisible();
      const metrics = await page.evaluate(() => {
        const rect = document.querySelector('#storybook-root .ui-dialog')?.getBoundingClientRect();
        return {
          left: rect?.left ?? -1,
          right: rect?.right ?? Number.POSITIVE_INFINITY,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      });
      expect(metrics.left).toBeGreaterThanOrEqual(-1);
      expect(metrics.right).toBeLessThanOrEqual(321);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
      await expectNoBlockingAxe(page, `dialog error ${locale.dir} at 320px`);
    });
  }
});
