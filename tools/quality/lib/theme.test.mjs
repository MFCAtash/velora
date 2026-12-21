import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
  return unique([...rest.slice(open, close).matchAll(/^\s*([a-z0-9-]+)\s*:/gm)].map((match) => match[1]));
}

function parseSwitcherThemes(source) {
  const block = source.match(/const labelKeys:[\s\S]*?= \{([\s\S]*?)\};/);
  assert.ok(block, 'labelKeys not found in ThemeSwitcher.tsx');
  const entries = [...block[1].matchAll(/^\s*([a-z0-9-]+)\s*:\s*'([^']+)'/gm)].map((match) => ({
    id: match[1],
    key: match[2],
  }));
  return entries;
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
const messagesSource = read('src/Clients/web/src/i18n/messages.ts');

const themeIds = parseThemeIds(themesSource);
const tokenBlocks = parseBlocks(css, (tokens) => '--ink' in tokens && '--paper' in tokens);
const ctaBlocks = parseBlocks(css, (tokens) => '--cta-bg' in tokens && '--cta-ink' in tokens);

test('catalogue stays in parity across themes.ts, theme-init.js, switcher, CSS and i18n', () => {
  assert.equal(themeIds.length, 23);
  assert.equal(unique(themeIds).length, themeIds.length);
  assert.deepEqual(parseInitThemes(initSource), themeIds);

  const switcher = parseSwitcherThemes(switcherSource);
  assert.deepEqual(switcher.map((entry) => entry.id), themeIds);
  for (const entry of switcher) assert.equal(entry.key, `theme.${entry.id}`);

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
    assert.ok(keys.has('theme.previewHint'), `missing theme.previewHint in ${language}`);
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
