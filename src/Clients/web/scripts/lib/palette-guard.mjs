/**
 * Server-side palette allowlist and request guard.
 *
 * Saved preferences (first-party cookies) and shared Theme Studio links (`?a=&b=&recipe=`)
 * are untrusted input at the HTTP edge. The browser validates them before applying any
 * palette, but the origin server must not depend on client JavaScript for validation:
 * - invalid saved-palette cookies are expired with `Set-Cookie` before the page is served;
 * - shared links with unknown or inconsistent palette values are redirected (302) to a
 *   canonical URL that contains only allowlisted palette ids and recipes;
 * - prerendered HTML `data-theme` is restricted to the same allowlist.
 *
 * Keep these lists in sync with `src/theme/themes.ts`, `src/theme/lightRecipes.ts`,
 * `src/experience/experienceConfig.ts`, `src/theme/seasonStore.ts` and
 * `public/theme-init.js`; `tools/quality/lib/palette-guard.test.mjs` enforces parity.
 */

export const defaultTheme = 'obsidian';

export const themeIds = Object.freeze([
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
  'firouzeh-dawn',
]);

export const lightRecipeIds = Object.freeze([
  'orosi-night',
  'zarrin-qalam',
  'abnus-silver',
  'anar-yalda',
  'mah-kavir',
  'sahar-baran',
  'firouzeh-dawn',
]);

/** Recipe id → palette id (each curated recipe id equals its palette id). */
export const lightRecipePalettes = Object.freeze(
  Object.fromEntries(lightRecipeIds.map((id) => [id, id])),
);

export const lightIntensityIds = Object.freeze(['soft', 'balanced', 'cinematic']);
export const finishIds = Object.freeze(['matte', 'glass', 'chrome']);
export const haloSpeedIds = Object.freeze(['off', 'slow', 'normal', 'fast']);
export const autoThemeCookieValues = Object.freeze(['1', 'system']);
export const experiencePresetIds = Object.freeze(['calm', 'balanced', 'showcase']);
export const densityIds = Object.freeze(['comfortable', 'compact', 'spacious']);
export const experienceTierIds = Object.freeze(['static', 'low', 'medium', 'high']);
export const seasonIds = Object.freeze(['off', 'spring', 'summer', 'autumn', 'winter']);
export const reflectAngleStep = 15;
export const reflectAngleMax = 345;

export const paletteCookieNames = Object.freeze([
  'velora_theme',
  'velora_auto_theme',
  'velora_light',
  'velora_finish',
  'velora_halo',
  'velora_angle',
  'velora_contrast',
  'velora_experience',
  'velora_focus_mode',
  'velora_season',
]);

export const sharePaletteKeys = Object.freeze(['a', 'b', 'recipe']);

const themeSet = new Set(themeIds);
const recipeSet = new Set(lightRecipeIds);
const intensitySet = new Set(lightIntensityIds);
const finishSet = new Set(finishIds);
const haloSet = new Set(haloSpeedIds);
const autoThemeSet = new Set(autoThemeCookieValues);
const presetSet = new Set(experiencePresetIds);
const densitySet = new Set(densityIds);
const tierSet = new Set(experienceTierIds);
const seasonSet = new Set(seasonIds);
const cookieNameSet = new Set(paletteCookieNames);
const shareKeySet = new Set(sharePaletteKeys);

export function isThemeId(value) {
  return typeof value === 'string' && themeSet.has(value);
}

export function isLightRecipeId(value) {
  return typeof value === 'string' && recipeSet.has(value);
}

function isBooleanString(value) {
  return value === '1' || value === '0';
}

function isValidExperience(raw) {
  // Bound the payload before JSON.parse so a forged oversized cookie is cheap to reject.
  if (raw.length > 512) return false;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return false;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return false;
  if (parsed.version !== 1) return false;
  if (!presetSet.has(parsed.preset) || !densitySet.has(parsed.density)) return false;
  if (parsed.calm !== undefined && typeof parsed.calm !== 'boolean') return false;
  if (parsed.tier !== undefined && parsed.tier !== null && !tierSet.has(parsed.tier)) return false;
  if (
    parsed.updatedAt !== undefined &&
    (typeof parsed.updatedAt !== 'number' || !Number.isFinite(parsed.updatedAt))
  ) {
    return false;
  }
  return true;
}

