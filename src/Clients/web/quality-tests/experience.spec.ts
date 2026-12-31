import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  defaultStoredExperience,
  effectivePreset,
  parseStoredExperience,
  serializeStoredExperience
} from '../src/experience/experienceConfig';
import {
  EffectRegistry,
  canRunEffect,
  selectRunnableEffects,
  type EffectContext,
  type EffectDefinition
} from '../src/experience/effectRegistry';
import { MotionDirector } from '../src/experience/motionDirector';
import { resolveDeviceTier, TierHysteresis } from '../src/experience/deviceTier';
import { discoveryCookieNames } from '../src/discovery/discoveryStore';
import { onboardingCookieName } from '../src/experience/onboarding';
import { currencyCookieName } from '../src/currency/currencyStore';
import { ALERT_RULE_DRAFT_COOKIE } from '../src/forms/formDraft';
import {
  autoThemeCookieName,
  contrastCookieName,
  finishCookieName,
  haloCookieName,
  lightCookieName,
  reflectAngleCookieName,
  themeCookieName
} from '../src/theme/themes';
import { seasonCookieName } from '../src/theme/seasonStore';
import {
  BASE_URL,
  applyExperienceCookie,
  applyFixedTheme,
  experienceCookieValue,
  waitForStablePage
} from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const allowlistedCookies = [
  themeCookieName,
  autoThemeCookieName,
  lightCookieName,
  finishCookieName,
  haloCookieName,
  reflectAngleCookieName,
  contrastCookieName,
  seasonCookieName,
  currencyCookieName,
  'velora_experience',
  'velora_focus_mode',
  onboardingCookieName,
  ...Object.values(discoveryCookieNames),
  ALERT_RULE_DRAFT_COOKIE
];

