import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  MAX_COMPARE,
  MAX_SAVED_SEARCHES,
  clearCompare,
  clearFavorites,
  clearSavedSearches,
  getDiscoveryState,
  removeFavorite,
  removeSavedSearch,
  resetDiscoverySlices,
  restoreCompareAt,
  restoreCompareSnapshot,
  restoreFavoriteAt,
  restoreFavoritesSnapshot,
  restoreSavedSearchAt,
  restoreSavedSearchesSnapshot,
  saveSearch,
  toggleCompare,
  toggleFavorite
} from '../src/discovery/discoveryStore';
import {
  emptyToastQueues,
  enqueueToast,
  latestUndoableToast,
  remainingAfterElapsed,
  removeToast,
  removeToastsByScopes,
  shouldHandleUndoShortcut,
  TOAST_MAX_QUEUED,
  TOAST_MAX_VISIBLE,
  canAttachUndo,
  type ToastItem,
  type ToastScope
} from '../src/experience/toastPolicy';
import {
  dismissAllToasts,
  dismissToastsForScopes,
  getToastState,
  showToast,
  undoToast
} from '../src/experience/toastStore';
import { BASE_URL, applyExperienceCookie, applyFixedTheme, waitForStablePage } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MAX_FAVORITES = 50;

function makeToast(id: string, patch: Partial<ToastItem> = {}): ToastItem {
  return {
    id,
    messageKey: 'toast.compare.addedGeneric',
    tone: 'status',
    createdAt: 1,
    ...patch
  };
}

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

async function installStorageWriteSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const scope = window as unknown as { __storageWrites?: number };
    scope.__storageWrites = 0;
    const proto = window.Storage?.prototype;
    if (!proto) return;
    const originalSet = proto.setItem;
    const originalRemove = proto.removeItem;
    const originalClear = proto.clear;
    const count = () => {
      scope.__storageWrites = (scope.__storageWrites ?? 0) + 1;
    };
    proto.setItem = function patched(this: Storage, key: string, value: string) {
      count();
      return originalSet.call(this, key, value);
    };
    proto.removeItem = function patched(this: Storage, key: string) {
      count();
      return originalRemove.call(this, key);
    };
    proto.clear = function patched(this: Storage) {
      count();
      return originalClear.call(this);
    };
  });
}

async function storageWrites(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __storageWrites?: number }).__storageWrites ?? 0);
}

/** 0 = favorite, 1 = compare, 2 = quick view. */
function cardTool(page: Page, cardIndex: number, toolIndex: 0 | 1 | 2) {
  return page
    .locator('.vehicle-grid .vehicle-card')
    .nth(cardIndex)
    .locator('.vehicle-tools button')
    .nth(toolIndex);
}

async function toastMetrics(page: Page) {
  return page.evaluate(() => {
    const rects = Array.from(document.querySelectorAll('.toast')).map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
      };
    });
    const dock = document.querySelector('.compare-dock')?.getBoundingClientRect();
    return {
      rects,
      dockTop: dock?.top ?? null,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    };
  });
}