/** Validate one decoded saved-palette cookie value against its allowlist. */
export function isValidPaletteCookieValue(name, value) {
  switch (name) {
    case 'velora_theme':
      return themeSet.has(value);
    case 'velora_auto_theme':
      return autoThemeSet.has(value);
    case 'velora_light':
      return intensitySet.has(value);
    case 'velora_finish':
      return finishSet.has(value);
    case 'velora_halo':
      return haloSet.has(value);
    case 'velora_angle': {
      if (!/^\d{1,3}$/.test(value)) return false;
      const angle = Number.parseInt(value, 10);
      return angle >= 0 && angle <= reflectAngleMax && angle % reflectAngleStep === 0;
    }
    case 'velora_contrast':
    case 'velora_focus_mode':
      return value === '1';
    case 'velora_experience':
      return isValidExperience(value);
    case 'velora_season':
      return seasonSet.has(value);
    default:
      return true;
  }
}

/**
 * Inspect a `Cookie` request header and return the names of saved-palette cookies whose
 * value is not allowlisted (undecodable, duplicate-with-invalid or unknown). Other
 * application cookies (auth, cart, CSRF) are ignored.
 */
export function rejectedPaletteCookies(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return [];
  const rejected = new Set();
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf('=');
    const name = separator >= 0 ? trimmed.slice(0, separator).trim() : trimmed;
    if (!cookieNameSet.has(name) || rejected.has(name)) continue;
    const raw = separator >= 0 ? trimmed.slice(separator + 1).trim() : '';
    let decoded;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      rejected.add(name);
      continue;
    }
    if (!isValidPaletteCookieValue(name, decoded)) rejected.add(name);
  }
  return [...rejected];
}

/** Build an expiring Set-Cookie header for a rejected palette cookie. */
export function expiredCookieHeader(name, { secure = false } = {}) {
  return `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/**
 * Canonicalize `a`, `b` and `recipe` search params against the palette allowlist.
 * Other query parameters are preserved. Examples:
 * - `?a=evil&b=obsidian` → `?b=obsidian`
 * - `?recipe=evil&a=obsidian` → `?a=obsidian`
 * - `?recipe=sahar-baran&a=obsidian` → `?a=sahar-baran&recipe=sahar-baran`
 */
export function guardShareSearch(search) {
  const raw = typeof search === 'string' ? search.replace(/^\?/, '') : String(search ?? '');
  const input = new URLSearchParams(raw);
  const before = input.toString();
  const output = new URLSearchParams();

  for (const [key, value] of input.entries()) {
    if (!shareKeySet.has(key)) output.append(key, value);
  }

  const rawRecipe = input.get('recipe');
  const recipe = isLightRecipeId(rawRecipe) ? rawRecipe : null;
  let a = input.get('a');
  let b = input.get('b');

  if (recipe) {
    a = lightRecipePalettes[recipe];
  } else if (a !== null && !isThemeId(a)) {
    a = null;
  }
  if (b !== null && !isThemeId(b)) b = null;

  if (a !== null) output.set('a', a);
  if (b !== null) output.set('b', b);
  if (recipe) output.set('recipe', recipe);

  const query = output.toString();
  return { query, changed: query !== before };
}

/**
 * Guard one non-API request: canonicalize a shared palette link when needed and report
 * saved-palette cookies that must be expired. `location` is a root-relative URL.
 */
export function guardPaletteRequest({ pathname, search, cookieHeader }) {
  const share = guardShareSearch(search);
  const location = share.changed
    ? `${pathname}${share.query ? `?${share.query}` : ''}`
    : null;
  return {
    location,
    rejectedCookies: rejectedPaletteCookies(cookieHeader),
  };
}

/** Extract `<html data-theme>` from a template, falling back to the default palette. */
export function extractInitialTheme(html) {
  const match = /<html[^>]*\bdata-theme="([^"]*)"/i.exec(html ?? '');
  return isThemeId(match?.[1]) ? match[1] : defaultTheme;
}
