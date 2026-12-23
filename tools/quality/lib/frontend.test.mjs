import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');
const webRoot = path.join(repoRoot, 'src/Clients/web');

function read(relative) {
  return readFileSync(path.join(webRoot, relative), 'utf8');
}

function sourceFiles(directory) {
  const absolute = path.join(webRoot, directory);
  return readdirSync(absolute).flatMap((entry) => {
    const full = path.join(absolute, entry);
    if (statSync(full).isDirectory()) return sourceFiles(path.join(directory, entry));
    return /\.(ts|tsx)$/.test(entry) ? [path.join(directory, entry)] : [];
  });
}

test('styles.css keeps raw colours inside custom-property declarations', () => {
  const css = read('src/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const declaration = /([a-z-]+)\s*:\s*([^;{}]+);/gi;
  const offenders = [];
  let match;
  while ((match = declaration.exec(css))) {
    const [, property, value] = match;
    if (property.startsWith('--')) continue;
    if (/#(?:[0-9a-f]{3,8})\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\s*\(/i.test(value)) {
      offenders.push(`${property}: ${value.trim()}`);
    }
  }
  assert.deepEqual(offenders, [], `raw colours outside the token layer: ${offenders.join(' | ')}`);
});

test('service worker registration is production-only and never caches API data', () => {
  const registration = read('src/pwa/registerServiceWorker.ts');
  assert.match(registration, /import\.meta\.env\.PROD/);
  assert.match(registration, /navigator\.serviceWorker\.register\('\/sw\.js'/);
  assert.match(read('src/bootstrap.tsx'), /registerServiceWorker\(\)/);

  const worker = read('scripts/build-service-worker.mjs');
  assert.match(worker, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.doesNotMatch(worker, /mockServiceWorker/);
});

test('SPA view transitions respect reduced motion', () => {
  const helper = read('src/navigation/viewTransition.ts');
  assert.match(helper, /prefers-reduced-motion: reduce/);
  assert.match(helper, /document\.startViewTransition/);
  const css = read('src/styles.css');
  assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;?\s*\}/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('storybook and stylelint wiring stay in package scripts', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.scripts['lint:css']);
  assert.ok(pkg.scripts.storybook);
  assert.ok(pkg.scripts['build-storybook']);
  assert.match(pkg.scripts.build, /build-service-worker\.mjs/);
  assert.match(pkg.scripts['build:ssg'], /build-service-worker\.mjs/);
});

test('every JSX route exposes a skip-link target and both layouts render the skip link', () => {
  const files = sourceFiles('src').filter((file) => file.endsWith('.tsx'));
  const missing = [];
  for (const file of files) {
    const source = readFileSync(path.join(webRoot, file), 'utf8');
    const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const match of withoutComments.matchAll(/<main\b[^>]*>/g)) {
      if (!match[0].includes('id="main-content"')) missing.push(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual(missing, [], `main landmarks without id="main-content": ${missing.join(' | ')}`);

  const skipLink = read('src/components/ui/SkipLink.tsx');
  assert.match(skipLink, /href="#main-content"/);
  assert.match(skipLink, /t\('a11y\.skipToContent'\)/);
  assert.match(read('src/components/SiteLayout.tsx'), /<SkipLink \/>/);
  assert.match(read('src/components/auth/AuthLayout.tsx'), /<SkipLink \/>/);
  const css = read('src/styles.css');
  assert.match(css, /\.skip-link\s*\{/);
  assert.match(css, /\.skip-link:focus-visible/);
});

test('error, offline and not-found surfaces are localized without inline scripts', () => {
  const notFound = read('src/components/NotFound.tsx');
  assert.match(notFound, /t\('notFound\.body'\)/);
  assert.match(notFound, /t\('notFound\.home'\)/);
  assert.doesNotMatch(notFound, /This page could not be found/);

  const boundary = read('src/components/ErrorBoundary.tsx');
  assert.match(boundary, /DefaultErrorFallback/);
  const fallback = read('src/components/ui/DefaultErrorFallback.tsx');
  assert.match(fallback, /t\('error\.title'\)/);
  assert.match(fallback, /t\('error\.body'\)/);
  assert.match(fallback, /t\('error\.retry'\)/);
  assert.doesNotMatch(fallback, /Something went wrong/);
  assert.doesNotMatch(boundary, /Something went wrong/);

  const offline = read('public/offline.html');
  assert.match(offline, /<section lang="fa" dir="rtl">/);
  assert.match(offline, /<section lang="en" dir="ltr">/);
  assert.match(offline, /بارگذاری دوبارهٔ VELORA/);
  assert.match(offline, /Reload VELORA/);
  assert.doesNotMatch(offline, /<script\b/i);
  assert.match(read('src/i18n/messages.ts'), /'a11y\.skipToContent': 'پرش به محتوای اصلی'/);
  assert.match(read('src/i18n/messages.ts'), /'a11y\.skipToContent': 'Skip to main content'/);
});

test('static shell and install manifest carry bilingual copy for both locales', () => {
  const html = read('index.html');
  const title = /<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? '';
  assert.match(title, /خودروی ممتاز/);
  assert.match(title, /Premium cars/);
  const description = /<meta\s+name="description"\s+content="([^"]*)"/s.exec(html)?.[1] ?? '';
  assert.match(description, /بازار خودروهای ممتاز/);
  assert.match(description, /Curated premium vehicle catalog/);
  const ogTitle = /<meta\s+property="og:title"\s+content="([^"]*)"/s.exec(html)?.[1] ?? '';
  assert.match(ogTitle, /خودروی ممتاز/);
  assert.match(ogTitle, /Premium cars/);
  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? '';
  assert.match(noscript, /فعال کنید/);
  assert.match(noscript, /enable JavaScript/);

  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.match(manifest.name, /ولورا/);
  assert.match(manifest.name, /VELORA/);
  assert.match(manifest.description, /بازار خودروهای ممتاز/);
  assert.match(manifest.description, /Curated premium vehicle catalog/);
  assert.equal(manifest.lang, 'fa');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(manifest.id, '/');

  const themeInit = read('public/theme-init.js');
  assert.match(themeInit, /\^\\\/en\(\\\/\|\$\)/);
  assert.match(themeInit, /englishPath \? 'en' : 'fa'/);
  assert.match(themeInit, /englishPath \? 'ltr' : 'rtl'/);
  assert.match(read('e2e/a11y.spec.ts'), /\/src\/main\.tsx/);
});

test('dates are formatted through the locale-aware i18n context and prompts avoid window.prompt', () => {
  const provider = read('src/i18n/I18nProvider.tsx');
  assert.match(provider, /new Intl\.DateTimeFormat\(language === 'fa' \? 'fa-IR' : 'en-US'/);
  assert.match(provider, /formatDateTime/);
  const files = sourceFiles('src');
  const offenders = [];
  for (const file of files) {
    const source = readFileSync(path.join(webRoot, file), 'utf8');
    if (/\.toLocale(?:String|DateString|TimeString)\s*\(/.test(source)) offenders.push(`${file}: locale-less date`);
    if (/window\.prompt\s*\(/.test(source)) offenders.push(`${file}: window.prompt`);
  }
  assert.deepEqual(offenders, [], `unlocalized date or prompt usage: ${offenders.join(' | ')}`);

  const sales = read('src/components/SalesPage.tsx');
  assert.match(sales, /<TextPromptDialog/);
  assert.match(read('src/components/ui/TextPromptDialog.tsx'), /role="dialog"/);
  assert.match(read('src/components/ui/TextPromptDialog.tsx'), /aria-modal="true"/);
});

test('accessibility, storybook and E2E coverage keep their documented routes and stories', () => {
  const axe = read('quality-tests/route-a11y.spec.ts');
  for (const path of [
    '/en/login',
    '/en/register',
    '/en/forgot-password',
    '/en/reset-password',
    '/en/verify-email',
    '/en/mfa',
    '/en/garage',
    '/en/alerts',
    '/en/orders',
    '/en/admin',
    '/en/crm',
    '/en/sales',
    '/en/compare',
    '/en/favorites',
    '/en/does-not-exist'
  ]) {
    assert.ok(axe.includes(`path: '${path}'`), `missing axe route ${path}`);
  }

  const storyFiles = sourceFiles('src').filter((file) => file.endsWith('.stories.tsx'));
  assert.ok(storyFiles.length >= 9);
  for (const expected of [
    'OrderTimeline.stories.tsx',
    'BrandMark.stories.tsx',
    'NotFound.stories.tsx',
    'ErrorFallback.stories.tsx',
    'PreferencePanel.stories.tsx',
    'LanguageSwitch.stories.tsx',
    'ThemeStudio.stories.tsx'
  ]) {
    assert.ok(storyFiles.some((file) => file.endsWith(expected)), `missing story file ${expected}`);
  }
  const storyCount = storyFiles.reduce((total, file) => {
    const source = readFileSync(path.join(webRoot, file), 'utf8');
    return total + (source.match(/meta\.story\(/g)?.length ?? 0);
  }, 0);
  assert.ok(storyCount >= 20, `expected at least 20 stories, found ${storyCount}`);

  const a11ySpec = read('e2e/a11y.spec.ts');
  assert.match(a11ySpec, /\/en\/login/);
  assert.match(a11ySpec, /data-hydrated/);

  const ci = readFileSync(path.join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ci, /^  e2e:$/m);
  assert.match(ci, /pnpm --dir src\/Clients\/web run test:e2e/);
  assert.match(ci, /e2e-artifacts/);
});