import { useSyncExternalStore } from 'react';
import {
  findMatchingLightRecipe,
  lightRecipes,
  type LightRecipeId
} from './lightRecipes';
import {
  autoThemeCookieName,
  autoThemeForHour,
  clampReflectAngle,
  contrastCookieName,
  defaultFinish,
  defaultHaloSpeed,
  defaultLightIntensity,
  defaultReflectAngle,
  defaultTheme,
  finishCookieName,
  haloCookieName,
  isFinish,
  isHaloSpeed,
  isLightIntensity,
  isThemeId,
  lightCookieName,
  reflectAngleCookieName,
  systemThemeForScheme,
  themeCookieName,
  themeMetaColor,
  type AutoThemeMode,
  type Finish,
  type HaloSpeed,
  type LightIntensity,
  type ThemeId
} from './themes';

const listeners = new Set<() => void>();

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]+)`)
  );
  return match ? decodeURIComponent(match[1] ?? '') : null;
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function readStoredTheme(): ThemeId | null {
  const value = readCookie(themeCookieName);
  return isThemeId(value) ? value : null;
}

function readStoredIntensity(): LightIntensity | null {
  const value = readCookie(lightCookieName);
  return isLightIntensity(value) ? value : null;
}

function readStoredFinish(): Finish {
  const value = readCookie(finishCookieName);
  return isFinish(value) ? value : defaultFinish;
}

function readStoredHalo(): HaloSpeed {
  const value = readCookie(haloCookieName);
  return isHaloSpeed(value) ? value : defaultHaloSpeed;
}

function readStoredAngle(): number {
  const value = readCookie(reflectAngleCookieName);
  return value == null ? defaultReflectAngle : clampReflectAngle(Number.parseInt(value, 10));
}

function readStoredContrast(): boolean {
  return readCookie(contrastCookieName) === '1';
}

function readAutoThemeMode(): AutoThemeMode {
  const value = readCookie(autoThemeCookieName);
  if (value === '1') return 'time';
  if (value === 'system') return 'system';
  return 'off';
}

function osColorScheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;

  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeMetaColor[theme]);
}

function applyIntensity(intensity: LightIntensity): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.light = intensity;
}

function applyFinish(finish: Finish): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.finish = finish;
}

function applyHaloSpeed(speed: HaloSpeed): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.halo = speed;
}

function applyReflectAngle(angle: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--reflect-angle', `${angle}deg`);
}

function applyHighContrast(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  if (enabled) document.documentElement.dataset.contrast = 'more';
  else delete document.documentElement.dataset.contrast;
}

function persistTheme(theme: ThemeId): void {
  writeCookie(themeCookieName, theme, 31_536_000);
}

let autoTheme = false;
let systemTheme = false;
let currentTheme: ThemeId = defaultTheme;
let currentIntensity: LightIntensity = defaultLightIntensity;
let currentFinish: Finish = defaultFinish;
let currentHalo: HaloSpeed = defaultHaloSpeed;
let currentAngle = defaultReflectAngle;
let highContrast = false;

// On the client, adopt the cookies before React reads the snapshot; the external
// bootstrap in `public/theme-init.js` has already painted this palette.
if (typeof document !== 'undefined') {
  const mode = readAutoThemeMode();
  autoTheme = mode === 'time';
  systemTheme = mode === 'system';
  currentTheme = autoTheme
    ? autoThemeForHour(new Date().getHours())
    : systemTheme
      ? systemThemeForScheme(osColorScheme())
      : readStoredTheme() ?? defaultTheme;
  currentIntensity = readStoredIntensity() ?? defaultLightIntensity;
  currentFinish = readStoredFinish();
  currentHalo = readStoredHalo();
  currentAngle = readStoredAngle();
  highContrast = readStoredContrast();
  applyTheme(currentTheme);
  applyIntensity(currentIntensity);
  applyFinish(currentFinish);
  applyHaloSpeed(currentHalo);
  applyReflectAngle(currentAngle);
  applyHighContrast(highContrast);
}

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTheme(): ThemeId {
  return currentTheme;
}

export function getLightIntensity(): LightIntensity {
  return currentIntensity;
}

export function getAutoTheme(): boolean {
  return autoTheme;
}

export function getSystemTheme(): boolean {
  return systemTheme;
}

export function getAutoThemeMode(): AutoThemeMode {
  if (systemTheme) return 'system';
  return autoTheme ? 'time' : 'off';
}

export function getFinish(): Finish {
  return currentFinish;
}

export function getHaloSpeed(): HaloSpeed {
  return currentHalo;
}

export function getReflectAngle(): number {
  return currentAngle;
}

export function getHighContrast(): boolean {
  return highContrast;
}

export interface ThemeOrigin {
  x: number;
  y: number;
}

/** Centre of the triggering control, used as the sunrise transition origin. */
export function themeOriginFromElement(element: Element | null): ThemeOrigin | undefined {
  if (!element) return undefined;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return undefined;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function canUseThemeSunrise(): boolean {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false;
  if (document.documentElement.dataset.experience === 'calm') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  }
  return true;
}

function withThemeSunrise(origin: ThemeOrigin | null | undefined, apply: () => void): void {
  if (!origin || !canUseThemeSunrise()) {
    apply();
    return;
  }

  const root = document.documentElement;
  root.style.setProperty('--theme-origin-x', `${Math.round(origin.x)}px`);
  root.style.setProperty('--theme-origin-y', `${Math.round(origin.y)}px`);
  root.dataset.themeTransition = 'sunrise';
  const cleanup = () => {
    delete root.dataset.themeTransition;
    root.style.removeProperty('--theme-origin-x');
    root.style.removeProperty('--theme-origin-y');
  };
  try {
    const transition = document.startViewTransition(() => {
      apply();
    });
    transition.finished.then(cleanup, cleanup);
  } catch {
    cleanup();
    apply();
  }
}

export function setTheme(next: ThemeId, origin?: ThemeOrigin | null): void {
  withThemeSunrise(origin, () => {
    const changed = next !== currentTheme || autoTheme || systemTheme;
    autoTheme = false;
    systemTheme = false;
    deleteCookie(autoThemeCookieName);
    persistTheme(next);
    currentTheme = next;
    applyTheme(next);
    if (changed) notify();
  });
}

/**
 * Apply a curated Light Recipe atomically. All five existing preference
 * cookies (palette, intensity, finish, halo, angle) are written together and
 * any automatic theme mode is cleared, just like an explicit palette choice.
 */
export function applyLightRecipe(id: LightRecipeId, origin?: ThemeOrigin | null): void {
  const recipe = lightRecipes[id];
  if (!recipe) return;
  const angle = clampReflectAngle(recipe.angle);

  withThemeSunrise(origin, () => {
    const changed =
      recipe.palette !== currentTheme ||
      recipe.finish !== currentFinish ||
      recipe.intensity !== currentIntensity ||
      angle !== currentAngle ||
      recipe.halo !== currentHalo ||
      autoTheme ||
      systemTheme;

    autoTheme = false;
    systemTheme = false;
    deleteCookie(autoThemeCookieName);
    persistTheme(recipe.palette);
    writeCookie(lightCookieName, recipe.intensity, 31_536_000);
    writeCookie(finishCookieName, recipe.finish, 31_536_000);
    writeCookie(haloCookieName, recipe.halo, 31_536_000);
    writeCookie(reflectAngleCookieName, String(angle), 31_536_000);

    currentTheme = recipe.palette;
    currentIntensity = recipe.intensity;
    currentFinish = recipe.finish;
    currentHalo = recipe.halo;
    currentAngle = angle;

    applyTheme(currentTheme);
    applyIntensity(currentIntensity);
    applyFinish(currentFinish);
    applyHaloSpeed(currentHalo);
    applyReflectAngle(currentAngle);
    if (changed) notify();
  });
}

export function getActiveLightRecipe(): LightRecipeId | null {
  return (
    findMatchingLightRecipe({
      theme: currentTheme,
      finish: currentFinish,
      lightIntensity: currentIntensity,
      reflectAngle: currentAngle,
      halo: currentHalo
    })?.id ?? null
  );
}

export function setLightIntensity(next: LightIntensity): void {
  if (next === currentIntensity) return;
  currentIntensity = next;
  writeCookie(lightCookieName, next, 31_536_000);
  applyIntensity(next);
  notify();
}

export function setAutoTheme(enabled: boolean): void {
  if (enabled === autoTheme) return;
  autoTheme = enabled;
  systemTheme = false;

  if (enabled) {
    writeCookie(autoThemeCookieName, '1', 31_536_000);
    const next = autoThemeForHour(new Date().getHours());
    if (next !== currentTheme) {
      currentTheme = next;
      applyTheme(next);
    }
  } else {
    deleteCookie(autoThemeCookieName);
    // Keep the palette the visitor is looking at when manual control takes over.
    persistTheme(currentTheme);
  }
  notify();
}

export function setSystemTheme(enabled: boolean): void {
  if (enabled === systemTheme) return;
  systemTheme = enabled;
  autoTheme = false;

  if (enabled) {
    writeCookie(autoThemeCookieName, 'system', 31_536_000);
    const next = systemThemeForScheme(osColorScheme());
    if (next !== currentTheme) {
      currentTheme = next;
      applyTheme(next);
    }
  } else {
    deleteCookie(autoThemeCookieName);
    persistTheme(currentTheme);
  }
  notify();
}

export function setFinish(next: Finish): void {
  if (next === currentFinish) return;
  currentFinish = next;
  writeCookie(finishCookieName, next, 31_536_000);
  applyFinish(next);
  notify();
}

export function setHaloSpeed(next: HaloSpeed): void {
  if (next === currentHalo) return;
  currentHalo = next;
  writeCookie(haloCookieName, next, 31_536_000);
  applyHaloSpeed(next);
  notify();
}

export function setReflectAngle(next: number): void {
  const angle = clampReflectAngle(next);
  if (angle === currentAngle) return;
  currentAngle = angle;
  writeCookie(reflectAngleCookieName, String(angle), 31_536_000);
  applyReflectAngle(angle);
  notify();
}

export function setHighContrast(enabled: boolean): void {
  if (enabled === highContrast) return;
  highContrast = enabled;
  if (enabled) writeCookie(contrastCookieName, '1', 31_536_000);
  else deleteCookie(contrastCookieName);
  applyHighContrast(enabled);
  notify();
}

/** Recompute the time-based palette without writing a preference cookie. */
export function refreshAutoTheme(): void {
  if (!autoTheme) return;
  const next = autoThemeForHour(new Date().getHours());
  if (next === currentTheme) return;
  currentTheme = next;
  applyTheme(next);
  notify();
}

/** Recompute the OS-based palette without writing a preference cookie. */
export function refreshSystemTheme(): void {
  if (!systemTheme) return;
  const next = systemThemeForScheme(osColorScheme());
  if (next === currentTheme) return;
  currentTheme = next;
  applyTheme(next);
  notify();
}

/**
 * Temporary visual preview for the theme switcher. It changes only the live
 * DOM attribute and never the cookie or the store, so Escape/leave restores the
 * user's actual choice.
 */
export function previewTheme(next: ThemeId): void {
  applyTheme(next);
}

export function clearThemePreview(): void {
  applyTheme(currentTheme);
}

export function applyStoredTheme(): void {
  applyTheme(currentTheme);
  applyIntensity(currentIntensity);
  applyFinish(currentFinish);
  applyHaloSpeed(currentHalo);
  applyReflectAngle(currentAngle);
  applyHighContrast(highContrast);
}

/** Remove every theme/display cookie and return to the default palette settings. */
export function resetThemePreferences(): void {
  for (const name of [
    themeCookieName,
    autoThemeCookieName,
    lightCookieName,
    finishCookieName,
    haloCookieName,
    reflectAngleCookieName,
    contrastCookieName
  ]) {
    deleteCookie(name);
  }
  autoTheme = false;
  systemTheme = false;
  currentTheme = defaultTheme;
  currentIntensity = defaultLightIntensity;
  currentFinish = defaultFinish;
  currentHalo = defaultHaloSpeed;
  currentAngle = defaultReflectAngle;
  highContrast = false;
  applyTheme(currentTheme);
  applyIntensity(currentIntensity);
  applyFinish(currentFinish);
  applyHaloSpeed(currentHalo);
  applyReflectAngle(currentAngle);
  applyHighContrast(highContrast);
  notify();
}

/** Theme state lives in an external store, so no setState-in-effect is needed. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => defaultTheme);
  const lightIntensity = useSyncExternalStore(
    subscribe,
    getLightIntensity,
    () => defaultLightIntensity
  );
  const autoThemeEnabled = useSyncExternalStore(subscribe, getAutoTheme, () => false);
  const systemThemeEnabled = useSyncExternalStore(subscribe, getSystemTheme, () => false);
  const finish = useSyncExternalStore(subscribe, getFinish, () => defaultFinish);
  const halo = useSyncExternalStore(subscribe, getHaloSpeed, () => defaultHaloSpeed);
  const reflectAngle = useSyncExternalStore(subscribe, getReflectAngle, () => defaultReflectAngle);
  const highContrastEnabled = useSyncExternalStore(subscribe, getHighContrast, () => false);
  const activeLightRecipe =
    findMatchingLightRecipe({
      theme,
      finish,
      lightIntensity,
      reflectAngle,
      halo
    })?.id ?? null;

  return {
    theme,
    lightIntensity,
    autoTheme: autoThemeEnabled,
    systemTheme: systemThemeEnabled,
    finish,
    halo,
    reflectAngle,
    highContrast: highContrastEnabled,
    activeLightRecipe,
    setTheme,
    applyLightRecipe,
    setLightIntensity,
    setAutoTheme,
    setSystemTheme,
    setFinish,
    setHaloSpeed,
    setReflectAngle,
    setHighContrast,
    previewTheme,
    clearThemePreview
  };
}