import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

/**
 * Brand deliverable guards: five concept boards, deterministic raster assets,
 * install manifest and the references that wire them into the shell.
 */

const web = 'src/Clients/web';
const publicDir = `${web}/public`;

const concepts = [
  'concept-a-aurelia-v.svg',
  'concept-b-prism-emblem.svg',
  'concept-c-aurora-ribbon.svg',
  'concept-d-aperture-v.svg',
  'concept-e-velocity-v.svg',
];

function pngSize(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${file} is not a PNG`);
  assert.equal(buffer.subarray(12, 16).toString('ascii'), 'IHDR', `${file} has no IHDR header`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test('all five vector concept boards are present and well formed', () => {
  for (const name of concepts) {
    const file = `docs/brand/concepts/${name}`;
    assert.ok(existsSync(file), `missing ${file}`);
    const source = readFileSync(file, 'utf8');
    assert.match(source, /<svg[^>]+viewBox="0 0 1200 1200"/, `${name} viewBox`);
    assert.match(source, /aria-label="VELORA concept [A-E]/, `${name} accessible label`);
    assert.match(source, /<\/svg>\s*$/, `${name} closing tag`);
  }
});

test('raster brand assets exist with exact dimensions', () => {
  const expected = [
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
    ['monogram-512.png', 512],
  ];
  for (const [name, size] of expected) {
    const file = `${publicDir}/${name}`;
    assert.ok(existsSync(file), `missing ${file}`);
    assert.ok(statSync(file).size > 64, `${name} is empty`);
    assert.deepEqual(pngSize(file), { width: size, height: size }, name);
  }
  const og = `${publicDir}/og-image.png`;
  assert.ok(existsSync(og), `missing ${og}`);
  assert.deepEqual(pngSize(og), { width: 1200, height: 630 });
  const email = `${publicDir}/email-header.png`;
  assert.ok(existsSync(email), `missing ${email}`);
  assert.deepEqual(pngSize(email), { width: 1200, height: 300 });
});

test('adaptive favicon, monogram and lockup vectors are present and wired into the shell', () => {
  const vectors = [
    'favicon.svg',
    'favicon-light.svg',
    'favicon-dark.svg',
    'monogram.svg',
    'logo-horizontal.svg',
    'logo-vertical.svg',
    'logo-mono.svg',
  ];
  for (const name of vectors) {
    const file = `${publicDir}/${name}`;
    assert.ok(existsSync(file), `missing ${file}`);
    const source = readFileSync(file, 'utf8');
    assert.match(source, /<svg[^>]+viewBox=/, `${name} has no viewBox`);
    assert.match(source, /<\/svg>\s*$/, `${name} closing tag`);
  }
  const adaptive = readFileSync(`${publicDir}/favicon.svg`, 'utf8');
  assert.match(adaptive, /prefers-color-scheme: light/);
  assert.match(readFileSync(`${publicDir}/favicon-light.svg`, 'utf8'), /#F6F3EA/);
  assert.match(readFileSync(`${publicDir}/favicon-dark.svg`, 'utf8'), /#0B0E14/);
  for (const name of ['logo-horizontal.svg', 'logo-vertical.svg']) {
    assert.match(readFileSync(`${publicDir}/${name}`, 'utf8'), /ولورا/, `${name} is missing the Persian wordmark`);
  }
  const html = readFileSync(`${web}/index.html`, 'utf8');
  for (const reference of ['/favicon.svg', '/favicon-light.svg', '/favicon-dark.svg']) {
    assert.ok(html.includes(reference), `index.html is missing ${reference}`);
  }
});

test('manifest lists installable icons that exist in public', () => {
  const manifestFile = `${publicDir}/manifest.webmanifest`;
  assert.ok(existsSync(manifestFile), 'missing manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  assert.equal(manifest.short_name, 'VELORA');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.theme_color, '#0B0E14');
  const icons = manifest.icons ?? [];
  assert.ok(icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'));
  assert.ok(icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
  assert.ok(icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'));
  for (const icon of icons) {
    assert.ok(existsSync(`${publicDir}/${String(icon.src).replace(/^\//, '')}`), `missing icon ${icon.src}`);
  }
});

