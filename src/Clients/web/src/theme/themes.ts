/**
 * Theme catalogue. The visual values live in `styles.css` under `[data-theme="…"]`;
 * this module is the single source of truth for ids, cookie name and meta colours.
 */
export const themeIds = [
  'obsidian',
  'sapphire',
  'rosso',
  'emerald',
  'bronze',
  'amethyst',
  'monaco',
  'carbon',
  'bordeaux',
  'teal',
  'aurora',
  'nebula',
  'voltage',
  'ember',
  'solar',
  'magenta',
  'indigo',
  'copper',
  'holo',
  'solaris',
  'abyss',
  'titanium',
  'velvet'
] as const;

export type ThemeId = (typeof themeIds)[number];

export const defaultTheme: ThemeId = 'obsidian';

export const themeCookieName = 'velora_theme';

/** Optional light effects. Stored separately from the palette so a user can keep both. */
export const lightIntensityIds = ['soft', 'balanced', 'cinematic'] as const;
export type LightIntensity = (typeof lightIntensityIds)[number];
export const defaultLightIntensity: LightIntensity = 'balanced';
export const lightCookieName = 'velora_light';

/** Optional automatic warm/cool palette. An explicit theme choice turns this off. */
export const autoThemeCookieName = 'velora_auto_theme';

export function isLightIntensity(value: string | null | undefined): value is LightIntensity {
  return value != null && (lightIntensityIds as readonly string[]).includes(value);
}

/**
 * Time-based palette: daylight gets the warm Solar Amber, night gets Midnight
 * Sapphire. This is intentionally a small, deterministic rule and never leaves
 * the browser. An explicit choice always wins over the automatic mode.
 */
export function autoThemeForHour(hour: number): ThemeId {
  return hour >= 7 && hour < 19 ? 'solar' : 'sapphire';
}

/** Swatches used by the switcher; the CSS remains authoritative for real tokens. */
export const themeSwatches: Record<ThemeId, { core: string; edge: string; accent: string }> = {
  obsidian: { core: '#0B0E14', edge: '#1A2130', accent: '#C8A24A' },
  sapphire: { core: '#0A1020', edge: '#16294D', accent: '#6EA8FF' },
  rosso: { core: '#140A0A', edge: '#4A1717', accent: '#E8706A' },
  emerald: { core: '#0A241A', edge: '#04100B', accent: '#35C98E' },
  bronze: { core: '#2A2016', edge: '#100D09', accent: '#E0A564' },
  amethyst: { core: '#1C1229', edge: '#0B0712', accent: '#C9A0FF' },
  monaco: { core: '#0C1A2E', edge: '#050C18', accent: '#F0C97A' },
  carbon: { core: '#1A1D1F', edge: '#08090A', accent: '#C6FF4A' },
  bordeaux: { core: '#2A101B', edge: '#12060B', accent: '#E3B04B' },
  teal: { core: '#0C2622', edge: '#04100F', accent: '#3FD1C0' },
  aurora: { core: '#050A0F', edge: '#0F2026', accent: '#5FE0C8' },
  nebula: { core: '#0B0712', edge: '#1C1229', accent: '#B98CFF' },
  voltage: { core: '#04121A', edge: '#0A2B38', accent: '#43E0FF' },
  ember: { core: '#120605', edge: '#27110C', accent: '#FF6B52' },
  solar: { core: '#120C04', edge: '#241809', accent: '#FFB43C' },
  magenta: { core: '#100612', edge: '#230E29', accent: '#FF4FC3' },
  indigo: { core: '#07081A', edge: '#12163A', accent: '#6F7DFF' },
  copper: { core: '#100B08', edge: '#251811', accent: '#E0804A' },
  holo: { core: '#06080F', edge: '#111A2C', accent: '#7FE7FF' },
  solaris: { core: '#140D06', edge: '#2A1A0A', accent: '#FFB347' },
  abyss: { core: '#03131A', edge: '#0A2A33', accent: '#22D3EE' },
  titanium: { core: '#0C0E12', edge: '#20252D', accent: '#D7DEE8' },
  velvet: { core: '#16060B', edge: '#321018', accent: '#FB7185' }
};

/** Browser chrome colour per theme (`<meta name="theme-color">`). */
export const themeMetaColor: Record<ThemeId, string> = {
  obsidian: '#0B0E14',
  sapphire: '#0A1020',
  rosso: '#140A0A',
  emerald: '#04100B',
  bronze: '#100D09',
  amethyst: '#0B0712',
  monaco: '#050C18',
  carbon: '#08090A',
  bordeaux: '#12060B',
  teal: '#04100F',
  aurora: '#050A0F',
  nebula: '#0B0712',
  voltage: '#04121A',
  ember: '#120605',
  solar: '#120C04',
  magenta: '#100612',
  indigo: '#07081A',
  copper: '#100B08',
  holo: '#06080F',
  solaris: '#140D06',
  abyss: '#03131A',
  titanium: '#0C0E12',
  velvet: '#16060B'
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value != null && (themeIds as readonly string[]).includes(value);
}