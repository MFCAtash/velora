import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import {
  ACTION_ERROR_MS,
  ACTION_PERSIST_MS,
  ACTION_SUCCESS_MS,
  actionFeedbackDuration,
  canStartAction,
  expireAction,
  initialActionButtonState,
  isActionLocked,
  isActionSuccess,
  resetAction,
  settleAction,
  startAction
} from '../src/experience/actionButtonState';
import { BASE_URL, applyExperienceCookie, applyFixedTheme, waitForStablePage } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOCK_FAIL_COOKIE = 'velora_mock_fail';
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

async function setMockCookie(context: BrowserContext, name: string, value: string): Promise<void> {
  await context.addCookies([{ name, value, url: BASE_URL }]);
}

async function setFailMode(context: BrowserContext, mode: 'none' | 'cart' | 'login' | 'forgot' | 'sales'): Promise<void> {
  await setMockCookie(context, MOCK_FAIL_COOKIE, mode);
}

async function staffSession(context: BrowserContext): Promise<void> {
  await setMockCookie(context, MOCK_STAFF_COOKIE, '1');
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

async function buttonStyle(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      color: style.color,
      animationName: style.animationName,
      animationDuration: style.animationDuration,
      animationIterationCount: style.animationIterationCount
    };
  });
}

async function installActionTimerSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const scope = window as unknown as {
      __actionTimers?: { scheduled: Record<string, number>; cleared: number[] };
    };
    scope.__actionTimers = { scheduled: {}, cleared: [] };
    const originalSet = window.setTimeout;
    const originalClear = window.clearTimeout;
    window.setTimeout = function patched(
      handler: TimerHandler,
      timeout?: number,
      ...args: unknown[]
    ): number {
      const id = originalSet.call(window, handler, timeout, ...args) as number;
      if (timeout === 2400 || timeout === 4000) {
        scope.__actionTimers!.scheduled[String(timeout)] = id;
      }
      return id;
    } as typeof window.setTimeout;
    window.clearTimeout = function patched(id?: number): void {
      if (typeof id === 'number') scope.__actionTimers!.cleared.push(id);
      originalClear.call(window, id);
    } as typeof window.clearTimeout;
  });
}

async function actionTimers(page: Page) {
  return page.evaluate(
    () =>
      (window as unknown as { __actionTimers?: { scheduled: Record<string, number>; cleared: number[] } })
        .__actionTimers ?? { scheduled: {}, cleared: [] }
  );
}

async function installFetchSpy(page: Page, urlPart: string, method: string): Promise<void> {
  await page.addInitScript(
    ({ urlPart, method }) => {
      const scope = window as unknown as { __fetchCalls?: { url: string; method: string }[] };
      scope.__fetchCalls = [];
      const original = window.fetch.bind(window);
      window.fetch = function patched(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const verb = (
          init?.method ?? (input instanceof Request ? input.method : 'GET')
        ).toUpperCase();
        if (url.includes(urlPart) && verb === method) {
          scope.__fetchCalls!.push({ url, method: verb });
        }
        return original(input, init);
      } as typeof window.fetch;
    },
    { urlPart, method }
  );
}

async function fetchCalls(page: Page): Promise<{ url: string; method: string }[]> {
  return page.evaluate(
    () => (window as unknown as { __fetchCalls?: { url: string; method: string }[] }).__fetchCalls ?? []
  );
}

async function fillLogin(page: Page, email: string, password: string): Promise<Locator> {
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  return page.locator('form.auth-form button[type="submit"]');
}

async function fillSalesForm(page: Page): Promise<Locator> {
  const form = page.locator('.sales-grid form.auth-form').first();
  await expect(form).toBeVisible();
  await form.locator('select').selectOption('bmw-m5-g90-2026');
  await form.locator('input[type="text"]').fill('Test Customer');
  await form.locator('input[type="email"]').fill('customer@example.com');
  await form.locator('input[type="tel"]').fill('+10000000000');
  return form.locator('.action-btn');
}