function encodedJson(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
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

test.describe('experience pure policy', () => {
  test('experience cookie payload validates and round-trips version 1', () => {
    expect(parseStoredExperience(null)).toBeNull();
    expect(parseStoredExperience('not-json')).toBeNull();
    expect(parseStoredExperience(JSON.stringify({ version: 2, preset: 'calm', density: 'comfortable' }))).toBeNull();
    expect(parseStoredExperience(JSON.stringify({ version: 1, preset: 'turbo', density: 'comfortable' }))).toBeNull();
    expect(parseStoredExperience(JSON.stringify({ version: 1, preset: 'calm', density: 'tiny' }))).toBeNull();
    expect(parseStoredExperience(JSON.stringify({ version: 1, preset: 'calm', density: 'spacious' }))).toMatchObject({
      preset: 'calm',
      density: 'spacious',
      calm: true
    });

    const serialized = serializeStoredExperience({
      preset: 'showcase',
      calm: false,
      density: 'compact',
      tier: 'high',
      updatedAt: 123,
      version: 1
    });
    expect(parseStoredExperience(serialized)).toEqual({
      preset: 'showcase',
      calm: false,
      density: 'compact',
      tier: 'high',
      updatedAt: 123,
      version: 1
    });
    expect(serializeStoredExperience({ ...defaultStoredExperience, updatedAt: 5 })).not.toContain('"tier"');
    expect(effectivePreset('showcase', false, true)).toBe('calm');
    expect(effectivePreset('showcase', true, false)).toBe('calm');
    expect(effectivePreset('showcase', false, false)).toBe('showcase');
  });

  test('device tier resolution is conservative and respects reduced motion/Save-Data', () => {
    expect(resolveDeviceTier({ reducedMotion: true, deviceMemory: 16, hardwareConcurrency: 16 })).toBe('static');
    expect(resolveDeviceTier({ saveData: true, deviceMemory: 16, hardwareConcurrency: 16 })).toBe('static');
    expect(resolveDeviceTier({ deviceMemory: 2 })).toBe('low');
    expect(resolveDeviceTier({ hardwareConcurrency: 2 })).toBe('low');
    expect(resolveDeviceTier({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe('high');
    expect(resolveDeviceTier({ deviceMemory: 4, hardwareConcurrency: 4 })).toBe('medium');

    const hysteresis = new TierHysteresis('high', 3);
    expect(hysteresis.observe('low')).toBe('high');
    expect(hysteresis.observe('low')).toBe('high');
    expect(hysteresis.observe('medium')).toBe('high');
    expect(hysteresis.observe('low')).toBe('high');
    expect(hysteresis.observe('low')).toBe('high');
    expect(hysteresis.observe('low')).toBe('low');
  });

  test('effect registry blocks motion in calm/Save-Data and allows one heavy effect', () => {
    const context: EffectContext = {
      preset: 'showcase',
      tier: 'high',
      reducedMotion: false,
      saveData: false,
      hidden: false,
      visible: true,
      finePointer: true
    };
    const heavyA: EffectDefinition = {
      id: 'heavy-a',
      priority: 10,
      cost: 'heavy',
      requires: ['motion', 'visibility'],
      mount: () => undefined
    };
    const heavyB: EffectDefinition = {
      id: 'heavy-b',
      priority: 20,
      cost: 'heavy',
      requires: ['motion'],
      mount: () => undefined
    };
    const medium: EffectDefinition = {
      id: 'medium',
      priority: 5,
      cost: 'medium',
      requires: ['visibility'],
      mount: () => undefined
    };
    const light: EffectDefinition = {
      id: 'light',
      priority: 1,
      cost: 'light',
      mount: () => undefined
    };

    expect(selectRunnableEffects([heavyA, heavyB, medium, light], context).map((effect) => effect.id)).toEqual([
      'heavy-b',
      'medium',
      'light'
    ]);

    const calmContext = { ...context, preset: 'calm' as const };
    expect(canRunEffect(heavyA, calmContext)).toBe(false);
    expect(canRunEffect(medium, calmContext)).toBe(false);
    expect(canRunEffect(light, calmContext)).toBe(true);
    expect(canRunEffect(heavyA, { ...context, reducedMotion: true })).toBe(false);
    expect(canRunEffect(heavyA, { ...context, saveData: true })).toBe(false);
    expect(canRunEffect(heavyA, { ...context, hidden: true })).toBe(false);
    expect(canRunEffect(heavyA, { ...context, visible: false })).toBe(false);
    expect(canRunEffect(heavyA, { ...context, finePointer: false })).toBe(true);

    // Showcase ignores the device-tier ceiling; balanced still honors it.
    expect(canRunEffect(heavyA, { ...context, tier: 'static' })).toBe(true);
    expect(canRunEffect(heavyA, { ...context, tier: 'low' })).toBe(true);
    expect(canRunEffect(heavyA, { ...context, preset: 'balanced', tier: 'static' })).toBe(false);
    expect(canRunEffect(heavyA, { ...context, preset: 'balanced', tier: 'low' })).toBe(false);
    expect(canRunEffect(medium, { ...context, preset: 'balanced', tier: 'low' })).toBe(true);
    expect(canRunEffect(light, { ...context, preset: 'balanced', tier: 'static' })).toBe(true);
  });

  test('motion director enforces at most one mounted heavy effect', () => {
    const registry = new EffectRegistry();
    const director = new MotionDirector(registry);
    const mounted: string[] = [];
    const heavy = (id: string): EffectDefinition => ({
      id,
      priority: 1,
      cost: 'heavy',
      requires: ['motion', 'visibility'],
      mount: () => {
        mounted.push(id);
        return () => {
          const index = mounted.indexOf(id);
          if (index >= 0) mounted.splice(index, 1);
        };
      }
    });
    registry.register(heavy('heavy-one'));
    registry.register(heavy('heavy-two'));

    const target = {} as HTMLElement;
    // The safe default is calm, so heavy effects stay off until showcase is chosen.
    expect(director.mount('heavy-one', target)).toBe(false);
    expect(mounted).toEqual([]);
    expect(director.mount('heavy-one', target, { preset: 'showcase' })).toBe(true);
    expect(director.mount('heavy-two', target, { preset: 'showcase' })).toBe(false);
    expect(director.snapshot().mountedIds).toEqual(['heavy-one']);
    expect(mounted).toEqual(['heavy-one']);

    director.unmount('heavy-one');
    expect(director.mount('heavy-two', target, { preset: 'showcase' })).toBe(true);
    expect(mounted).toEqual(['heavy-two']);

    director.pause();
    expect(mounted).toEqual([]);
    expect(director.snapshot().paused).toBe(true);
    director.unmountAll();
  });
});

test.describe('experience defaults, calm, density and focus', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('defaults to calm/comfortable pre-paint without cookies or Web Storage writes', async ({ page }) => {
    await installStorageWriteSpy(page);
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-experience', 'calm');
    await expect(root).toHaveAttribute('data-density', 'comfortable');
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-focus-mode'))).toBe(false);

    const probe = await page.evaluate(() => {
      const element = document.createElement('div');
      element.style.animation = 'spin 1s linear infinite';
      element.style.transition = 'opacity 0.3s ease';
      document.body.append(element);
      const styles = getComputedStyle(element);
      const result = {
        animationName: styles.animationName,
        animationDuration: styles.animationDuration,
        transitionDuration: styles.transitionDuration
      };
      element.remove();
      return result;
    });
    expect(probe.animationName).toBe('none');
    expect(probe.animationDuration).toBe('0s');
    expect(probe.transitionDuration).toBe('0s');

    const cookie = await page.evaluate(() => document.cookie);
    expect(cookie).not.toContain('velora_experience=');
    expect(cookie).not.toContain('velora_focus_mode=');
    expect(await storageWrites(page)).toBe(0);
  });

  test('selects balanced/showcase, persists the cookie, allows motion and calm pauses autoplay', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-experience-option="balanced"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'balanced');

    const payload = await page.evaluate(() => {
      const match = document.cookie.match(/velora_experience=([^;]+)/);
      return match ? JSON.parse(decodeURIComponent(match[1] ?? '')) : null;
    });
    expect(payload).toMatchObject({
      preset: 'balanced',
      calm: false,
      density: 'comfortable',
      version: 1
    });

    const movingName = await page.evaluate(() => {
      const element = document.createElement('div');
      element.style.animation = 'spin 1s linear infinite';
      document.body.append(element);
      const name = getComputedStyle(element).animationName;
      element.remove();
      return name;
    });
    expect(movingName).toBe('spin');

    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'balanced');

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-experience-option="showcase"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');
    await expect(page.locator('[data-calm-toggle="true"]')).toHaveAttribute('aria-checked', 'false');

    await page.evaluate(() => {
      const scope = window as unknown as { __pauseCalls?: number };
      scope.__pauseCalls = 0;
      const original = HTMLMediaElement.prototype.pause;
      HTMLMediaElement.prototype.pause = function patched(this: HTMLMediaElement) {
        scope.__pauseCalls = (scope.__pauseCalls ?? 0) + 1;
        return original.call(this);
      };
      const video = document.createElement('video');
      video.autoplay = true;
      video.muted = true;
      video.setAttribute('data-test-autoplay', 'true');
      document.body.append(video);
    });

    await page.locator('[data-calm-toggle="true"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await expect(page.locator('[data-calm-toggle="true"]')).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => (window as unknown as { __pauseCalls?: number }).__pauseCalls ?? 0)).toBeGreaterThan(0);
    expect(await page.evaluate(() => (document.querySelector('[data-test-autoplay]') as HTMLVideoElement | null)?.paused)).toBe(true);
    expect(
      await page.evaluate(() => {
        const match = document.cookie.match(/velora_experience=([^;]+)/);
        return match ? JSON.parse(decodeURIComponent(match[1] ?? '')) : null;
      })
    ).toMatchObject({ preset: 'calm', calm: true, version: 1 });
  });

  test('density and focus mode persist, expose attributes and focus exits on Escape', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto('/en');
    await waitForStablePage(page);

    const comfortableSpace = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--space-5').trim()
    );
    await page.locator('.pref-panel summary').click();
    await page.locator('[data-density-option="compact"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--space-5').trim())
    ).toBe('18px');
    expect(comfortableSpace).not.toBe('18px');

    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
    expect(
      await page.evaluate(() => {
        const match = document.cookie.match(/velora_experience=([^;]+)/);
        return match ? JSON.parse(decodeURIComponent(match[1] ?? '')) : null;
      })
    ).toMatchObject({ density: 'compact', version: 1 });

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-focus-toggle="true"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-focus-mode', 'on');
    await expect(page.locator('.focus-exit')).toBeVisible();
    await expect(page.locator('.site-nav')).toBeHidden();
    await expect(page.locator('.site-footer')).toBeHidden();
    expect(await page.evaluate(() => document.cookie)).toContain('velora_focus_mode=1');

    await page.keyboard.press('Escape');
    await expect(page.locator('html')).not.toHaveAttribute('data-focus-mode', 'on');
    await expect(page.locator('.focus-exit')).toHaveCount(0);
    await expect(page.locator('.site-nav')).toBeVisible();
    expect(await page.evaluate(() => document.cookie)).not.toContain('velora_focus_mode=');
  });
});

