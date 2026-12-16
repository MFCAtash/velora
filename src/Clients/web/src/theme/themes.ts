/**
 * Theme catalogue. The visual values live in `styles.css` under `[data-theme="…"]`;
 * this module is the single source of truth for ids, cookie name and meta colours.
 */
export const themeIds = [
  'obsidian',
  'ivory',
  'sapphire',
  'rosso',
  'emerald',
  'bronze',
  'arctic',
  'amethyst',
  'monaco',
  'sage',
  'carbon',
  'bordeaux',
  'teal',
  'aurora',
  'nebula',
  'chrome',
  'rosegold',
  'voltage',
  'ember'
] as const;

export type ThemeId = (typeof themeIds)[number];

export const defaultTheme: ThemeId = 'obsidian';

export const themeCookieName = 'velora_theme';

/** Swatches used by the switcher; the CSS remains authoritative for real tokens. */
export const themeSwatches: Record<ThemeId, { core: string; edge: string; accent: string }> = {
  obsidian: { core: '#0B0E14', edge: '#1A2130', accent: '#C8A24A' },
  ivory: { core: '#F7F5F0', edge: '#E7E1D4', accent: '#8A6A2F' },
  sapphire: { core: '#0A1020', edge: '#16294D', accent: '#6EA8FF' },
  rosso: { core: '#140A0A', edge: '#4A1717', accent: '#E8706A' },
  emerald: { core: '#0A241A', edge: '#04100B', accent: '#35C98E' },
  bronze: { core: '#2A2016', edge: '#100D09', accent: '#E0A564' },
  arctic: { core: '#EEF2F6', edge: '#DCE6EE', accent: '#2F6D9E' },
  amethyst: { core: '#1C1229', edge: '#0B0712', accent: '#C9A0FF' },
  monaco: { core: '#0C1A2E', edge: '#050C18', accent: '#F0C97A' },
  sage: { core: '#EEF0E4', edge: '#DDE2CF', accent: '#8A7A3F' },
  carbon: { core: '#1A1D1F', edge: '#08090A', accent: '#C6FF4A' },
  bordeaux: { core: '#2A101B', edge: '#12060B', accent: '#E3B04B' },
  teal: { core: '#0C2622', edge: '#04100F', accent: '#3FD1C0' },
  aurora: { core: '#050A0F', edge: '#0F2026', accent: '#5FE0C8' },
  nebula: { core: '#0B0712', edge: '#1C1229', accent: '#B98CFF' },
  chrome: { core: '#EEF1F5', edge: '#DCE6EE', accent: '#3F6FAE' },
  rosegold: { core: '#FAF2EC', edge: '#F2E2D8', accent: '#C98A6A' },
  voltage: { core: '#04121A', edge: '#0A2B38', accent: '#43E0FF' },
  ember: { core: '#120605', edge: '#27110C', accent: '#FF6B52' }
};

/** Browser chrome colour per theme (`<meta name="theme-color">`). */
export const themeMetaColor: Record<ThemeId, string> = {
  obsidian: '#0B0E14',
  ivory: '#F7F5F0',
  sapphire: '#0A1020',
  rosso: '#140A0A',
  emerald: '#04100B',
  bronze: '#100D09',
  arctic: '#EEF2F6',
  amethyst: '#0B0712',
  monaco: '#050C18',
  sage: '#F2F1E9',
  carbon: '#08090A',
  bordeaux: '#12060B',
  teal: '#04100F',
  aurora: '#050A0F',
  nebula: '#0B0712',
  chrome: '#EEF1F5',
  rosegold: '#FAF2EC',
  voltage: '#04121A',
  ember: '#120605'
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value != null && (themeIds as readonly string[]).includes(value);
}