test.describe('toast pure policy and safe undo', () => {
  test.beforeEach(() => {
    resetDiscoverySlices(['compareIds', 'favoriteIds', 'recentIds', 'recentSearches', 'savedSearches']);
    dismissAllToasts();
  });

  test('keeps three visible, queues overflow and promotes FIFO', () => {
    let state = emptyToastQueues;
    for (let index = 1; index <= 5; index += 1) {
      state = enqueueToast(state, makeToast(`t${index}`));
    }
    expect(TOAST_MAX_VISIBLE).toBe(3);
    expect(state.visible.map((toast) => toast.id)).toEqual(['t1', 't2', 't3']);
    expect(state.queue.map((toast) => toast.id)).toEqual(['t4', 't5']);

    const removed = removeToast(state, 't1');
    expect(removed.removed?.id).toBe('t1');
    expect(removed.state.visible.map((toast) => toast.id)).toEqual(['t2', 't3', 't4']);
    expect(removed.state.queue.map((toast) => toast.id)).toEqual(['t5']);

    const removedQueued = removeToast(removed.state, 't5');
    expect(removedQueued.removed?.id).toBe('t5');
    expect(removeToast(removedQueued.state, 'missing').state).toBe(removedQueued.state);

    let capped = emptyToastQueues;
    for (let index = 0; index < 30; index += 1) {
      capped = enqueueToast(capped, makeToast(`q${index}`));
    }
    expect(capped.visible).toHaveLength(3);
    expect(capped.queue).toHaveLength(TOAST_MAX_QUEUED);
    expect(capped.queue[0]?.id).toBe('q10');
    expect(capped.queue.at(-1)?.id).toBe('q29');
  });

  test('scope invalidation removes matching visible and queued toasts then fills slots', () => {
    expect(canAttachUndo('compare')).toBe(true);
    expect(canAttachUndo('favorites')).toBe(true);
    expect(canAttachUndo('savedSearches')).toBe(true);
    expect(canAttachUndo('garageSavedSearches')).toBe(true);
    expect(canAttachUndo(undefined)).toBe(false);

    let state = emptyToastQueues;
    state = enqueueToast(state, makeToast('compare-1', { scope: 'compare' }));
    state = enqueueToast(state, makeToast('favorite-1', { scope: 'favorites' }));
    state = enqueueToast(state, makeToast('garage-1', { scope: 'garageSavedSearches' }));
    state = enqueueToast(state, makeToast('favorite-queued', { scope: 'favorites' }));
    state = enqueueToast(state, makeToast('compare-queued', { scope: 'compare' }));
    expect(state.queue.map((toast) => toast.id)).toEqual(['favorite-queued', 'compare-queued']);

    const cleaned = removeToastsByScopes(state, new Set<ToastScope>(['compare', 'favorites']));
    expect(cleaned.visible.map((toast) => toast.id)).toEqual(['garage-1']);
    expect(cleaned.queue).toEqual([]);
    expect(removeToastsByScopes(cleaned, new Set())).toBe(cleaned);
  });

  test('shortcut policy guards editable/modal/modifiers and selects the latest undoable toast', () => {
    const base = { key: 'z', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
    expect(shouldHandleUndoShortcut(base)).toBe(true);
    expect(shouldHandleUndoShortcut({ ...base, key: 'Z' })).toBe(true);
    expect(shouldHandleUndoShortcut({ ...base, key: '\u0638', code: 'KeyZ' })).toBe(true);
    expect(shouldHandleUndoShortcut({ ...base, ctrlKey: false, metaKey: true })).toBe(true);
    expect(shouldHandleUndoShortcut({ ...base, ctrlKey: false, metaKey: false })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, shiftKey: true })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, altKey: true })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, editableTarget: true })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, modalOpen: true })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, defaultPrevented: true })).toBe(false);
    expect(shouldHandleUndoShortcut({ ...base, key: 'y', code: 'KeyY' })).toBe(false);

    const undoableA = makeToast('a', { scope: 'compare', undo: () => undefined });
    const undoableB = makeToast('b', { scope: 'favorites', undo: () => undefined });
    expect(latestUndoableToast([makeToast('info'), undoableA, undoableB, makeToast('alert', { tone: 'alert' })] )?.id).toBe('b');
    expect(latestUndoableToast([makeToast('info')])).toBeUndefined();

    expect(remainingAfterElapsed(8000, 3000)).toBe(5000);
    expect(remainingAfterElapsed(8000, 9000)).toBe(0);
    expect(remainingAfterElapsed(8000, -1000)).toBe(8000);
    expect(remainingAfterElapsed(Number.NaN, 1000)).toBe(0);
  });

  test('store closes on undo once, drops non-allowlisted undo and alerts on async failure', async () => {
    const events: string[] = [];
    const okId = showToast({
      messageKey: 'toast.compare.addedGeneric',
      scope: 'compare',
      undo: () => {
        events.push('undo');
      }
    });
    expect(await undoToast(okId)).toBe(true);
    expect(events).toEqual(['undo']);
    expect(await undoToast(okId)).toBe(false);

    const noScopeId = showToast({
      messageKey: 'toast.compare.addedGeneric',
      undo: () => {
        events.push('should-not-run');
      }
    });
    expect(getToastState().visible.find((toast) => toast.id === noScopeId)?.undo).toBeUndefined();
    expect(await undoToast(noScopeId)).toBe(false);
    expect(events).toEqual(['undo']);

    dismissAllToasts();
    const failId = showToast({
      messageKey: 'toast.favorite.removedGeneric',
      scope: 'favorites',
      undo: async () => {
        throw new Error('network');
      }
    });
    expect(await undoToast(failId)).toBe(false);
    const afterFailure = getToastState();
    expect(afterFailure.visible.some((toast) => toast.id === failId)).toBe(false);
    const alert = afterFailure.visible.find((toast) => toast.tone === 'alert');
    expect(alert?.messageKey).toBe('toast.undoFailed');

    dismissAllToasts();
    const compareId = showToast({ messageKey: 'toast.compare.addedGeneric', scope: 'compare' });
    const favoriteId = showToast({ messageKey: 'toast.favorite.addedGeneric', scope: 'favorites' });
    const garageId = showToast({ messageKey: 'toast.savedSearch.savedGeneric', scope: 'garageSavedSearches' });
    dismissToastsForScopes(['favorites']);
    const remaining = getToastState().visible.map((toast) => toast.id);
    expect(remaining).toContain(compareId);
    expect(remaining).toContain(garageId);
    expect(remaining).not.toContain(favoriteId);
  });

  test('discovery snapshots restore safely within caps and keep newer changes', () => {
    expect(toggleCompare('')).toBe('unchanged');
    for (const id of ['a', 'b', 'c', 'd']) toggleCompare(id);
    expect(toggleCompare('full')).toBe('full');
    expect(clearCompare()).toEqual(['a', 'b', 'c', 'd']);
    toggleCompare('new');
    restoreCompareSnapshot(['a', 'b', 'c', 'd']);
    expect(getDiscoveryState().compareIds).toEqual(['new', 'a', 'b', 'c']);
    expect(MAX_COMPARE).toBe(4);

    resetDiscoverySlices(['compareIds']);
    toggleCompare('a');
    toggleCompare('c');
    restoreCompareAt('b', 1);
    expect(getDiscoveryState().compareIds).toEqual(['a', 'b', 'c']);
    restoreCompareAt('a', 0);
    expect(getDiscoveryState().compareIds).toEqual(['a', 'b', 'c']);
    restoreCompareAt('z', 99);
    expect(getDiscoveryState().compareIds).toEqual(['a', 'b', 'c', 'z']);
    restoreCompareAt('y', 0);
    expect(getDiscoveryState().compareIds).toEqual(['a', 'b', 'c', 'z']);

    resetDiscoverySlices(['favoriteIds']);
    for (let index = 0; index < MAX_FAVORITES; index += 1) toggleFavorite(`f${index}`);
    expect(getDiscoveryState().favoriteIds).toHaveLength(MAX_FAVORITES);
    const favoriteSnapshot = clearFavorites();
    expect(favoriteSnapshot).toHaveLength(MAX_FAVORITES);
    toggleFavorite('new-favorite');
    restoreFavoritesSnapshot(favoriteSnapshot);
    expect(getDiscoveryState().favoriteIds).toHaveLength(MAX_FAVORITES);
    expect(getDiscoveryState().favoriteIds[0]).toBe('new-favorite');
    restoreFavoriteAt('late', 0);
    expect(getDiscoveryState().favoriteIds).toHaveLength(MAX_FAVORITES);
    expect(removeFavorite('not-present')).toBe(false);
    expect(toggleFavorite('')).toBe('unchanged');

    resetDiscoverySlices(['savedSearches']);
    const alpha = saveSearch('Alpha', { brand: 'bmw' });
    const beta = saveSearch('Beta', {});
    expect(alpha && beta).toBeTruthy();
    expect(getDiscoveryState().savedSearches.map((item) => item.name)).toEqual(['Beta', 'Alpha']);
    const removed = removeSavedSearch(alpha?.id ?? '');
    expect(removed?.name).toBe('Alpha');
    restoreSavedSearchAt(removed!, 1);
    expect(getDiscoveryState().savedSearches.map((item) => item.name)).toEqual(['Beta', 'Alpha']);
    restoreSavedSearchAt(removed!, 0);
    expect(getDiscoveryState().savedSearches).toHaveLength(2);
    const savedSnapshot = clearSavedSearches();
    expect(savedSnapshot).toHaveLength(2);
    saveSearch('Gamma', {});
    restoreSavedSearchesSnapshot(savedSnapshot);
    expect(getDiscoveryState().savedSearches.map((item) => item.name)).toEqual(['Gamma', 'Beta', 'Alpha']);
    expect(removeSavedSearch('missing')).toBeNull();

    resetDiscoverySlices(['savedSearches']);
    for (let index = 0; index < MAX_SAVED_SEARCHES; index += 1) saveSearch(`Search ${index}`, {});
    const fullSnapshot = clearSavedSearches();
    expect(fullSnapshot).toHaveLength(MAX_SAVED_SEARCHES);
    saveSearch('Fresh', {});
    restoreSavedSearchesSnapshot(fullSnapshot);
    expect(getDiscoveryState().savedSearches).toHaveLength(MAX_SAVED_SEARCHES);
    expect(getDiscoveryState().savedSearches[0]?.name).toBe('Fresh');
  });

  test('privacy reset invalidates only local scopes and blocks stale undo', async () => {
    const compareId = showToast({
      messageKey: 'toast.compare.addedGeneric',
      scope: 'compare',
      undo: () => toggleCompare('stale-compare')
    });
    const favoriteId = showToast({
      messageKey: 'toast.favorite.addedGeneric',
      scope: 'favorites',
      undo: () => toggleFavorite('stale-favorite')
    });
    const garageId = showToast({
      messageKey: 'toast.savedSearch.savedGeneric',
      scope: 'garageSavedSearches',
      undo: () => undefined
    });

    resetDiscoverySlices(['compareIds']);
    const afterCompare = getToastState().visible.map((toast) => toast.id);
    expect(afterCompare).not.toContain(compareId);
    expect(afterCompare).toContain(favoriteId);
    expect(afterCompare).toContain(garageId);
    expect(getDiscoveryState().compareIds).toEqual([]);

    resetDiscoverySlices(['favoriteIds']);
    const afterFavorites = getToastState().visible.map((toast) => toast.id);
    expect(afterFavorites).not.toContain(favoriteId);
    expect(afterFavorites).toContain(garageId);
    expect(getDiscoveryState().favoriteIds).toEqual([]);
    await expect(undoToast(compareId)).resolves.toBe(false);
    await expect(undoToast(favoriteId)).resolves.toBe(false);
  });
});