test.describe('reduced motion and viewport reflow', () => {
  test('reduced motion locks the calm switch on and keeps calm attributes', async ({ page }) => {
    await applyFixedTheme(page);
    await applyExperienceCookie(page, { preset: 'showcase', calm: false });
    await page.goto('/en');
    await waitForStablePage(page);

    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await page.locator('.pref-panel summary').click();
    const calmToggle = page.locator('[data-calm-toggle="true"]');
    await expect(calmToggle).toHaveAttribute('aria-checked', 'true');
    await expect(calmToggle).toBeDisabled();
  });

  test.describe('320 CSS px', () => {
    test.use({ viewport: { width: 320, height: 640 }, reducedMotion: 'no-preference' });

    test('preference panel and privacy dialog fit without horizontal overflow', async ({ page }) => {
      await applyFixedTheme(page);
      await page.goto('/');
      await waitForStablePage(page);

      await page.locator('.pref-panel summary').click();
      await expect(page.locator('.pref-pop')).toBeVisible();
      const panelFits = await page.evaluate(() => {
        const panel = document.querySelector('.pref-pop')?.getBoundingClientRect();
        return {
          left: panel?.left ?? -1,
          right: panel?.right ?? Number.POSITIVE_INFINITY,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      });
      expect(panelFits.left).toBeGreaterThanOrEqual(-1);
      expect(panelFits.right).toBeLessThanOrEqual(321);
      expect(panelFits.scrollWidth).toBeLessThanOrEqual(panelFits.clientWidth + 1);

      await page.locator('[data-privacy-open="true"]').click();
      const dialog = page.locator('.privacy-dialog');
      await expect(dialog).toBeVisible();
      const dialogFits = await page.evaluate(() => {
        const rect = document.querySelector('.privacy-dialog')?.getBoundingClientRect();
        return {
          left: rect?.left ?? -1,
          right: rect?.right ?? Number.POSITIVE_INFINITY,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        };
      });
      expect(dialogFits.left).toBeGreaterThanOrEqual(-1);
      expect(dialogFits.right).toBeLessThanOrEqual(321);
      expect(dialogFits.scrollWidth).toBeLessThanOrEqual(dialogFits.clientWidth + 1);
      await expectNoBlockingAxe(page, 'privacy dialog at 320px');
    });
  });
});

test.describe('privacy center', () => {
  test('lists the cookie allowlist, clears categories live, keeps auth cookies and restores focus', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installStorageWriteSpy(page);
    await applyFixedTheme(page, { theme: 'pearl-daylight' });
    await page.context().addCookies([
      { name: 'velora_experience', value: experienceCookieValue({ preset: 'showcase', calm: false }), url: BASE_URL },
      { name: currencyCookieName, value: 'EUR', url: BASE_URL },
      { name: discoveryCookieNames.compareIds, value: encodedJson(['lst_a', 'lst_b']), url: BASE_URL },
      { name: discoveryCookieNames.favoriteIds, value: encodedJson(['lst_c']), url: BASE_URL },
      { name: discoveryCookieNames.recentIds, value: encodedJson(['lst_d']), url: BASE_URL },
      { name: discoveryCookieNames.recentSearches, value: encodedJson(['bmw']), url: BASE_URL },
      { name: discoveryCookieNames.savedSearches, value: encodedJson([]), url: BASE_URL },
      {
        name: ALERT_RULE_DRAFT_COOKIE,
        value: encodedJson({
          version: 1,
          key: 'alert-rule',
          owner: 'guest',
          updatedAt: 1_700_000_000_000,
          expiresAt: 1_700_086_400_000,
          data: { name: 'Weekend', query: 'm5', brand: '', bodyType: '', fuelType: '', isActive: true }
        }),
        url: BASE_URL
      },
      { name: 'velora_unrelated', value: 'keep', url: BASE_URL },
      { name: 'velora_session', value: 'secret', url: BASE_URL, httpOnly: true }
    ]);

    await page.goto('/en');
    await waitForStablePage(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'showcase');

    await page.locator('.pref-panel summary').click();
    const trigger = page.locator('[data-privacy-open="true"]');
    await trigger.click();

    const dialog = page.locator('.privacy-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('.privacy-close')).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await expect(page.locator('.privacy-cookie-list code')).toHaveCount(allowlistedCookies.length);

    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('[data-privacy-clear-all="true"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.privacy-close')).toBeFocused();

    const idleStatus = await page.locator('[data-privacy-status]').innerText();
    await page.locator('[data-privacy-clear="appearance"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');
    await expect(page.locator('[data-privacy-status]')).not.toHaveText(idleStatus);
    const afterAppearance = await page.evaluate(() => document.cookie);
    for (const name of [
      themeCookieName,
      autoThemeCookieName,
      lightCookieName,
      finishCookieName,
      haloCookieName,
      reflectAngleCookieName,
      contrastCookieName,
      currencyCookieName
    ]) {
      expect(afterAppearance).not.toContain(`${name}=`);
    }
    expect(afterAppearance).toContain('velora_experience=');
    expect(afterAppearance).toContain(`${discoveryCookieNames.compareIds}=`);

    await page.locator('[data-privacy-clear="experience"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'calm');
    await expect(page.locator('html')).toHaveAttribute('data-density', 'comfortable');
    const afterExperience = await page.evaluate(() => document.cookie);
    expect(afterExperience).not.toContain('velora_experience=');
    expect(afterExperience).not.toContain('velora_focus_mode=');
    expect(afterExperience).toContain(`${discoveryCookieNames.compareIds}=`);

    await page.locator('[data-privacy-clear-all="true"]').click();
    const afterAll = await page.evaluate(() => document.cookie);
    for (const name of allowlistedCookies) {
      expect(afterAll).not.toContain(`${name}=`);
    }
    expect(await storageWrites(page)).toBe(0);

    const browserCookies = await page.context().cookies();
    const names = browserCookies.map((cookie) => cookie.name);
    for (const name of allowlistedCookies) {
      expect(names).not.toContain(name);
    }
    expect(names).toContain('velora_unrelated');
    const sessionCookie = browserCookies.find((cookie) => cookie.name === 'velora_session');
    expect(sessionCookie?.value).toBe('secret');
    expect(sessionCookie?.httpOnly).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });

  const scenarios: Array<{ name: string; path: string; theme: 'pearl-daylight' | 'ivory-sand' }> = [
    { name: 'en, pearl-daylight', path: '/en', theme: 'pearl-daylight' },
    { name: 'fa, ivory-sand', path: '/', theme: 'ivory-sand' }
  ];

  for (const scenario of scenarios) {
    test(`open privacy center passes axe (${scenario.name})`, async ({ page }) => {
      await applyFixedTheme(page, { theme: scenario.theme });
      await page.goto(scenario.path);
      await waitForStablePage(page);

      await page.locator('.pref-panel summary').click();
      await page.locator('[data-privacy-open="true"]').click();
      await expect(page.locator('.privacy-dialog')).toBeVisible();
      await expectNoBlockingAxe(page, `open privacy center (${scenario.name})`);
    });
  }
});
