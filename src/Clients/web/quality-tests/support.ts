import { expect, type Page } from '@playwright/test';
import type { ThemeId } from '../src/theme/themes';

export const BASE_URL = 'http://127.0.0.1:5175';

export interface FixedThemeOptions {
  theme?: ThemeId;
}

/**
 * Deterministic palette for screenshots and axe: explicit cookies for palette,
 * light intensity, finish, halo speed and reflection angle, with auto-theme off
 * so the OS preference cannot change the result between runs.
 */
export async function applyFixedTheme(page: Page, options: FixedThemeOptions = {}): Promise<void> {
  await page.context().addCookies([
    { name: 'velora_theme', value: options.theme ?? 'obsidian', url: BASE_URL },
    { name: 'velora_auto_theme', value: '0', url: BASE_URL },
    { name: 'velora_light', value: 'balanced', url: BASE_URL },
    { name: 'velora_finish', value: 'glass', url: BASE_URL },
    { name: 'velora_halo', value: 'normal', url: BASE_URL },
    { name: 'velora_angle', value: '135', url: BASE_URL }
  ]);
}

/** Wait for hydration (when the layout marks it), fonts, and decoded images. */
export async function waitForStablePage(page: Page): Promise<void> {
  await page.waitForLoadState('load');
  await page
    .waitForSelector('html[data-hydrated="true"]', { timeout: 20_000 })
    .catch(() => undefined);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.evaluate(async () => {
    const timeout = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    await Promise.race([document.fonts.ready.then(() => undefined), timeout(3000)]);
    // Lazy images below the fold are not expected to load; waiting on them
    // would hang the screenshot. Eager images in the viewport should decode.
    const pending = Array.from(document.images).filter((image) => !image.complete && image.loading !== 'lazy');
    await Promise.race([
      Promise.all(
        pending.map(
          (image) =>
            new Promise<void>((resolve) => {
              image.addEventListener('load', () => resolve(), { once: true });
              image.addEventListener('error', () => resolve(), { once: true });
            })
        )
      ),
      timeout(5000)
    ]);
  });
  await expect(page.locator('body')).toBeVisible();
}
