import { useSyncExternalStore } from 'react';
import {
  defaultTheme,
  isThemeId,
  themeCookieName,
  themeMetaColor,
  type ThemeId
} from './themes';

const listeners = new Set<() => void>();

function readStoredTheme(): ThemeId | null {
  if (typeof document === 'undefined') return null;

  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${themeCookieName}=([^;]+)`)
  );
  if (!match) return null;

  const value = decodeURIComponent(match[1] ?? '');
  return isThemeId(value) ? value : null;
}

function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;

  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeMetaColor[theme]);
}

function persistTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return;

  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${themeCookieName}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

let currentTheme: ThemeId = defaultTheme;

// On the client, adopt the cookie before React reads the snapshot; the inline
// bootstrap in `index.html` has already painted this palette.
if (typeof document !== 'undefined') {
  currentTheme = readStoredTheme() ?? defaultTheme;
  applyTheme(currentTheme);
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

export function setTheme(next: ThemeId): void {
  if (next === currentTheme) return;

  currentTheme = next;
  persistTheme(next);
  applyTheme(next);
  for (const listener of listeners) listener();
}

export function applyStoredTheme(): void {
  applyTheme(currentTheme);
}

/** Theme state lives in an external store, so no setState-in-effect is needed. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => defaultTheme);
  return { theme, setTheme };
}