test.describe('action button state machine (pure)', () => {
  test('transitions, locks, retryability and stale-token guards', () => {
    expect(initialActionButtonState).toEqual({ status: 'idle', token: 0 });
    expect(isActionLocked('idle')).toBe(false);
    expect(isActionLocked('loading')).toBe(true);
    expect(isActionLocked('success')).toBe(true);
    expect(isActionLocked('error')).toBe(false);
    expect(canStartAction('idle')).toBe(true);
    expect(canStartAction('loading')).toBe(false);
    expect(canStartAction('success')).toBe(false);
    expect(canStartAction('error')).toBe(true);

    const loading = startAction(initialActionButtonState);
    expect(loading).toEqual({ status: 'loading', token: 1 });
    expect(startAction(loading)).toBe(loading);

    const success = settleAction(loading, loading.token, true);
    expect(success).toEqual({ status: 'success', token: 2 });
    expect(startAction(success)).toBe(success);
    expect(settleAction(success, loading.token, false)).toBe(success);
    expect(settleAction(success, success.token, false)).toBe(success);
    expect(expireAction(success, loading.token, 'success')).toBe(success);
    expect(expireAction(success, success.token, 'error')).toBe(success);

    const error = settleAction(loading, loading.token, false);
    expect(error).toEqual({ status: 'error', token: 2 });
    expect(startAction(error)).toEqual({ status: 'loading', token: 3 });
    expect(settleAction(loading, loading.token + 99, true)).toBe(loading);

    const idleFromSuccess = expireAction(success, success.token, 'success');
    expect(idleFromSuccess).toEqual({ status: 'idle', token: 3 });
    expect(expireAction(success, success.token, 'success')).toEqual(idleFromSuccess);
    expect(expireAction(idleFromSuccess, idleFromSuccess.token, 'success')).toBe(idleFromSuccess);
    const idleFromError = expireAction(error, error.token, 'error');
    expect(idleFromError).toEqual({ status: 'idle', token: 3 });

    const resetFromLoading = resetAction(loading);
    expect(resetFromLoading).toEqual({ status: 'idle', token: 2 });
    expect(resetAction(resetFromLoading)).toBe(resetFromLoading);
    expect(resetAction(success)).toEqual({ status: 'idle', token: 3 });
    // A reset while loading invalidates the in-flight completion token.
    expect(settleAction(resetFromLoading, loading.token, true)).toBe(resetFromLoading);
  });

  test('result contract and feedback durations', () => {
    expect(isActionSuccess(false)).toBe(false);
    expect(isActionSuccess(true)).toBe(true);
    expect(isActionSuccess(undefined)).toBe(true);
    expect(isActionSuccess(null)).toBe(true);
    expect(isActionSuccess(0)).toBe(true);
    expect(isActionSuccess('')).toBe(true);
    expect(isActionSuccess({})).toBe(true);

    expect(ACTION_SUCCESS_MS).toBe(2400);
    expect(ACTION_ERROR_MS).toBe(4000);
    expect(ACTION_PERSIST_MS).toBe(0);
    expect(actionFeedbackDuration('success')).toBe(2400);
    expect(actionFeedbackDuration('error')).toBe(4000);
    expect(actionFeedbackDuration('idle')).toBe(0);
    expect(actionFeedbackDuration('loading')).toBe(0);
    expect(actionFeedbackDuration('success', 0, 1000)).toBe(0);
    expect(actionFeedbackDuration('error', 1000, 0)).toBe(0);
    expect(actionFeedbackDuration('success', 1200, 800)).toBe(1200);
    expect(actionFeedbackDuration('error', 1200, 800)).toBe(800);
    expect(actionFeedbackDuration('success', -5, 800)).toBe(0);
  });
});