test.describe('toast host UI', () => {
  test.use({ reducedMotion: 'no-preference' });

  test.beforeEach(async ({ page }) => {
    await applyFixedTheme(page);
  });

  test('shows named toasts, caps at three, promotes the queue and pauses on hover/focus/hidden tab', async ({ page }) => {
    await installStorageWriteSpy(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('.vehicle-card').first()).toBeVisible();

    for (let index = 0; index < 5; index += 1) {
      await cardTool(page, index, 0).click();
    }

    const toasts = page.locator('.toast');
    await expect(toasts).toHaveCount(3);
    const ids = await toasts.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-toast-id'))
    );
    expect(new Set(ids).size).toBe(3);
    await expect(page.locator('.toast-message').first()).toContainText('saved to favorites');
    await expect(toasts.first()).toHaveAttribute('data-toast-scope', 'favorites');

    const first = page.locator('.toast').first();
    await first.hover();
    await expect(first).toHaveAttribute('data-toast-paused', 'true');
    await page.mouse.move(2, 2);
    await expect(first).toHaveAttribute('data-toast-paused', 'false');

    await first.locator('.toast-undo').focus();
    await expect(first).toHaveAttribute('data-toast-paused', 'true');
    await page.evaluate(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
    });
    await expect(first).toHaveAttribute('data-toast-paused', 'false');

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(first).toHaveAttribute('data-toast-paused', 'true');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(first).toHaveAttribute('data-toast-paused', 'false');

    const closedId = ids[0];
    expect(closedId).toBeTruthy();
    await page.locator(`[data-toast-id="${closedId}"] .toast-close`).click();
    await expect(toasts).toHaveCount(3);
    const afterIds = await toasts.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-toast-id'))
    );
    expect(afterIds).not.toContain(closedId);
    expect(afterIds.filter((id) => !ids.includes(id))).toHaveLength(1);
    expect(await storageWrites(page)).toBe(0);
  });

  test('auto-dismisses after eight seconds and resumes remaining time after a pause', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    // Freeze the fake clock so assertion/action latency never consumes part of
    // the eight-second toast lifetime before the explicit fast-forward steps.
    const start = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));

    await cardTool(page, 0, 0).click();
    const toast = page.locator('.toast').first();
    await expect(toast).toBeVisible();

    await page.clock.fastForward(4000);
    await expect(toast).toBeVisible();

    await toast.hover();
    await expect(toast).toHaveAttribute('data-toast-paused', 'true');
    await page.clock.fastForward(6000);
    await expect(toast).toBeVisible();

    await page.mouse.move(2, 2);
    await expect(toast).toHaveAttribute('data-toast-paused', 'false');
    await page.clock.fastForward(3000);
    await expect(toast).toBeVisible();
    await page.clock.fastForward(1100);
    await expect(page.locator('.toast')).toHaveCount(0);
  });

  test('showcase animates, calm removes motion, and print hides the host', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');

    await cardTool(page, 0, 0).click();
    const toast = page.locator('.toast');
    await expect(toast).toBeVisible();
    const showcaseAnimation = await toast.evaluate((element) => ({
      name: getComputedStyle(element).animationName,
      duration: getComputedStyle(element).animationDuration
    }));
    expect(showcaseAnimation.name).toBe('toast-in');
    expect(showcaseAnimation.duration).toBe('0.22s');

    await applyExperienceCookie(page, { preset: 'calm', calm: true });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');

    await cardTool(page, 0, 0).click();
    await expect(toast).toBeVisible();
    await expect(page.locator('.toast-host')).toHaveAttribute('data-toast-calm', 'true');
    expect(await toast.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');

    await page.emulateMedia({ media: 'print' });
    await expect(toast).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await expect(toast).toBeVisible();
  });

  test('stays visible in Focus Mode above the exit control and Undo works there', async ({ page }) => {
    await page.context().addCookies([{ name: 'velora_focus_mode', value: '1', url: BASE_URL }]);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-focus-mode', 'on');
    await expect(page.locator('.focus-exit')).toBeVisible();

    await cardTool(page, 0, 0).click();
    const toast = page.locator('.toast');
    await expect(toast).toBeVisible();
    const positions = await page.evaluate(() => {
      const toastRect = document.querySelector('.toast')?.getBoundingClientRect();
      const exitRect = document.querySelector('.focus-exit')?.getBoundingClientRect();
      return {
        toastBottom: toastRect?.bottom ?? Number.POSITIVE_INFINITY,
        exitTop: exitRect?.top ?? -1
      };
    });
    expect(positions.toastBottom).toBeLessThanOrEqual(positions.exitTop - 4);

    await toast.locator('.toast-undo').click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(cardTool(page, 0, 0)).toHaveAttribute('aria-pressed', 'false');
  });

  test('places toasts bottom inline-end above the compare dock in LTR and RTL', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await cardTool(page, 0, 1).click();
    await expect(page.locator('.compare-dock')).toBeVisible();
    await expect(page.locator('.toast')).toBeVisible();

    const ltr = await toastMetrics(page);
    expect(ltr.dockTop).not.toBeNull();
    expect(ltr.rects).toHaveLength(1);
    const ltrToast = ltr.rects[0]!;
    expect(ltr.viewportWidth - ltrToast.right).toBeGreaterThanOrEqual(12);
    expect(ltr.viewportWidth - ltrToast.right).toBeLessThanOrEqual(24);
    expect(ltrToast.bottom).toBeLessThanOrEqual(ltr.dockTop! - 20);

    await applyFixedTheme(page, { theme: 'ivory-sand' });
    await page.goto('/');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await cardTool(page, 1, 1).click();
    await expect(page.locator('.compare-dock')).toBeVisible();
    await expect(page.locator('.toast')).toBeVisible();

    const rtl = await toastMetrics(page);
    expect(rtl.dockTop).not.toBeNull();
    expect(rtl.rects).toHaveLength(1);
    const rtlToast = rtl.rects[0]!;
    expect(rtlToast.left).toBeGreaterThanOrEqual(12);
    expect(rtlToast.left).toBeLessThanOrEqual(24);
    expect(rtlToast.bottom).toBeLessThanOrEqual(rtl.dockTop! - 20);
  });

  const axeScenarios = [
    { name: 'en obsidian', path: '/en', theme: 'obsidian' as const },
    { name: 'fa ivory-sand', path: '/', theme: 'ivory-sand' as const }
  ];
  for (const scenario of axeScenarios) {
    test(`toast open passes axe (${scenario.name})`, async ({ page }) => {
      await applyFixedTheme(page, { theme: scenario.theme });
      await applyExperienceCookie(page, { preset: 'showcase', calm: false });
      await page.goto(scenario.path);
      await waitForStablePage(page);
      await cardTool(page, 0, 0).click();
      await expect(page.locator('.toast')).toBeVisible();
      await expectNoBlockingAxe(page, `toast open (${scenario.name})`);
    });
  }

  test.describe('at 320 CSS px', () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test('two toasts fit without overflow and clear the compare dock', async ({ page }) => {
      await applyExperienceCookie(page, { preset: 'showcase', calm: false });
      await page.goto('/en');
      await waitForStablePage(page);
      await cardTool(page, 0, 0).click();
      await cardTool(page, 0, 1).click();
      await expect(page.locator('.toast')).toHaveCount(2);
      await expect(page.locator('.compare-dock')).toBeVisible();

      const fit = await toastMetrics(page);
      expect(fit.dockTop).not.toBeNull();
      expect(fit.rects).toHaveLength(2);
      for (const rect of fit.rects) {
        expect(rect.left).toBeGreaterThanOrEqual(-1);
        expect(rect.right).toBeLessThanOrEqual(321);
        expect(rect.top).toBeGreaterThanOrEqual(-1);
        expect(rect.bottom).toBeLessThanOrEqual(fit.dockTop! - 4);
      }
      expect(fit.scrollWidth).toBeLessThanOrEqual(fit.clientWidth + 1);
      await expectNoBlockingAxe(page, 'toasts at 320px');
    });
  });

  test('LIFO shortcut guards, modal guard, close-discard and visible Undo button', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);

    const favorite = cardTool(page, 0, 0);
    const compare = cardTool(page, 0, 1);
    await favorite.click();
    await compare.click();
    await expect(page.locator('.toast')).toHaveCount(2);
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    await expect(compare).toHaveAttribute('aria-pressed', 'true');

    await page.locator('.search-field input').focus();
    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(2);
    await expect(compare).toHaveAttribute('aria-pressed', 'true');

    await page.evaluate(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
    });
    await page.keyboard.press('Control+Shift+z');
    await expect(page.locator('.toast')).toHaveCount(2);
    await page.keyboard.press('Control+Alt+z');
    await expect(page.locator('.toast')).toHaveCount(2);

    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(1);
    await expect(compare).toHaveAttribute('aria-pressed', 'false');
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(favorite).toHaveAttribute('aria-pressed', 'false');

    await favorite.click();
    await expect(page.locator('.toast')).toHaveCount(1);
    await cardTool(page, 0, 2).click();
    const dialog = page.locator('.quickview-scrim [role="dialog"], .quickview-scrim[role="dialog"]');
    await expect(page.locator('.quickview-scrim')).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(1);
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(favorite).toHaveAttribute('aria-pressed', 'false');

    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.toast-close').click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');

    const secondCompare = cardTool(page, 1, 1);
    await secondCompare.click();
    await expect(page.locator('.toast')).toHaveCount(1);
    await expect(page.locator('.toast-undo')).toBeVisible();
    await page.locator('.toast-undo').click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(secondCompare).toHaveAttribute('aria-pressed', 'false');
  });

  test('Privacy Center clearing dismisses stale undo toasts and cannot resurrect data', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);

    const favorite = cardTool(page, 0, 0);
    await favorite.click();
    await expect(favorite).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.toast')).toHaveCount(1);

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-privacy-open="true"]').click();
    await expect(page.locator('.privacy-dialog')).toBeVisible();
    await page.locator('[data-privacy-clear="favorites"]').click();
    await expect(page.locator('.toast')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(page.locator('.privacy-dialog')).toHaveCount(0);
    await expect(favorite).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Control+z');
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(favorite).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => document.cookie)).not.toContain('velora_favorites=');
  });

  test('local saved searches show named, count and restore toasts', async ({ page }) => {
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);

    const savedSection = page.locator('.saved-searches').first();
    await savedSection.locator('.save-search-form input').first().fill('Weekend SUV');
    await savedSection.getByRole('button', { name: 'Save this search' }).click();
    await expect(page.locator('.toast-message')).toContainText('Saved search “Weekend SUV” saved.');
    await expect(savedSection.locator('.saved-list li')).toHaveCount(1);

    await page.locator('.toast-close').click();
    await savedSection.getByRole('button', { name: 'Clear saved searches' }).click();
    await expect(page.locator('.toast-message')).toContainText('All saved searches cleared (1).');
    await expect(savedSection.locator('.saved-list li')).toHaveCount(0);
    await page.locator('.toast-undo').click();
    await expect(savedSection.locator('.saved-list li')).toHaveCount(1);
    await expect(savedSection.locator('.saved-list li')).toContainText('Weekend SUV');

    await savedSection.locator('.saved-list li').getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('.toast-message')).toContainText('Saved search “Weekend SUV” removed.');
    await expect(savedSection.locator('.saved-list li')).toHaveCount(0);
    await page.locator('.toast-undo').click();
    await expect(savedSection.locator('.saved-list li')).toHaveCount(1);
    await expect(savedSection.locator('.saved-list li')).toContainText('Weekend SUV');
  });

  test('Garage server saved searches provide async Undo for create and remove', async ({ page, context }) => {
    await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en/garage');
    await waitForStablePage(page);

    const section = page.locator('.server-saved-searches');
    await expect(section).toBeVisible();
    const nameInput = section.locator('.save-search-form input').first();

    await nameInput.fill('Server search');
    await section.getByRole('button', { name: 'Save this search' }).click();
    await expect(page.locator('.toast-message')).toContainText('Saved search “Server search” saved.');
    await expect(section.locator('.saved-list li')).toHaveCount(1);
    await page.locator('.toast-undo').click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(section.locator('.saved-list li')).toHaveCount(0);

    await nameInput.fill('Server second');
    await section.getByRole('button', { name: 'Save this search' }).click();
    await expect(page.locator('.toast-message')).toContainText('Saved search “Server second” saved.');
    await expect(section.locator('.saved-list li')).toHaveCount(1);
    await page.locator('.toast-close').click();
    await expect(page.locator('.toast')).toHaveCount(0);

    await section.locator('.saved-list li').getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('.toast-message')).toContainText('Saved search “Server second” removed.');
    await expect(section.locator('.saved-list li')).toHaveCount(0);
    await page.locator('.toast-undo').click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(section.locator('.saved-list li')).toHaveCount(1);
    await expect(section.locator('.saved-list li')).toContainText('Server second');
  });
});
