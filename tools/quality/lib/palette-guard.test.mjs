import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  defaultTheme,
  expiredCookieHeader,
  extractInitialTheme,
  guardPaletteRequest,
  guardShareSearch,
  isLightRecipeId,
  isValidPaletteCookieValue,
  isThemeId,
  lightIntensityIds,
  lightRecipeIds,
  paletteCookieNames,
  rejectedPaletteCookies,
  themeIds,
} from '../../../src/Clients/web/scripts/lib/palette-guard.mjs';

/**
 * Server palette guard: allowlists must stay in sync with the client catalogue, shared
 * Theme Studio links must be canonicalized, and forged saved-palette cookies must be
 * rejected/expired at the origin server before HTML is served.
 */

const read = (path) => readFileSync(path, 'utf8');

function parseIds(source, name, keyword = 'const') {
  const pattern = new RegExp(`export ${keyword} ${name} = \\[([\\s\\S]*?)\\] as const;`);
  const match = source.match(pattern);
  assert.ok(match, `${name} array not found`);
  return [...match[1].matchAll(/'([a-z0-9-]+)'/g)].map((item) => item[1]);
}

test('server palette guard allowlists match the web catalogue', () => {
  const themesSource = read('src/Clients/web/src/theme/themes.ts');
  const recipesSource = read('src/Clients/web/src/theme/lightRecipes.ts');
  const experienceSource = read('src/Clients/web/src/experience/experienceConfig.ts');
  const seasonSource = read('src/Clients/web/src/theme/seasonStore.ts');
  const initSource = read('src/Clients/web/public/theme-init.js');

  assert.deepEqual([...themeIds], parseIds(themesSource, 'themeIds'));
  assert.deepEqual([...lightRecipeIds], parseIds(recipesSource, 'lightRecipeIds'));
  assert.deepEqual([...lightIntensityIds], parseIds(themesSource, 'lightIntensityIds'));

  const initBlock = initSource.match(/var themes = \[([\s\S]*?)\];/);
  assert.ok(initBlock, 'themes array not found in theme-init.js');
  const initThemes = [...initBlock[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
  assert.deepEqual(initThemes, [...themeIds]);

  const experienceBlock = experienceSource.match(/export const experiencePresetIds = \[([\s\S]*?)\] as const;/);
  assert.ok(experienceBlock, 'experiencePresetIds not found');
  const presets = [...experienceBlock[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
  for (const preset of ['calm', 'balanced', 'showcase']) {
    assert.ok(presets.includes(preset), `experience preset ${preset} missing`);
  }
  const densityBlock = experienceSource.match(/export const densityIds = \[([\s\S]*?)\] as const;/);
  assert.ok(densityBlock, 'densityIds not found');
  const densities = [...densityBlock[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
  assert.deepEqual(densities, ['comfortable', 'compact', 'spacious']);

  assert.deepEqual(parseIds(seasonSource, 'seasonIds'), [
    'off',
    'spring',
    'summer',
    'autumn',
    'winter',
  ]);

  // Every cookie validated by the server guard is declared by the client stores.
  for (const name of paletteCookieNames) {
    assert.ok(
      themesSource.includes(`'${name}'`) ||
        experienceSource.includes(`'${name}'`) ||
        seasonSource.includes(`'${name}'`),
      `palette cookie ${name} is not declared in the web store`,
    );
  }

  assert.equal(defaultTheme, 'obsidian');
  assert.ok(isThemeId('sahar-baran'));
  assert.ok(!isThemeId('not-a-theme'));
  assert.ok(isLightRecipeId('sahar-baran'));
  assert.ok(!isLightRecipeId('not-a-recipe'));
});

test('shared palette links are canonicalized against the allowlist', () => {
  const unchanged = guardShareSearch('?a=obsidian&b=pearl-daylight');
  assert.equal(unchanged.changed, false);
  assert.equal(unchanged.query, 'a=obsidian&b=pearl-daylight');

  const unknownA = guardShareSearch('?a=evil&b=obsidian');
  assert.equal(unknownA.changed, true);
  assert.equal(unknownA.query, 'b=obsidian');

  const unknownB = guardShareSearch('?a=obsidian&b=evil');
  assert.equal(unknownB.changed, true);
  assert.equal(unknownB.query, 'a=obsidian');

  const unknownRecipe = guardShareSearch('?recipe=evil&a=obsidian');
  assert.equal(unknownRecipe.changed, true);
  assert.equal(unknownRecipe.query, 'a=obsidian');

  // A valid recipe is authoritative for palette A; missing or mismatched A is corrected.
  const recipeMismatch = guardShareSearch('?recipe=sahar-baran&a=obsidian&b=pearl-daylight');
  assert.equal(recipeMismatch.changed, true);
  assert.equal(recipeMismatch.query, 'a=sahar-baran&b=pearl-daylight&recipe=sahar-baran');

  const recipeOnly = guardShareSearch('?recipe=sahar-baran');
  assert.equal(recipeOnly.changed, true);
  assert.equal(recipeOnly.query, 'a=sahar-baran&recipe=sahar-baran');

  // Non-palette query parameters are preserved.
  const withUtm = guardShareSearch('utm_source=x&a=evil&lang=fa');
  assert.equal(withUtm.changed, true);
  assert.equal(withUtm.query, 'utm_source=x&lang=fa');

  // Palette keys are moved after other parameters once, then stable (no redirect loop).
  const canonical = guardShareSearch(`?${recipeMismatch.query}`);
  assert.equal(canonical.changed, false);

  // Duplicate palette keys are collapsed to one allowlisted value.
  const duplicate = guardShareSearch('?a=obsidian&a=sapphire');
  assert.equal(duplicate.changed, true);
  assert.equal(duplicate.query, 'a=obsidian');
  assert.equal(guardShareSearch(`?${duplicate.query}`).changed, false);
});

test('saved palette cookies are validated strictly', () => {
  const validCookies = [
    'velora_theme=pearl-daylight',
    'velora_auto_theme=system',
    'velora_light=cinematic',
    'velora_finish=chrome',
    'velora_halo=slow',
    'velora_angle=135',
    'velora_contrast=1',
    `velora_experience=${encodeURIComponent(JSON.stringify({ version: 1, preset: 'calm', density: 'compact', calm: true, updatedAt: 1700000000000 }))}`,
    'velora_focus_mode=1',
    'velora_season=winter',
    'velora.auth=irrelevant',
    'velora_cart=irrelevant',
  ].join('; ');
  assert.deepEqual(rejectedPaletteCookies(validCookies), []);

  const invalid = [
    'velora_theme=evil',
    'velora_auto_theme=off',
    'velora_light=ultra',
    'velora_finish=gold',
    'velora_halo=warp',
    'velora_angle=137',
    'velora_contrast=0',
    'velora_focus_mode=true',
    'velora_season=monsoon',
    `velora_experience=${encodeURIComponent(JSON.stringify({ version: 1, preset: 'ultra', density: 'compact' }))}`,
  ];
  assert.deepEqual(
    rejectedPaletteCookies(invalid.join('; ')).sort(),
    [
      'velora_angle',
      'velora_auto_theme',
      'velora_contrast',
      'velora_experience',
      'velora_finish',
      'velora_focus_mode',
      'velora_halo',
      'velora_light',
      'velora_season',
      'velora_theme',
    ],
  );

  assert.equal(rejectedPaletteCookies('velora_theme=%E0%A4%A').includes('velora_theme'), true);
  assert.deepEqual(rejectedPaletteCookies('velora_theme=obsidian; velora_theme=evil'), ['velora_theme']);
  assert.deepEqual(rejectedPaletteCookies(undefined), []);

  assert.equal(isValidPaletteCookieValue('velora_angle', '0'), true);
  assert.equal(isValidPaletteCookieValue('velora_angle', '345'), true);
  assert.equal(isValidPaletteCookieValue('velora_angle', '360'), false);
  assert.equal(isValidPaletteCookieValue('velora_angle', '001'), false);
  assert.equal(
    isValidPaletteCookieValue(
      'velora_experience',
      JSON.stringify({ version: 1, preset: 'showcase', density: 'comfortable', tier: 'low' }),
    ),
    true,
  );
  assert.equal(
    isValidPaletteCookieValue(
      'velora_experience',
      JSON.stringify({ version: 1, preset: 'calm', density: 'spacious' }),
    ),
    true,
  );
  assert.equal(
    isValidPaletteCookieValue('velora_experience', 'x'.repeat(513)),
    false,
  );
});

test('request guard redirects shared links and reports forged cookies', () => {
  const redirect = guardPaletteRequest({
    pathname: '/styleguide',
    search: '?a=evil&b=obsidian&recipe=evil',
    cookieHeader: 'velora_theme=evil; velora_light=soft; session=ok',
  });
  assert.equal(redirect.location, '/styleguide?b=obsidian');
  assert.deepEqual(redirect.rejectedCookies, ['velora_theme']);

  const clean = guardPaletteRequest({
    pathname: '/',
    search: '',
    cookieHeader: 'velora_theme=obsidian; velora_experience=%7B%22version%22%3A1%2C%22preset%22%3A%22calm%22%2C%22density%22%3A%22compact%22%7D',
  });
  assert.equal(clean.location, null);
  assert.deepEqual(clean.rejectedCookies, []);
});

test('expired cookie header and prerender data-theme stay allowlisted', () => {
  assert.equal(
    expiredCookieHeader('velora_theme', { secure: true }),
    'velora_theme=; Path=/; Max-Age=0; SameSite=Lax; Secure',
  );
  assert.equal(
    expiredCookieHeader('velora_theme'),
    'velora_theme=; Path=/; Max-Age=0; SameSite=Lax',
  );

  assert.equal(extractInitialTheme('<html lang="fa" dir="rtl" data-theme="sapphire">'), 'sapphire');
  assert.equal(extractInitialTheme('<html lang="fa" data-theme="evil">'), 'obsidian');
  assert.equal(extractInitialTheme('<html data-theme="obsidian&quot; onload=x">'), 'obsidian');
  assert.equal(extractInitialTheme('<html lang="fa">'), 'obsidian');
  assert.equal(extractInitialTheme(undefined), 'obsidian');

  // Wiring guards: server entry points must use the shared guard, not ad-hoc validation.
  const prerender = read('src/Clients/web/scripts/prerender.mjs');
  assert.ok(prerender.includes("from './lib/palette-guard.mjs'"));
  assert.ok(prerender.includes('extractInitialTheme(template)'));
  const serveSsg = read('src/Clients/web/scripts/serve-ssg.mjs');
  assert.ok(serveSsg.includes("from './lib/palette-guard.mjs'"));
  assert.ok(serveSsg.includes('guardPaletteRequest('));
  assert.ok(serveSsg.includes('expiredCookieHeader('));
});
