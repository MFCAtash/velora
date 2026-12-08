/**
 * Theme catalogue. The visual values live in `styles.css` under `[data-theme="…"]`;
 * this module is the single source of truth for ids, cookie name and meta colours.
 */
export const themeIds = ['obsidian', 'ivory', 'sapphire', 'rosso'] as const;

export type ThemeId = (typeof themeIds)[number];

export const defaultTheme: ThemeId = 'obsidian';

export const themeCookieName = 'velora_theme';

/** Swatches used by the switcher; the CSS remains authoritative for real tokens. */
export const themeSwatches: Record<ThemeId, { core: string; edge: string; accent: string }> = {
  obsidian: { core: '#0B0E14', edge: '#1A2130', accent: '#C8A24A' },
  ivory: { core: '#F7F5F0', edge: '#E7E1D4', accent: '#8A6A2F' },
  sapphire: { core: '#0A1020', edge: '#16294D', accent: '#6EA8FF' },
  rosso: { core: '#140A0A', edge: '#4A1717', accent: '#E8706A' }
};

/** Browser chrome colour per theme (`<meta name="theme-color">`). */
export const themeMetaColor: Record<ThemeId, string> = {
  obsidian: '#0B0E14',
  ivory: '#F7F5F0',
  sapphire: '#0A1020',
  rosso: '#140A0A'
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value != null && (themeIds as readonly string[]).includes(value);
}