test.describe('button state machine pilots', () => {
  test.beforeEach(async ({ page }) => {
    await applyFixedTheme(page);
  });

  test('vehicle detail add-to-cart handles error retry, success lock, colors and timers', async ({ page, context }) => {
    await setFailMode(context, 'cart');
    await page.goto('/en/vehicles/bmw-m5-2026');
    await waitForStablePage(page);
    const button = page.locator('.detail-add');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('data-action-status', 'idle');
    await expect(button).toHaveJSProperty('disabled', false);

    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'loading');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveJSProperty('disabled', false);
    await expect(button).toBeFocused();
    await expect(page.locator('.visually-hidden[role="status"]')).toContainText('Adding');
    await expect(button.locator('.action-btn-icon svg')).toHaveCount(1);

    await expect(button).toHaveAttribute('data-action-status', 'error');
    await expect(button).toContainText('Could not add; try again');
    await expect(button).toHaveAttribute('aria-busy', 'false');
    await expect(button).toHaveAttribute('aria-disabled', 'false');
    await expect(button).toHaveJSProperty('disabled', false);
    await expect(page.locator('.visually-hidden[role="alert"]')).toContainText('Could not add; try again');
    const errorStyle = await buttonStyle(button);
    expect(errorStyle.backgroundColor).toBe(await computedTokenColor(page, '--danger'));
    expect(errorStyle.color).toBe(await computedTokenColor(page, '--paper'));
    expect(errorStyle.animationName).toBe('none');
    await expectNoBlockingAxe(page, 'vehicle detail cart error');

    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'loading');
    await expect(button).toHaveAttribute('data-action-status', 'error');

    await setFailMode(context, 'none');
    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'loading');
    await expect(button).toHaveAttribute('data-action-status', 'success');
    await expect(button).toContainText('Added to cart');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveJSProperty('disabled', false);
    await expect(page.locator('.visually-hidden[role="status"]')).toContainText('Added to cart');
    const successStyle = await buttonStyle(button);
    expect(successStyle.backgroundColor).toBe(await computedTokenColor(page, '--success-text'));
    expect(successStyle.color).toBe(await computedTokenColor(page, '--paper'));
    expect(successStyle.animationName).toBe('none');
    await expect(page.locator('.cart-drawer')).toBeVisible();
    await page.locator('.cart-drawer-close').click();

    // A locked success button keeps focus and ignores pointer activation.
    await button.click({ force: true });
    await expect(button).toHaveAttribute('data-action-status', 'success');
    await page.waitForTimeout(900);
    await expect(button).toHaveAttribute('data-action-status', 'success');
    await expect(button).toHaveAttribute('data-action-status', 'idle', { timeout: 2500 });
    await expect(button).toContainText('In cart');
    await expect(button).toHaveJSProperty('disabled', true);
  });

  test('two activations in the same tick send one cart request', async ({ page }) => {
    await installFetchSpy(page, '/api/v1/commerce/cart/items', 'POST');
    await page.goto('/en/vehicles/bmw-m5-2026');
    await waitForStablePage(page);
    const button = page.locator('.detail-add');
    await expect(button).toHaveAttribute('data-action-status', 'idle');

    // Two synchronous clicks exercise the hook's ref lock before React re-renders.
    await page.evaluate(() => {
      const target = document.querySelector<HTMLButtonElement>('.detail-add');
      target?.click();
      target?.click();
    });

    await expect(button).toHaveAttribute('data-action-status', 'loading');
    await expect(button).toHaveAttribute('data-action-status', 'success');
    await expect(page.locator('.cart-drawer')).toBeVisible();
    expect(await fetchCalls(page)).toHaveLength(1);
    await page.locator('.cart-drawer-close').click();
  });

  test('listing detail add-to-cart reports success and error states', async ({ page, context }) => {
    await setFailMode(context, 'cart');
    await page.goto('/en/listings/lst_bmw-m5-g90-2026');
    await waitForStablePage(page);
    const button = page.locator('.listing-cta .action-btn');
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'loading');
    await expect(button).toHaveAttribute('data-action-status', 'error');
    await expect(button).toContainText('Could not add; try again');
    await expect(page.locator('.visually-hidden[role="alert"]')).toContainText('Could not add; try again');

    await setFailMode(context, 'none');
    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'success');
    await expect(button).toContainText('Added to cart');
    await expect(page.locator('.cart-drawer')).toBeVisible();
    await page.locator('.cart-drawer-close').click();
    await expect(button).toHaveAttribute('data-action-status', 'idle', { timeout: 3500 });
    await expect(button).toContainText('In cart');
    await expect(button).toHaveJSProperty('disabled', true);
  });

  test('login form shows loading/error/retry, suppresses duplicate alerts and signs in', async ({ page, context }) => {
    await setFailMode(context, 'login');
    await page.goto('/en/login');
    await waitForStablePage(page);
    const submit = page.locator('form.auth-form button[type="submit"]');
    await expect(submit).toHaveJSProperty('disabled', true);

    await page.locator('input[type="email"]').fill('staff@velora.test');
    await page.locator('input[type="password"]').fill('secret');
    await expect(submit).toHaveJSProperty('disabled', false);
    await expect(submit).toHaveAttribute('data-action-status', 'idle');

    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    // Capture every transient loading assertion in one round trip so a fast
    // mock response (300ms) cannot move the form to the error state mid-check.
    const loadingSnapshot = await page.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>('form.auth-form button[type="submit"]');
      const live = document.querySelector<HTMLElement>('.visually-hidden[role="status"]');
      return {
        ariaBusy: button?.getAttribute('aria-busy'),
        ariaDisabled: button?.getAttribute('aria-disabled'),
        disabled: button ? button.disabled : null,
        focused: document.activeElement === button,
        liveText: live?.textContent ?? '',
        alerts: document.querySelectorAll('[role="alert"]').length
      };
    });
    expect(loadingSnapshot).toMatchObject({
      ariaBusy: 'true',
      ariaDisabled: 'true',
      disabled: false,
      focused: true,
      alerts: 0
    });
    expect(loadingSnapshot.liveText).toContain('Signing in');

    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(submit).toContainText('Sign-in failed');
    await expect(submit).toHaveAttribute('aria-disabled', 'false');
    await expect(submit).toHaveJSProperty('disabled', false);
    await expect(page.locator('.auth-error[role="alert"]')).toContainText('Incorrect email or password.');
    await expect(page.locator('[role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expectNoBlockingAxe(page, 'login error');

    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(submit).toHaveAttribute('data-action-status', 'error');

    await setFailMode(context, 'none');
    // Establish the mock session only now: visiting /login while already signed in
    // intentionally redirects away from the form.
    await staffSession(context);
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await page.waitForURL('**/en/garage');
    await expect(page.locator('main#main-content')).toBeVisible();
  });

  test('login error auto-returns to idle after four seconds and keeps the inline alert', async ({ page, context }) => {
    await setFailMode(context, 'login');
    await page.goto('/en/login');
    await waitForStablePage(page);
    const submit = await fillLogin(page, 'staff@velora.test', 'secret');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await page.waitForTimeout(900);
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(submit).toHaveAttribute('data-action-status', 'idle', { timeout: 4000 });
    await expect(submit).toContainText('Sign in');
    await expect(page.locator('.auth-error[role="alert"]')).toContainText('Incorrect email or password.');
  });

  test('unmounting a form clears the pending action timer', async ({ page, context }) => {
    await installActionTimerSpy(page);
    await setFailMode(context, 'login');
    await page.goto('/en/login');
    await waitForStablePage(page);
    const submit = await fillLogin(page, 'staff@velora.test', 'secret');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    const timers = await actionTimers(page);
    expect(timers.scheduled['4000']).toBeDefined();

    await page.locator('.auth-links a').first().click();
    await page.waitForURL('**/en/forgot-password');
    await expect
      .poll(async () => {
        const after = await actionTimers(page);
        return after.cleared.includes(timers.scheduled['4000']!);
      })
      .toBe(true);
  });

  test('forgot-password form shows error retry then switches to the sent panel', async ({ page, context }) => {
    await setFailMode(context, 'forgot');
    await page.goto('/en/forgot-password');
    await waitForStablePage(page);
    const submit = page.locator('form.auth-form button[type="submit"]');
    await expect(submit).toHaveJSProperty('disabled', true);
    await page.locator('input[type="email"]').fill('staff@velora.test');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(submit).toContainText('Could not send');
    await expect(page.locator('[role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expect(page.locator('.auth-error[role="alert"]')).toContainText('Too many attempts');

    await setFailMode(context, 'none');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(page.locator('.auth-success[role="status"]')).toBeVisible();
    await expect(page.locator('form.auth-form')).toHaveCount(0);
    await expect(page.locator('.auth-dev-token')).toBeVisible();
  });

  test('MFA form shows error retry and verifies into the return path', async ({ page, context }) => {
    await page.goto('/en/login');
    await waitForStablePage(page);
    const loginSubmit = await fillLogin(page, 'mfa@velora.test', 'secret');
    await loginSubmit.click();
    await page.waitForURL('**/en/mfa');
    await expect(page.locator('main#main-content')).toBeVisible();

    const submit = page.locator('form.auth-form button[type="submit"]');
    await expect(submit).toHaveJSProperty('disabled', true);
    await page.locator('input[autocomplete="one-time-code"]').fill('000000');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(submit).toContainText('Verification failed');
    await expect(page.locator('[role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expect(page.locator('.auth-error[role="alert"]')).toContainText('verification code is incorrect');

    await staffSession(context);
    await page.locator('input[autocomplete="one-time-code"]').fill('123456');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await page.waitForURL('**/en/garage');
    await expect(page.locator('main#main-content')).toBeVisible();
  });

  test('sales purchase request handles error retry, success lock, inline status and success timer', async ({ page, context }) => {
    await staffSession(context);
    await setFailMode(context, 'sales');
    await page.goto('/en/sales');
    await waitForStablePage(page);
    const submit = await fillSalesForm(page);

    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(submit).toHaveAttribute('aria-busy', 'true');
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await expect(submit).toHaveJSProperty('disabled', false);
    await expect(page.locator('.visually-hidden[role="status"]')).toContainText('Sending');
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(submit).toContainText('Could not send');
    await expect(page.locator('.auth-error[role="alert"]')).toContainText('Mock purchase request failure');
    await expect(page.locator('[role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);

    await setFailMode(context, 'none');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'loading');
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    await expect(submit).toContainText('Request sent');
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await expect(submit).toHaveJSProperty('disabled', false);
    await expect(page.locator('.auth-success[role="status"]')).toContainText('Your request was received.');
    await expect(page.locator('.visually-hidden[role="status"]')).toContainText('Request sent');
    const successStyle = await buttonStyle(submit);
    expect(successStyle.backgroundColor).toBe(await computedTokenColor(page, '--success-text'));
    expect(successStyle.color).toBe(await computedTokenColor(page, '--paper'));

    // Check the 2.4s success lifetime before running axe so the scan time does
    // not consume the timer window being asserted.
    // The success state stays focusable with aria-disabled="true"; Playwright treats
    // aria-disabled as non-actionable, so force the click to prove the click guard.
    await submit.click({ force: true });
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    await page.waitForTimeout(900);
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    await expect(submit).toHaveAttribute('data-action-status', 'idle', { timeout: 2500 });
    await expect(page.locator('.auth-success[role="status"]')).toBeVisible();
    await expectNoBlockingAxe(page, 'sales success', '.sales-grid form.auth-form');
  });
});

test.describe('button state motion and calm behavior', () => {
  test('reduced motion keeps full success/error colors, icons and text with no animation', async ({ page, context }) => {
    await applyFixedTheme(page);
    await setFailMode(context, 'cart');
    await page.goto('/en/vehicles/bmw-m5-2026');
    await waitForStablePage(page);
    const button = page.locator('.detail-add');
    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'error');
    const errorStyle = await buttonStyle(button);
    expect(errorStyle.backgroundColor).toBe(await computedTokenColor(page, '--danger'));
    expect(errorStyle.color).toBe(await computedTokenColor(page, '--paper'));
    expect(errorStyle.animationName).toBe('none');
    await expect(button.locator('.action-btn-icon')).toHaveCount(1);
    await expect(button.locator('.action-btn-label')).toContainText('Could not add; try again');

    await setFailMode(context, 'none');
    await button.click();
    await expect(button).toHaveAttribute('data-action-status', 'success');
    const successStyle = await buttonStyle(button);
    expect(successStyle.backgroundColor).toBe(await computedTokenColor(page, '--success-text'));
    expect(successStyle.color).toBe(await computedTokenColor(page, '--paper'));
    expect(successStyle.animationName).toBe('none');
    await expect(button.locator('.action-btn-icon')).toHaveCount(1);
    await expect(button.locator('.action-btn-label')).toContainText('Added to cart');
  });

  test.describe('showcase motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('plays one-shot pulse/shake in showcase and disables them in calm', async ({ page, context }) => {
      await applyFixedTheme(page);
      await applyExperienceCookie(page, { preset: 'showcase', calm: false });
      await setFailMode(context, 'cart');
      await page.goto('/en/vehicles/bmw-m5-2026');
      await waitForStablePage(page);
      await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');
      const button = page.locator('.detail-add');

      await button.click();
      await expect(button).toHaveAttribute('data-action-status', 'error');
      const shake = await buttonStyle(button);
      expect(shake.animationName).toBe('action-btn-shake');
      expect(shake.animationDuration).toBe('0.36s');
      expect(shake.animationIterationCount).toBe('1');

      await setFailMode(context, 'none');
      await button.click();
      await expect(button).toHaveAttribute('data-action-status', 'success');
      const pulse = await buttonStyle(button);
      expect(pulse.animationName).toBe('action-btn-pulse');
      expect(pulse.animationDuration).toBe('0.45s');
      expect(pulse.animationIterationCount).toBe('1');

      await applyExperienceCookie(page, { preset: 'calm', calm: true });
      await setFailMode(context, 'cart');
      await page.goto('/en/vehicles/bmw-m5-2026');
      await waitForStablePage(page);
      await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
      const calmButton = page.locator('.detail-add');
      await calmButton.click();
      await expect(calmButton).toHaveAttribute('data-action-status', 'error');
      const calmError = await buttonStyle(calmButton);
      expect(calmError.animationName).toBe('none');
      expect(calmError.backgroundColor).toBe(await computedTokenColor(page, '--danger'));
      expect(calmError.color).toBe(await computedTokenColor(page, '--paper'));
      await expect(calmButton.locator('.action-btn-icon')).toHaveCount(1);
      await expect(calmButton.locator('.action-btn-label')).toContainText('Could not add; try again');

      await setFailMode(context, 'none');
      await calmButton.click();
      await expect(calmButton).toHaveAttribute('data-action-status', 'success');
      const calmSuccess = await buttonStyle(calmButton);
      expect(calmSuccess.animationName).toBe('none');
      expect(calmSuccess.backgroundColor).toBe(await computedTokenColor(page, '--success-text'));
      expect(calmSuccess.color).toBe(await computedTokenColor(page, '--paper'));
      await expect(calmButton.locator('.action-btn-icon')).toHaveCount(1);
      await expect(calmButton.locator('.action-btn-label')).toContainText('Added to cart');
    });
  });
});

