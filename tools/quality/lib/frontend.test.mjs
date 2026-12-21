import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');
const webRoot = path.join(repoRoot, 'src/Clients/web');

function read(relative) {
  return readFileSync(path.join(webRoot, relative), 'utf8');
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