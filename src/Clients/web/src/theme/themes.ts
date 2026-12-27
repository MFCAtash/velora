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
  'velvet',
  'liquid-chrome',
  'prism-refract',
  'sakura-noir',
  'ocean-abyss',
  'volcanic-ash',
  'patina-copper',
  'lunar-silver',
  'neon-grid',
  'royal-garnet',
  'celestial-gold',
  'pearl-daylight',
  'ivory-sand',
  'orosi-night',
  'zarrin-qalam',
  'abnus-silver',
  'anar-yalda',
  'mah-kavir',
  'sahar-baran',
  'firouzeh-dawn'
] as const;

export type ThemeId = (typeof themeIds)[number];

export const defaultTheme: ThemeId = 'obsidian';

export const themeCookieName = 'velora_theme';

/** Optional light effects. Stored separately from the palette so a user can keep both. */
export const lightIntensityIds = ['soft', 'balanced', 'cinematic'] as const;
export type LightIntensity = (typeof lightIntensityIds)[number];
export const defaultLightIntensity: LightIntensity = 'balanced';
export const lightCookieName = 'velora_light';

/**
 * Surface finish: matte removes the glass blur and most of the sheen, glass is
 * the default luminous look, chrome adds a brighter reflection and stronger blur.
 * A local-only preference stored in a cookie (never Web Storage).
 */
export const finishIds = ['matte', 'glass', 'chrome'] as const;
export type Finish = (typeof finishIds)[number];
export const defaultFinish: Finish = 'glass';
export const finishCookieName = 'velora_finish';

/** Ambient halo speed for the brand mark; `off` stops the decorative loops. */
export const haloSpeedIds = ['off', 'slow', 'normal', 'fast'] as const;
export type HaloSpeed = (typeof haloSpeedIds)[number];
export const defaultHaloSpeed: HaloSpeed = 'normal';
export const haloCookieName = 'velora_halo';

/** Direction (degrees) of the reflective sheen and call-to-action gradients. */
export const defaultReflectAngle = 135;
export const reflectAngleStep = 15;
export const reflectAngleCookieName = 'velora_angle';

/** Manual high-contrast mode; mirrors `prefers-contrast: more` when enabled. */
export const contrastCookieName = 'velora_contrast';

/** Light palettes need darker accents, so the studio and tests can treat them specially. */
export const lightThemeIds = [
  'pearl-daylight',
  'ivory-sand',
  'zarrin-qalam',
  'mah-kavir',
  'firouzeh-dawn'
] as const;

export function isLightTheme(id: ThemeId): boolean {
  return (lightThemeIds as readonly string[]).includes(id);
}

export function isFinish(value: string | null | undefined): value is Finish {
  return value != null && (finishIds as readonly string[]).includes(value);
}

export function isHaloSpeed(value: string | null | undefined): value is HaloSpeed {
  return value != null && (haloSpeedIds as readonly string[]).includes(value);
}

export function clampReflectAngle(value: number): number {
  if (!Number.isFinite(value)) return defaultReflectAngle;
  const clamped = Math.min(345, Math.max(0, Math.round(value / reflectAngleStep) * reflectAngleStep));
  return clamped;
}

/** Optional automatic warm/cool palette. An explicit theme choice turns this off. */
export const autoThemeCookieName = 'velora_auto_theme';

/** `1` is the time-based rule; `system` follows the OS light/dark preference. */
export const autoThemeModeIds = ['off', 'time', 'system'] as const;
export type AutoThemeMode = (typeof autoThemeModeIds)[number];

/**
 * The two palettes used when following the operating system. Kept explicit so a
 * future light theme swap only changes this map and the docs.
 */
export const systemThemeMap: Record<'light' | 'dark', ThemeId> = {
  light: 'pearl-daylight',
  dark: 'obsidian'
};

export function systemThemeForScheme(scheme: 'light' | 'dark'): ThemeId {
  return systemThemeMap[scheme];
}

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
  velvet: { core: '#16060B', edge: '#321018', accent: '#FB7185' },
  'liquid-chrome': { core: '#0A0C10', edge: '#1A2029', accent: '#A9C4E6' },
  'prism-refract': { core: '#08070F', edge: '#181528', accent: '#D6B8FF' },
  'sakura-noir': { core: '#0F090C', edge: '#21161C', accent: '#F0A8C0' },
  'ocean-abyss': { core: '#04121A', edge: '#0B2836', accent: '#58E0D0' },
  'volcanic-ash': { core: '#0C0B0A', edge: '#211D19', accent: '#FF8A4C' },
  'patina-copper': { core: '#08110F', edge: '#172622', accent: '#C98B5E' },
  'lunar-silver': { core: '#0A0D12', edge: '#1B2230', accent: '#DCE6F5' },
  'neon-grid': { core: '#07060E', edge: '#181330', accent: '#B98CFF' },
  'royal-garnet': { core: '#14050A', edge: '#2C101B', accent: '#E8C07A' },
  'celestial-gold': { core: '#070A12', edge: '#162034', accent: '#E9C979' },
  'pearl-daylight': { core: '#F6F3EA', edge: '#EDE7DA', accent: '#8A6D1F' },
  'ivory-sand': { core: '#F8F4EC', edge: '#EFE6D6', accent: '#7A5A2E' },
  'orosi-night': { core: '#0D2528', edge: '#173438', accent: '#E8B45A' },
  'zarrin-qalam': { core: '#FFFDF7', edge: '#F3ECDD', accent: '#7A4E12' },
  'abnus-silver': { core: '#121317', edge: '#1F222A', accent: '#D9DEE8' },
  'anar-yalda': { core: '#220D13', edge: '#351923', accent: '#F0B45A' },
  'mah-kavir': { core: '#FCFBF7', edge: '#F2ECE0', accent: '#8A5A2B' },
  'sahar-baran': { core: '#0F1C27', edge: '#1B2E3D', accent: '#9CCBFF' },
  'firouzeh-dawn': { core: '#FFFFFF', edge: '#EDF5F2', accent: '#0F766E' }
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
  velvet: '#16060B',
  'liquid-chrome': '#0A0C10',
  'prism-refract': '#08070F',
  'sakura-noir': '#0F090C',
  'ocean-abyss': '#04121A',
  'volcanic-ash': '#0C0B0A',
  'patina-copper': '#08110F',
  'lunar-silver': '#0A0D12',
  'neon-grid': '#07060E',
  'royal-garnet': '#14050A',
  'celestial-gold': '#070A12',
  'pearl-daylight': '#F6F3EA',
  'ivory-sand': '#F8F4EC',
  'orosi-night': '#0D2528',
  'zarrin-qalam': '#FFFDF7',
  'abnus-silver': '#121317',
  'anar-yalda': '#220D13',
  'mah-kavir': '#FCFBF7',
  'sahar-baran': '#0F1C27',
  'firouzeh-dawn': '#FFFFFF'
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value != null && (themeIds as readonly string[]).includes(value);
}