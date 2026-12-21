import { useSyncExternalStore } from 'react';
import {
  autoThemeCookieName,
  autoThemeForHour,
  defaultLightIntensity,
  defaultTheme,
  isLightIntensity,
  isThemeId,
  lightCookieName,
  themeCookieName,
  themeMetaColor,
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

function readAutoTheme(): boolean {
  return readCookie(autoThemeCookieName) === '1';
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

function persistTheme(theme: ThemeId): void {
  writeCookie(themeCookieName, theme, 31_536_000);
}

let autoTheme = false;
let currentTheme: ThemeId = defaultTheme;
let currentIntensity: LightIntensity = defaultLightIntensity;

// On the client, adopt the cookies before React reads the snapshot; the external
// bootstrap in `public/theme-init.js` has already painted this palette.
if (typeof document !== 'undefined') {
  autoTheme = readAutoTheme();
  currentTheme = autoTheme
    ? autoThemeForHour(new Date().getHours())
    : readStoredTheme() ?? defaultTheme;
  currentIntensity = readStoredIntensity() ?? defaultLightIntensity;
  applyTheme(currentTheme);
  applyIntensity(currentIntensity);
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

export function setTheme(next: ThemeId): void {
  const changed = next !== currentTheme || autoTheme;
  autoTheme = false;
  deleteCookie(autoThemeCookieName);
  persistTheme(next);
  currentTheme = next;
  applyTheme(next);
  if (changed) notify();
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

/** Recompute the time-based palette without writing a preference cookie. */
export function refreshAutoTheme(): void {
  if (!autoTheme) return;
  const next = autoThemeForHour(new Date().getHours());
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

  return {
    theme,
    lightIntensity,
    autoTheme: autoThemeEnabled,
    setTheme,
    setLightIntensity,
    setAutoTheme,
    previewTheme,
    clearThemePreview
  };
}
