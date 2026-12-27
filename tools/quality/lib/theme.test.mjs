import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';

/**
 * Theme parity and accessibility guards. `themes.ts`, `theme-init.js`, `ThemeSwitcher.tsx`,
 * `messages.ts` and the token blocks in `styles.css` must describe the same palette catalogue.
 * Stop-theme colours and call-to-action gradients must also keep readable text contrast.
 */

const read = (path) => readFileSync(path, 'utf8');

function unique(values) {
  return [...new Set(values)];
}

function parseThemeIds(source) {
  const block = source.match(/export const themeIds = \[([\s\S]*?)\] as const;/);
  assert.ok(block, 'themeIds array not found in themes.ts');
  return [...block[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
}

function parseInitThemes(source) {
  const block = source.match(/var themes = \[([\s\S]*?)\];/);
  assert.ok(block, 'themes array not found in theme-init.js');
  return [...block[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
}

function parseRecordKeys(source, name) {
  const start = source.indexOf(`export const ${name}`);
  assert.ok(start >= 0, `${name} not found in themes.ts`);
  const rest = source.slice(start);
  const open = rest.indexOf('{');
  const close = rest.indexOf('\n};', open);
  assert.ok(open >= 0 && close > open, `${name} object not found`);
  return unique(
    [...rest.slice(open, close).matchAll(/^\s*(?:'([^']+)'|([a-z0-9-]+))\s*:/gm)].map(
      (match) => match[1] ?? match[2],
    ),
  );
}

function parseLabelThemes(source) {
  const block = source.match(/export const themeLabelKeys[\s\S]*?= \{([\s\S]*?)\};/);
  assert.ok(block, 'themeLabelKeys not found in themeLabels.ts');
  return [...block[1].matchAll(/^\s*(?:'([^']+)'|([a-z0-9-]+))\s*:\s*'([^']+)'/gm)].map(
    (match) => ({
      id: match[1] ?? match[2],
      key: match[3],
    }),
  );
}

function parseMessageKeys(source, language) {
  const marker = language === 'fa' ? 'export const fa' : 'export const en';
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `${marker} not found`);
  const tail = source.slice(start);
  const end = tail.search(/\n\};/);
  assert.ok(end > 0, `end of ${language} dictionary not found`);
  return new Set([...tail.slice(0, end).matchAll(/^\s*'([^']+)':/gm)].map((match) => match[1]));
}

function parseBlocks(css, withTokens) {
  const blocks = [];
  for (const match of css.matchAll(/\[data-theme="([a-z0-9-]+)"\]\s*\{([^}]*)\}/g)) {
    const tokens = {};
    for (const token of match[2].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
      tokens[token[1]] = token[2].trim();
    }
    const scheme = match[2].match(/color-scheme\s*:\s*([^;]+);/);
    if (scheme) tokens['color-scheme'] = scheme[1].trim();
    if (withTokens(tokens)) blocks.push({ id: match[1], tokens });
  }
  return blocks;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
  assert.match(full, /^[0-9a-f]{6}$/i, `unsupported hex colour: ${hex}`);
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const css = read('src/Clients/web/src/styles.css');
const themesSource = read('src/Clients/web/src/theme/themes.ts');
const initSource = read('src/Clients/web/public/theme-init.js');
const switcherSource = read('src/Clients/web/src/components/ThemeSwitcher.tsx');
const labelsSource = read('src/Clients/web/src/theme/themeLabels.ts');
const messagesSource = read('src/Clients/web/src/i18n/messages.ts');
const contrastSource = read('src/Clients/web/src/theme/contrast.ts');

const themeIds = parseThemeIds(themesSource);
const lightThemeBlock = themesSource.match(/export const lightThemeIds = \[([\s\S]*?)\] as const;/);
assert.ok(lightThemeBlock, 'lightThemeIds array not found in themes.ts');
const lightThemeIds = [...lightThemeBlock[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
const tokenBlocks = parseBlocks(css, (tokens) => '--ink' in tokens && '--paper' in tokens);
const ctaBlocks = parseBlocks(css, (tokens) => '--cta-bg' in tokens && '--cta-ink' in tokens);

test('catalogue stays in parity across themes.ts, theme-init.js, labels, CSS and i18n', () => {
  assert.equal(themeIds.length, 42);
  assert.equal(unique(themeIds).length, themeIds.length);
  assert.deepEqual(themeIds.slice(0, 23), [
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
  ]);
  assert.equal(themeIds[23], 'liquid-chrome');
  assert.equal(themeIds[34], 'ivory-sand');
  assert.equal(themeIds[35], 'orosi-night');
  assert.equal(themeIds[41], 'firouzeh-dawn');
  assert.deepEqual(parseInitThemes(initSource), themeIds);

  const labels = parseLabelThemes(labelsSource);
  assert.deepEqual(labels.map((entry) => entry.id), themeIds);
  for (const entry of labels) assert.equal(entry.key, `theme.${entry.id}`);
  assert.match(switcherSource, /themeLabelKeys/);

  assert.deepEqual(tokenBlocks.map((block) => block.id), themeIds);
  assert.deepEqual(ctaBlocks.map((block) => block.id), themeIds);

  const swatches = parseRecordKeys(themesSource, 'themeSwatches');
  const meta = parseRecordKeys(themesSource, 'themeMetaColor');
  assert.deepEqual(swatches, themeIds);
  assert.deepEqual(meta, themeIds);

  for (const language of ['fa', 'en']) {
    const keys = parseMessageKeys(messagesSource, language);
    for (const id of themeIds) {
      assert.ok(keys.has(`theme.${id}`), `missing theme.${id} in ${language}`);
    }
    for (const key of ['theme.previewHint', 'theme.group.dark', 'theme.group.light']) {
      assert.ok(keys.has(key), `missing ${key} in ${language}`);
    }
  }
});

test('light palettes declare a light colour scheme and the 19 added palettes follow velvet', () => {
  assert.deepEqual(lightThemeIds, [
    'pearl-daylight',
    'ivory-sand',
    'zarrin-qalam',
    'mah-kavir',
    'firouzeh-dawn',
  ]);
  for (const { id, tokens } of tokenBlocks) {
    if (lightThemeIds.includes(id)) {
      assert.equal(tokens['color-scheme'], 'light', `${id} must declare color-scheme: light`);
      assert.ok(tokens['--logo-tile'], `${id} must keep a dark logo tile`);
    } else {
      assert.equal(tokens['color-scheme'], 'dark', `${id} must declare color-scheme: dark`);
    }
  }
  const added = themeIds.slice(23);
  assert.deepEqual(added, [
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
  assert.equal(added.filter((id) => lightThemeIds.includes(id)).length, 5);
  assert.equal(added.filter((id) => !lightThemeIds.includes(id)).length, 14);
});

test('Light Recipes stay in parity across recipes, labels, messages, store and UI', () => {
  const recipeSource = read('src/Clients/web/src/theme/lightRecipes.ts');
  const idsBlock = recipeSource.match(/export const lightRecipeIds = \[([\s\S]*?)\] as const;/);
  assert.ok(idsBlock, 'lightRecipeIds array not found in lightRecipes.ts');
  const recipeIds = [...idsBlock[1].matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]);
  assert.deepEqual(recipeIds, [
    'orosi-night',
    'zarrin-qalam',
    'abnus-silver',
    'anar-yalda',
    'mah-kavir',
    'sahar-baran',
    'firouzeh-dawn',
  ]);

  const recipesBlock = recipeSource.match(/export const lightRecipes:[\s\S]*?= \{([\s\S]*?)\n\};/);
  assert.ok(recipesBlock, 'lightRecipes object not found in lightRecipes.ts');
  const parsedRecipes = {};
  for (const match of recipesBlock[1].matchAll(/'([a-z0-9-]+)': \{([\s\S]*?)\n  \}/g)) {
    const [, key, body] = match;
    const text = (name) => {
      const field = body.match(new RegExp(`${name}:\\s*'([^']+)'`));
      assert.ok(field, `${key} is missing ${name}`);
      return field[1];
    };
    const angle = body.match(/angle:\s*(\d+)/);
    assert.ok(angle, `${key} is missing angle`);
    parsedRecipes[key] = {
      id: text('id'),
      palette: text('palette'),
      finish: text('finish'),
      intensity: text('intensity'),
      angle: Number(angle[1]),
      halo: text('halo'),
    };
  }
  assert.deepEqual(parsedRecipes, {
    'orosi-night': {
      id: 'orosi-night',
      palette: 'orosi-night',
      finish: 'glass',
      intensity: 'balanced',
      angle: 135,
      halo: 'slow',
    },
    'zarrin-qalam': {
      id: 'zarrin-qalam',
      palette: 'zarrin-qalam',
      finish: 'matte',
      intensity: 'soft',
      angle: 105,
      halo: 'off',
    },
    'abnus-silver': {
      id: 'abnus-silver',
      palette: 'abnus-silver',
      finish: 'chrome',
      intensity: 'balanced',
      angle: 135,
      halo: 'normal',
    },
    'anar-yalda': {
      id: 'anar-yalda',
      palette: 'anar-yalda',
      finish: 'glass',
      intensity: 'balanced',
      angle: 150,
      halo: 'normal',
    },
    'mah-kavir': {
      id: 'mah-kavir',
      palette: 'mah-kavir',
      finish: 'glass',
      intensity: 'soft',
      angle: 135,
      halo: 'off',
    },
    'sahar-baran': {
      id: 'sahar-baran',
      palette: 'sahar-baran',
      finish: 'glass',
      intensity: 'cinematic',
      angle: 120,
      halo: 'slow',
    },
    'firouzeh-dawn': {
      id: 'firouzeh-dawn',
      palette: 'firouzeh-dawn',
      finish: 'glass',
      intensity: 'balanced',
      angle: 135,
      halo: 'slow',
    },
  });
  for (const recipe of Object.values(parsedRecipes)) {
    assert.equal(recipe.id, recipe.palette, `${recipe.id} recipe id should match its palette`);
    assert.ok(themeIds.includes(recipe.palette), `${recipe.id} palette is not in themeIds`);
  }
  for (const marker of [
    'recipe.palette === state.theme',
    'recipe.finish === state.finish',
    'recipe.intensity === state.lightIntensity',
    'recipe.angle === state.reflectAngle',
    'recipe.halo === state.halo',
    'export function findMatchingLightRecipe',
  ]) {
    assert.ok(recipeSource.includes(marker), `lightRecipes.ts is missing ${marker}`);
  }

  const notesBlock = labelsSource.match(
    /export const lightRecipeNoteKeys[\s\S]*?= \{([\s\S]*?)\};/,
  );
  assert.ok(notesBlock, 'lightRecipeNoteKeys not found in themeLabels.ts');
  const notes = [...notesBlock[1].matchAll(/^\s*(?:'([^']+)'|([a-z0-9-]+))\s*:\s*'([^']+)'/gm)].map(
    (match) => ({ id: match[1] ?? match[2], key: match[3] }),
  );
  assert.deepEqual(notes.map((entry) => entry.id), recipeIds);
  for (const entry of notes) assert.equal(entry.key, `recipe.${entry.id}.note`);

  for (const language of ['fa', 'en']) {
    const keys = parseMessageKeys(messagesSource, language);
    for (const key of [
      'recipe.label',
      'recipe.switcherHint',
      'recipe.active',
      'themeStudio.recipesTitle',
      'themeStudio.recipesHint',
      'themeStudio.applyRecipe',
    ]) {
      assert.ok(keys.has(key), `missing ${key} in ${language}`);
    }
    for (const id of recipeIds) {
      assert.ok(keys.has(`recipe.${id}.note`), `missing recipe.${id}.note in ${language}`);
    }
  }

  const switcher = read('src/Clients/web/src/components/ThemeSwitcher.tsx');
  for (const marker of [
    'lightRecipeIds',
    'lightRecipes',
    'activeLightRecipe',
    'applyLightRecipe',
    'data-recipe-option',
    'recipe.switcherHint',
  ]) {
    assert.ok(switcher.includes(marker), `ThemeSwitcher.tsx is missing ${marker}`);
  }
  const studio = read('src/Clients/web/src/components/ThemeStudio.tsx');
  for (const marker of [
    'lightRecipeIds',
    'lightRecipes',
    'activeLightRecipe',
    'applyLightRecipe',
    'data-studio-recipe',
    'data-recipe-active',
    'data-recipe=',
    'themeStudio.applyRecipe',
    '--reflect-angle',
  ]) {
    assert.ok(studio.includes(marker), `ThemeStudio.tsx is missing ${marker}`);
  }
  const storeSource = read('src/Clients/web/src/theme/themeStore.ts');
  const applyBlock = storeSource.slice(
    storeSource.indexOf('export function applyLightRecipe'),
    storeSource.indexOf('export function getActiveLightRecipe'),
  );
  assert.ok(applyBlock.includes('withThemeSunrise'), 'applyLightRecipe must reuse theme sunrise');
  for (const marker of [
    'persistTheme(recipe.palette)',
    'writeCookie(lightCookieName, recipe.intensity',
    'writeCookie(finishCookieName, recipe.finish',
    'writeCookie(haloCookieName, recipe.halo',
    'writeCookie(reflectAngleCookieName, String(angle)',
    'deleteCookie(autoThemeCookieName)',
    'applyTheme(currentTheme)',
    'applyIntensity(currentIntensity)',
    'applyFinish(currentFinish)',
    'applyHaloSpeed(currentHalo)',
    'applyReflectAngle(currentAngle)',
    'notify()',
  ]) {
    assert.ok(applyBlock.includes(marker), `applyLightRecipe is missing ${marker}`);
  }
  assert.ok(storeSource.includes('activeLightRecipe,'), 'useTheme must expose activeLightRecipe');
  assert.ok(storeSource.includes('applyLightRecipe,'), 'useTheme must expose applyLightRecipe');
  assert.ok(css.includes('.recipe-option'), 'styles.css is missing the switcher recipe styles');
  assert.ok(css.includes('.theme-recipe-card'), 'styles.css is missing the studio recipe styles');
});

test('finish, halo speed and reflection angle preferences stay in parity with pre-paint bootstrap', () => {
  assert.match(themesSource, /finishIds = \['matte', 'glass', 'chrome'\] as const/);
  assert.match(themesSource, /defaultFinish: Finish = 'glass'/);
  assert.match(themesSource, /finishCookieName = 'velora_finish'/);
  assert.match(themesSource, /haloSpeedIds = \['off', 'slow', 'normal', 'fast'\] as const/);
  assert.match(themesSource, /defaultHaloSpeed: HaloSpeed = 'normal'/);
  assert.match(themesSource, /haloCookieName = 'velora_halo'/);
  assert.match(themesSource, /defaultReflectAngle = 135/);
  assert.match(themesSource, /reflectAngleStep = 15/);
  assert.match(themesSource, /reflectAngleCookieName = 'velora_angle'/);
  assert.match(themesSource, /clampReflectAngle/);

  const storeSource = read('src/Clients/web/src/theme/themeStore.ts');
  for (const [cookie, constant] of [
    ['velora_finish', 'finishCookieName'],
    ['velora_halo', 'haloCookieName'],
    ['velora_angle', 'reflectAngleCookieName'],
    ['velora_contrast', 'contrastCookieName'],
  ]) {
    assert.ok(initSource.includes(cookie), `theme-init.js does not read ${cookie}`);
    assert.ok(themesSource.includes(constant), `themes.ts does not define ${constant}`);
    assert.ok(
      storeSource.includes(`readCookie(${constant})`) &&
        storeSource.includes(`writeCookie(${constant}`) ||
        storeSource.includes('deleteCookie(contrastCookieName)') &&
          storeSource.includes('readCookie(contrastCookieName)'),
      `themeStore.ts does not read/persist ${cookie} through ${constant}`,
    );
  }
  assert.match(initSource, /\['matte', 'glass', 'chrome'\]/);
  assert.match(initSource, /\['off', 'slow', 'normal', 'fast'\]/);
  assert.match(css, /\[data-finish="matte"\][\s\S]*?--finish-blur: 0px/);
  assert.match(css, /\[data-finish="chrome"\][\s\S]*?--finish-blur: 26px/);
  assert.match(css, /\[data-halo="slow"\][\s\S]*?--halo-speed: 1\.7/);
  assert.match(css, /\[data-halo="fast"\][\s\S]*?--halo-speed: 0\.55/);
  assert.match(css, /\[data-halo="off"\][\s\S]*?animation: none !important/);
  assert.ok(!/linear-gradient\(135deg,/.test(css), 'call-to-action gradients must read --reflect-angle');
  assert.ok(css.includes('linear-gradient(var(--reflect-angle, 135deg),'));
  assert.ok(css.includes('var(--reflect-angle, 135deg),\n    transparent 32%'));
});

test('system auto mode maps light to Pearl Daylight and dark to Obsidian', () => {
  const map = themesSource.match(/systemThemeMap[\s\S]*?= \{([\s\S]*?)\};/);
  assert.ok(map, 'systemThemeMap not found');
  assert.match(map[1], /light:\s*'pearl-daylight'/);
  assert.match(map[1], /dark:\s*'obsidian'/);
  assert.match(initSource, /autoTheme === 'system'/);
  assert.match(initSource, /\(prefers-color-scheme: light\)/);
  assert.match(read('src/Clients/web/src/theme/ThemeProvider.tsx'), /prefers-color-scheme: light/);
  assert.match(themesSource, /autoThemeModeIds = \['off', 'time', 'system'\] as const/);
  for (const language of ['fa', 'en']) {
    const keys = parseMessageKeys(messagesSource, language);
    for (const key of [
      'preference.finish',
      'preference.finish.matte',
      'preference.finish.glass',
      'preference.finish.chrome',
      'preference.halo',
      'preference.halo.off',
      'preference.halo.slow',
      'preference.halo.normal',
      'preference.halo.fast',
      'preference.angle',
      'preference.system',
      'themeStudio.title',
      'themeStudio.paletteA',
      'themeStudio.paletteB',
      'themeStudio.swap',
      'themeStudio.copy',
      'themeStudio.copyTokens',
      'themeStudio.reduce',
      'themeStudio.highContrast',
      'themeStudio.apply',
      'styleGuide.brand.title',
    ]) {
      assert.ok(keys.has(key), `missing ${key} in ${language}`);
    }
  }
});

test('Theme Studio contrast pairs cover the semantic AA pairs and the CTA gradient', () => {
  const required = [
    ['--ink', '--paper'],
    ['--ink-soft', '--paper'],
    ['--ink', '--surface-2'],
    ['--muted', '--paper'],
    ['--gold', '--surface'],
    ['--cta-ink', '--cta-bg'],
  ];
  for (const [foreground, background] of required) {
    assert.ok(
      contrastSource.includes(`foreground: '${foreground}', background: '${background}'`),
      `contrast.ts is missing ${foreground} on ${background}`,
    );
  }
  assert.match(contrastSource, /export function measureContrast/);
  assert.match(contrastSource, /export function contrastRatio/);
  assert.match(contrastSource, /export function readTokenBlock/);
  const studio = read('src/Clients/web/src/components/ThemeStudio.tsx');
  for (const marker of ['measureContrast', 'readTokenBlock', 'data-studio-palette', 'data-studio-action']) {
    assert.ok(studio.includes(marker), `ThemeStudio.tsx is missing ${marker}`);
  }
});

test('automatic theme parity: daylight Solar, night Sapphire', () => {
  const rule = /hour >= 7 && hour < 19 \? 'solar' : 'sapphire'/;
  assert.match(themesSource, rule);
  assert.match(initSource, rule);
});

test('every theme passes WCAG AA contrast for its semantic text pairs', () => {
  const pairs = [
    ['--ink', '--paper', 4.5],
    ['--ink-soft', '--paper', 4.5],
    ['--ink', '--surface-2', 4.5],
    ['--muted', '--paper', 4.5],
    ['--gold', '--surface', 4.5],
    ['--on-brand', '--brand-500', 4.5],
    ['--footer-text', '--brand-900', 4.5],
  ];
  const failures = [];
  for (const { id, tokens } of tokenBlocks) {
    for (const [foreground, background, minimum] of pairs) {
      if (!tokens[foreground] || !tokens[background]) {
        failures.push(`${id}: missing ${foreground} or ${background}`);
        continue;
      }
      const ratio = contrast(tokens[foreground], tokens[background]);
      if (ratio < minimum) {
        failures.push(`${id}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1 (< ${minimum})`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('every call-to-action gradient stop keeps AA contrast against its ink', () => {
  const failures = [];
  for (const { id, tokens } of ctaBlocks) {
    const stops = tokens['--cta-bg'].match(/#[0-9a-fA-F]{3,8}/g) ?? [];
    if (stops.length === 0) failures.push(`${id}: no colour stops found`);
    for (const stop of stops) {
      const ratio = contrast(stop, tokens['--cta-ink']);
      if (ratio < 4.5) failures.push(`${id}: ${stop} on ${tokens['--cta-ink']} is ${ratio.toFixed(2)}:1 (< 4.5)`);
    }
  }
  assert.deepEqual(failures, []);
});

test('light themes keep visual baselines, axe routes and browser contrast coverage', () => {
  const visual = read('src/Clients/web/quality-tests/visual.spec.ts');
  const a11y = read('src/Clients/web/quality-tests/route-a11y.spec.ts');
  const contrastSpec = read('src/Clients/web/quality-tests/contrast.spec.ts');
  const support = read('src/Clients/web/quality-tests/support.ts');
  const config = read('src/Clients/web/playwright.quality.config.ts');

  for (const id of lightThemeIds) {
    assert.ok(visual.includes(id), `visual.spec.ts does not cover ${id}`);
    assert.ok(a11y.includes(id), `route-a11y.spec.ts does not cover ${id}`);
    for (const route of ['home-fa', 'catalog-en', 'vehicle-detail', 'styleguide', 'cart']) {
      const file = `src/Clients/web/quality-tests/visual.spec.ts-snapshots/${id}-${route}-chromium-win32.png`;
      assert.ok(existsSync(file), `missing light visual baseline ${file}`);
      assert.ok(statSync(file).size > 5_000, `${file} looks empty`);
    }
  }

  for (const marker of ['velora_finish', 'velora_halo', 'velora_angle']) {
    assert.ok(support.includes(marker), `applyFixedTheme does not fix ${marker}`);
  }
  for (const marker of [
    'contrastPairs',
    'contrastRatio',
    'gradientStops',
    'lightThemeIds',
    'color-scheme',
    'getComputedStyle',
  ]) {
    assert.ok(contrastSpec.includes(marker), `contrast.spec.ts is missing ${marker}`);
  }
  assert.match(config, /contrast/);
  const docs = read('docs/engineering/frontend-quality.md');
  for (const marker of lightThemeIds) {
    assert.ok(docs.includes(marker), `frontend-quality.md does not document light baseline ${marker}`);
  }
});

test('light intensity and automatic theme defaults are documented and valid', () => {
  assert.match(themesSource, /lightIntensityIds = \['soft', 'balanced', 'cinematic'\] as const/);
  assert.match(themesSource, /defaultLightIntensity: LightIntensity = 'balanced'/);
  assert.match(css, /\[data-light="soft"\][\s\S]*?--reflect-strength: 0\.32/);
  assert.match(css, /\[data-light="cinematic"\][\s\S]*?--reflect-strength: 1\.28/);
  assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;/);
});

test('UI primitives read colours from design tokens (no raw hex/rgb/hsl values)', () => {
  const directory = 'src/Clients/web/src/components/ui';
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.tsx'))
    .sort();
  assert.ok(files.length >= 10, 'expected UI primitive sources to be present');
  const rawColour = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g;
  const violations = [];
  for (const file of files) {
    const source = readFileSync(`${directory}/${file}`, 'utf8');
    for (const match of source.matchAll(rawColour)) {
      const line = source.slice(0, match.index).split('\n').length;
      violations.push(`${file}:${line}: ${match[0]}`);
    }
  }
  assert.deepEqual(violations, []);
});
