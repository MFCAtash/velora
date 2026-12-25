import { expect, test, type Page } from '@playwright/test';

/**
 * Browser behaviour checks for the shared `useActionButton` hook, exercised
 * through the built Storybook harness story (UI/GlowButton → HookPersistent).
 * Runs under `test:storybook` next to the axe checks.
 */
const STORY_URL = '/iframe.html?id=ui-glowbutton--hook-persistent&viewMode=story';

async function openHarness(page: Page): Promise<void> {
  await page.goto(STORY_URL);
  await expect(page.getByTestId('hook-status')).toHaveText('idle');
  await expect(page.getByTestId('run-count')).toHaveText('0');
}

test.describe('useActionButton hook (Storybook harness)', () => {
  test('successMs=0 persists success until reset and blocks re-entry', async ({ page }) => {
    await openHarness(page);
    const status = page.getByTestId('hook-status');
    const runs = page.getByTestId('run-count');

    await page.getByRole('button', { name: 'Run success' }).click();
    await expect(status).toHaveText('success');
    await expect(runs).toHaveText('1');

    // Well past the default 2.4s success window: successMs=0 keeps the state.
    await page.waitForTimeout(2_800);
    await expect(status).toHaveText('success');

    // A second run while locked is ignored synchronously.
    await page.getByRole('button', { name: 'Run success' }).click();
    await expect(status).toHaveText('success');
    await expect(runs).toHaveText('1');

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(status).toHaveText('idle');

    await page.getByRole('button', { name: 'Run success' }).click();
    await expect(status).toHaveText('success');
    await expect(runs).toHaveText('2');

    // A resetKey change also returns to idle.
    await page.getByRole('button', { name: 'Change reset key' }).click();
    await expect(status).toHaveText('idle');
  });

  test('error is retryable immediately and auto-returns to idle after four seconds', async ({ page }) => {
    await openHarness(page);
    const status = page.getByTestId('hook-status');
    const runs = page.getByTestId('run-count');

    await page.getByRole('button', { name: 'Run failure' }).click();
    await expect(status).toHaveText('error');
    await expect(runs).toHaveText('1');

    // Error does not lock: a retry starts and settles immediately.
    await page.getByRole('button', { name: 'Run failure' }).click();
    await expect(status).toHaveText('error');
    await expect(runs).toHaveText('2');

    await expect(status).toHaveText('idle', { timeout: 5_000 });
    await expect(runs).toHaveText('2');
  });

  test('two runs in the same tick execute the action only once', async ({ page }) => {
    await openHarness(page);
    const status = page.getByTestId('hook-status');
    const runs = page.getByTestId('run-count');

    await page.getByRole('button', { name: 'Run twice' }).click();
    await expect(status).toHaveText('success');
    await expect(runs).toHaveText('1');

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(status).toHaveText('idle');
  });
});