test.describe('button state RTL and narrow layouts', () => {
  test.describe('at 320 CSS px', () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test('Persian login error state fits and passes axe', async ({ page, context }) => {
      await applyFixedTheme(page, { theme: 'ivory-sand' });
      await setFailMode(context, 'login');
      await page.goto('/login');
      await waitForStablePage(page);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      const submit = page.locator('form.auth-form button[type="submit"]');
      await page.locator('input[type="email"]').fill('staff@velora.test');
      await page.locator('input[type="password"]').fill('secret');
      await submit.click();
      await expect(submit).toHaveAttribute('data-action-status', 'error');
      await expect(submit).toContainText(/[\u0600-\u06FF]/);
      await expect(submit.locator('.action-btn-icon')).toHaveCount(1);

      const metrics = await page.evaluate(() => {
        const rect = document.querySelector('form.auth-form button[type="submit"]')?.getBoundingClientRect();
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
      await expectNoBlockingAxe(page, 'Persian login error at 320px');
    });
  });

  test.describe('at 640x450 (200% zoom equivalent)', () => {
    test.use({ viewport: { width: 640, height: 450 } });

    test('vehicle detail error state fits without horizontal overflow', async ({ page, context }) => {
      await applyFixedTheme(page);
      await setFailMode(context, 'cart');
      await page.goto('/en/vehicles/bmw-m5-2026');
      await waitForStablePage(page);
      const button = page.locator('.detail-add');
      await button.click();
      await expect(button).toHaveAttribute('data-action-status', 'error');
      const metrics = await page.evaluate(() => {
        const rect = document.querySelector('.detail-add')?.getBoundingClientRect();
        return {
          left: rect?.left ?? -1,
          right: rect?.right ?? Number.POSITIVE_INFINITY,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      });
      expect(metrics.left).toBeGreaterThanOrEqual(-1);
      expect(metrics.right).toBeLessThanOrEqual(641);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
      // Scope axe to the purchase summary: offscreen `content-visibility: auto` print
      // sections are covered by the default-viewport route-a11y suite.
      await expectNoBlockingAxe(page, 'vehicle detail error at 200% zoom', '.detail-summary');
    });
  });
});