test('shell and static SEO wire favicon, manifest, apple icon and OG image', () => {
  const html = readFileSync(`${web}/index.html`, 'utf8');
  for (const reference of [
    '/favicon.svg',
    '/icon-192.png',
    '/apple-touch-icon.png',
    '/manifest.webmanifest',
    '/og-image.png',
  ]) {
    assert.ok(html.includes(reference), `index.html is missing ${reference}`);
  }
  assert.ok(html.includes('twitter:image'), 'index.html is missing twitter:image');
  const seo = readFileSync(`${web}/src/ssr/seo.ts`, 'utf8');
  assert.match(seo, /og-image\.png/, 'static SEO head must use the default OG image');
  assert.match(seo, /twitterCard: 'summary_large_image'/);
});

test('watermark, generator script and package command are present', () => {
  const watermark = readFileSync(`${publicDir}/velora-watermark.svg`, 'utf8');
  assert.match(watermark, /<svg[^>]+viewBox="0 0 600 220"/);
  assert.match(watermark, /#8E6B22/);
  const generator = readFileSync(`${web}/scripts/generate-brand-assets.mjs`, 'utf8');
  for (const asset of [
    'icon-192.png',
    'icon-512.png',
    'maskable-512.png',
    'apple-touch-icon.png',
    'monogram-512.png',
    'email-header.png',
    'og-image.png',
    'favicon.svg',
    'favicon-light.svg',
    'favicon-dark.svg',
    'logo-horizontal.svg',
    'logo-vertical.svg',
    'logo-mono.svg',
  ]) {
    assert.ok(generator.includes(asset), `generator does not write ${asset}`);
  }
  const webPackage = JSON.parse(readFileSync(`${web}/package.json`, 'utf8'));
  assert.ok(webPackage.scripts?.['brand:assets'], 'web package is missing brand:assets');
  const rootPackage = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.ok(rootPackage.scripts?.['web:brand'], 'root package is missing web:brand');
});

test('brand book and five-concept documentation are linked from the docs index', () => {
  const index = readFileSync('docs/README.md', 'utf8');
  assert.ok(index.includes('brand/brand-book.md'));
  assert.ok(index.includes('۴۲ تم'));
  const logo = readFileSync('docs/brand/logo.md', 'utf8');
  for (const name of concepts) {
    assert.ok(logo.includes(`concepts/${name}`), `logo.md does not link ${name}`);
  }
  for (const asset of ['favicon-light.svg', 'favicon-dark.svg', 'logo-horizontal.svg', 'logo-vertical.svg', 'logo-mono.svg', 'monogram-512.png', 'email-header.png']) {
    assert.ok(logo.includes(asset), `logo.md does not document ${asset}`);
  }
  assert.ok(existsSync('docs/brand/brand-book.md'));
  const book = readFileSync('docs/brand/brand-book.md', 'utf8');
  assert.match(book, /Brand Playground/);
  assert.match(book, /۴۲ تم/);
});

test('transactional email template, usage guide and Brand Playground asset gallery stay wired', () => {
  const templates = readFileSync('src/Modules/Identity/Velora.Identity.Infrastructure/EmailTemplates.cs', 'utf8');
  for (const marker of [
    'email-header.png',
    'role="presentation"',
    'display:none;max-height:0',
    'lang="fa" dir="rtl"',
    'dir="ltr"',
    'name="color-scheme" content="dark"',
    'HeaderAlt = "VELORA - Premium Automotive"',
    'alt="{HeaderAlt}"',
    'WebUtility.HtmlEncode',
    'BuildHeaderImageUrl',
    'max-width:600px',
    'width="600" height="150"',
  ]) {
    assert.ok(templates.includes(marker), `EmailTemplates.cs is missing ${marker}`);
  }
  assert.match(templates, /Verification\(string link, string\? publicBaseUrl = null\)/);
  assert.match(templates, /PasswordReset\(string link, string\? publicBaseUrl = null\)/);

  const notifier = readFileSync('src/Modules/Identity/Velora.Identity.Infrastructure/IdentityEmailNotifier.cs', 'utf8');
  assert.match(notifier, /EmailTemplates\.Verification\(link, options\.Value\.PublicBaseUrl\)/);
  assert.match(notifier, /EmailTemplates\.PasswordReset\(link, options\.Value\.PublicBaseUrl\)/);

  const unit = readFileSync('tests/Velora.UnitTests/Identity/EmailDeliveryTests.cs', 'utf8');
  for (const marker of ['email-header.png', 'BuildHeaderImageUrl', 'display:none;max-height:0', 'DoesNotContain("<script']) {
    assert.ok(unit.includes(marker), `EmailDeliveryTests.cs is missing ${marker}`);
  }

  const playground = readFileSync(`${web}/src/components/BrandPlayground.tsx`, 'utf8');
  for (const marker of [
    'email-header.png',
    'data-brand-asset',
    'favicon-light.svg',
    'favicon-dark.svg',
    'monogram.svg',
    'logo-horizontal.svg',
    'logo-mono.svg',
    'styleGuide.brand.emailNote',
    'styleGuide.brand.usageEmail',
  ]) {
    assert.ok(playground.includes(marker), `BrandPlayground.tsx is missing ${marker}`);
  }
  const css = readFileSync(`${web}/src/styles.css`, 'utf8');
  for (const marker of ['.brand-asset-grid', '.brand-email-preview', '.brand-usage-list']) {
    assert.ok(css.includes(marker), `styles.css is missing ${marker}`);
  }
  const messages = readFileSync(`${web}/src/i18n/messages.ts`, 'utf8');
  for (const key of ['styleGuide.brand.assetsTitle', 'styleGuide.brand.emailTitle', 'styleGuide.brand.emailAlt', 'styleGuide.brand.emailNote', 'styleGuide.brand.usageProduct', 'styleGuide.brand.usagePrint', 'styleGuide.brand.usageEmail']) {
    const occurrences = messages.split(`'${key}':`).length - 1;
    assert.equal(occurrences, 2, `${key} must exist in both fa and en`);
  }

  const guide = readFileSync('docs/brand/usage-guide.md', 'utf8');
  for (const marker of ['email-header.png', 'PublicBaseUrl', 'لاک‌آپ', 'مونوگرام', 'فاوآیکن', 'واترمارک', 'Brand Playground', 'چاپ', 'EmailTemplates.cs']) {
    assert.ok(guide.includes(marker), `usage-guide.md is missing ${marker}`);
  }
  const index = readFileSync('docs/README.md', 'utf8');
  assert.ok(index.includes('brand/usage-guide.md'), 'docs/README.md must link the usage guide');
  for (const file of [
    'docs/brand/logo.md',
    'docs/brand/brand-book.md',
    'docs/brand/design-tokens.md',
    'docs/engineering/frontend-quality.md',
    'docs/roadmap/development-plan.md',
    'docs/dod/g1-readiness.md',
  ]) {
    assert.ok(readFileSync(file, 'utf8').includes('usage-guide.md'), `${file} must reference the usage guide`);
  }

  const uiSpec = readFileSync(`${web}/e2e/ui-components.spec.ts`, 'utf8');
  const themeSpec = readFileSync(`${web}/e2e/theme.spec.ts`, 'utf8');
  for (const source of [uiSpec, themeSpec]) {
    assert.ok(source.includes('data-brand-asset'), 'e2e must exercise the Brand Playground asset gallery');
  }
  assert.ok(uiSpec.includes('naturalWidth'), 'e2e must verify the gallery images actually load');
  assert.ok(themeSpec.includes("toHaveAttribute('width', '1200')"), 'e2e must verify the email header dimensions');
});
