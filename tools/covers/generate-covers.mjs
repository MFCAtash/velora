#!/usr/bin/env node
/**
 * Deterministic VELORA showcase generator.
 *
 * Captures the real bilingual product UI (MSW mock fixtures, local Vite server on
 * a dedicated port) and composes:
 *   docs/covers/velora-home-showcase.webp        top README home-page showcase
 *   docs/covers/pages/NN-slug.webp               one cover for every route/state (29)
 *   docs/covers/themes/NN-slug.webp              one poster for every palette (42)
 *   docs/covers/gallery/*.webp                   contact sheets for the README gallery
 *
 * Page, theme and gallery outputs are cleared before rendering. The curated
 * `velora-home-showcase.webp` hero composition is preserved when present; delete
 * it first to let the generator rebuild it from the live UI. All typography uses
 * the self-hosted Amiri, Cormorant Garamond and DM Sans files; theme data comes
 * from `themes.ts` and bilingual copy from `messages.ts`.
 */
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const webRoot = path.resolve(repoRoot, 'src', 'Clients', 'web');
const outRoot = path.resolve(repoRoot, 'docs', 'covers');
const pagesDir = path.join(outRoot, 'pages');
const themesDir = path.join(outRoot, 'themes');
const galleryDir = path.join(outRoot, 'gallery');

// Remove the entire previous cover set before generating the new one.
for (const dir of [pagesDir, themesDir, galleryDir]) rmSync(dir, { recursive: true, force: true });
for (const old of ['velora-hero-cover.webp', 'manifest.json']) {
  rmSync(path.join(outRoot, old), { force: true });
}
for (const dir of [outRoot, pagesDir, themesDir, galleryDir]) mkdirSync(dir, { recursive: true });

const requireFromWeb = createRequire(path.resolve(webRoot, 'package.json'));
const { chromium } = requireFromWeb('@playwright/test');
const sharp = requireFromWeb('sharp');

const COVER_PORT = Number(process.env.VELORA_COVER_PORT ?? 5190);
const BASE_URL = `http://127.0.0.1:${COVER_PORT}`;

// ---------- Source parsing ----------
const messagesSource = readFileSync(path.resolve(webRoot, 'src', 'i18n', 'messages.ts'), 'utf8');
const lineRe = /^\s*'([^']+)':\s*'((?:\\'|[^'])*)'\s*,?\s*$/;
function parseDictionary(startMarker, endMarker) {
  const start = messagesSource.indexOf(startMarker);
  const end = endMarker ? messagesSource.indexOf(endMarker, start) : messagesSource.length;
  const map = new Map();
  for (const line of messagesSource.slice(start, end).split(/\r?\n/)) {
    const match = line.match(lineRe);
    if (match) map.set(match[1], match[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
  }
  return map;
}
const fa = parseDictionary('export const fa = {', '} as const;');
const en = parseDictionary('export const en: Record<MessageKey, string> = {', null);
for (const [key] of en) if (!fa.has(key)) throw new Error(`Missing fa key ${key}`);

const themesSource = readFileSync(path.resolve(webRoot, 'src', 'theme', 'themes.ts'), 'utf8');
const themeIdsBlock = themesSource.match(/export const themeIds = \[([\s\S]*?)\] as const;/)?.[1] ?? '';
const themeIds = [...themeIdsBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const swatchBlock = themesSource.match(/export const themeSwatches:[\s\S]*?= \{([\s\S]*?)\n\};/)?.[1] ?? '';
const swatches = new Map();
for (const line of swatchBlock.split(/\r?\n/)) {
  const m = line.match(/^\s*'?([a-z0-9-]+)'?:\s*\{\s*core:\s*'([^']+)',\s*edge:\s*'([^']+)',\s*accent:\s*'([^']+)'\s*\}/);
  if (m) swatches.set(m[1], { core: m[2], edge: m[3], accent: m[4] });
}
for (const id of themeIds) if (!swatches.has(id)) throw new Error(`Missing swatch for ${id}`);

const themeLabels = themeIds.map((id) => ({
  id,
  en: en.get(`theme.${id}`) ?? id,
  fa: fa.get(`theme.${id}`) ?? id,
  ...swatches.get(id)
}));
const themeById = new Map(themeLabels.map((t, index) => [t.id, { ...t, index }]));

// ---------- Palette helpers ----------
function hexToRgb(hex) {
  const n = hex.replace('#', '');
  const full = n.length === 3 ? n.split('').map((c) => c + c).join('') : n;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function mix(a, b, amount) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const c = (x, y) => Math.round(x + (y - x) * amount).toString(16).padStart(2, '0');
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`;
}
function tile(id) {
  const t = themeById.get(id) ?? themeLabels[0];
  const dark = luminance(t.core) < 0.42;
  const ink = dark ? '#f7f2e7' : '#18140f';
  const muted = dark ? mix(ink, t.core, 0.38) : mix(ink, t.core, 0.36);
  const surface = dark ? mix(t.core, '#ffffff', 0.06) : mix(t.core, '#ffffff', 0.55);
  return { ...t, dark, ink, muted, surface, line: dark ? 'rgba(255,255,255,0.16)' : 'rgba(20,15,10,0.16)' };
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function markSvg(accent, size = 22) {
  const id = `mark-${String(accent).replace(/[^a-zA-Z0-9]/g, '')}-${size}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f6e7bb"/><stop offset="0.55" stop-color="${accent}"/><stop offset="1" stop-color="#6fc3ff"/>
      </linearGradient>
    </defs>
    <polygon points="24,3 43,13.5 43,34.5 24,45 5,34.5 5,13.5" fill="none" stroke="url(#${id})" stroke-width="1.8"/>
    <path d="M16 17 L24 34 L32 17" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

// ---------- Page catalogue ----------
// 28 routes + the checkout state of /cart = 29 page covers. Persian root routes
// are captured by default because Persian is the primary locale.
const pages = [
  { slug: 'home', route: '/', capture: '/', theme: 'obsidian', enTitle: 'VELORA', faTitle: 'ولورا' },
  { slug: 'catalog', route: '/catalog', capture: '/catalog', theme: 'zarrin-qalam', titleKey: 'catalogPage.title' },
  { slug: 'vehicle-detail', route: '/vehicles/:slug', capture: '/vehicles/bmw-m5-2026', theme: 'titanium', enTitle: 'Vehicle dossier', faTitle: 'پروندهٔ خودرو' },
  { slug: 'listing-detail', route: '/listings/:reference', capture: '/listings/lst_bmw-m5-g90-2026', theme: 'bronze', enTitle: 'Listing detail', faTitle: 'جزئیات آگهی' },
  { slug: 'compare', route: '/compare', capture: '/compare', theme: 'sapphire', titleKey: 'compare.title' },
  { slug: 'favorites', route: '/favorites', capture: '/favorites', theme: 'anar-yalda', enTitle: 'Favorites & saved cars', faTitle: 'علاقه‌مندی‌ها و خودروهای ذخیره‌شده' },
  { slug: 'garage', route: '/garage', capture: '/garage', theme: 'orosi-night', titleKey: 'garage.title', auth: true },
  { slug: 'alerts', route: '/alerts', capture: '/alerts', theme: 'ocean-abyss', titleKey: 'alerts.title', auth: true },
  { slug: 'orders', route: '/orders', capture: '/orders', theme: 'sahar-baran', titleKey: 'orders.track.title', auth: true },
  { slug: 'account', route: '/account', capture: '/account', theme: 'abnus-silver', titleKey: 'account.title', auth: true },
  { slug: 'payments', route: '/payments/:id', capture: '/payments/00000000-0000-0000-0000-0000000000cc', theme: 'emerald', titleKey: 'payments.title', auth: true },
  { slug: 'admin', route: '/admin', capture: '/admin', theme: 'carbon', titleKey: 'admin.title', auth: true },
  { slug: 'crm', route: '/crm', capture: '/crm', theme: 'indigo', titleKey: 'crm.title', auth: true },
  { slug: 'sales', route: '/sales', capture: '/sales', theme: 'monaco', titleKey: 'sales.title', auth: true },
  { slug: 'sell', route: '/sell', capture: '/sell', theme: 'copper', titleKey: 'seller.title' },
  { slug: 'articles', route: '/articles', capture: '/articles', theme: 'ivory-sand', titleKey: 'articles.title' },
  { slug: 'article-reader', route: '/articles/:slug', capture: '/articles/trim-comparison-guide', theme: 'pearl-daylight', enTitle: 'Editorial reader', faTitle: 'خوانندهٔ تحریریه' },
  { slug: 'offline', route: '/offline', capture: '/offline', theme: 'abyss', titleKey: 'offline.title' },
  { slug: 'about', route: '/about', capture: '/about', theme: 'celestial-gold', titleKey: 'aboutPage.title' },
  { slug: 'styleguide', route: '/styleguide', capture: '/styleguide', theme: 'prism-refract', titleKey: 'styleGuide.title' },
  { slug: 'cart', route: '/cart', capture: '/cart', theme: 'bordeaux', titleKey: 'cart.title', special: 'cart' },
  { slug: 'checkout', route: '/cart (checkout state)', capture: '/cart', theme: 'celestial-gold', enTitle: 'Checkout & purchase request', faTitle: 'ثبت درخواست خرید', special: 'checkout' },
  { slug: 'login', route: '/login', capture: '/login', theme: 'velvet', titleKey: 'auth.login.title' },
  { slug: 'register', route: '/register', capture: '/register', theme: 'sakura-noir', titleKey: 'auth.register.title' },
  { slug: 'verify-email', route: '/verify-email', capture: '/verify-email', theme: 'aurora', titleKey: 'auth.verify.title' },
  { slug: 'forgot-password', route: '/forgot-password', capture: '/forgot-password', theme: 'lunar-silver', titleKey: 'auth.forgot.title' },
  { slug: 'reset-password', route: '/reset-password', capture: '/reset-password?token=demo-reset-token', theme: 'amethyst', titleKey: 'auth.reset.title' },
  { slug: 'mfa', route: '/mfa', capture: '/mfa', theme: 'firouzeh-dawn', titleKey: 'auth.mfa.title', special: 'mfa' },
  { slug: 'not-found', route: '*', capture: '/does-not-exist', theme: 'rosso', enTitle: 'Page not found', faTitle: 'صفحه پیدا نشد' }
];

for (const page of pages) {
  if (!themeById.has(page.theme)) throw new Error(`Unknown theme ${page.theme} for ${page.slug}`);
}

function resolvePageCopy(page) {
  const titleEn = page.titleKey ? (en.get(page.titleKey) ?? page.enTitle) : page.enTitle;
  const titleFa = page.titleKey ? (fa.get(page.titleKey) ?? page.faTitle) : page.faTitle;
  return { titleEn: titleEn || page.enTitle || page.slug, titleFa: titleFa || page.faTitle || '' };
}

// ---------- Local Vite server ----------
async function serverAlive() {
  try {
    const response = await fetch(`${BASE_URL}/`, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ensureServer() {
  if (await serverAlive()) return null;
  const viteBin = path.join(webRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(viteBin)) throw new Error(`Vite binary not found at ${viteBin}; run pnpm install first.`);
  const child = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(COVER_PORT), '--strictPort'],
    {
      cwd: webRoot,
      env: { ...process.env, VITE_ENABLE_MOCKS: 'true' },
      stdio: 'ignore',
      windowsHide: true
    }
  );
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await serverAlive()) return child;
    if (child.exitCode !== null) throw new Error(`Vite exited early with code ${child.exitCode}`);
    await sleep(400);
  }
  stopServer(child);
  throw new Error('Timed out waiting for the local Vite server.');
}

function stopServer(child) {
  if (!child) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

// ---------- Real UI capture ----------
const THEME_COOKIES = (theme) => [
  { name: 'velora_theme', value: theme, url: BASE_URL },
  { name: 'velora_auto_theme', value: '0', url: BASE_URL },
  { name: 'velora_light', value: 'balanced', url: BASE_URL },
  { name: 'velora_finish', value: 'glass', url: BASE_URL },
  { name: 'velora_halo', value: 'off', url: BASE_URL },
  { name: 'velora_angle', value: '135', url: BASE_URL },
  {
    name: 'velora_experience',
    value: encodeURIComponent(
      JSON.stringify({
        preset: 'calm',
        calm: true,
        density: 'comfortable',
        updatedAt: 1_700_000_000_000,
        version: 1
      })
    ),
    url: BASE_URL
  }
];

async function makeContext(browser, theme, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: options.lightScheme ?? 'dark',
    reducedMotion: 'reduce',
    locale: 'fa-IR'
  });
  const cookies = THEME_COOKIES(theme);
  if (options.cinematic) {
    const light = cookies.find((cookie) => cookie.name === 'velora_light');
    if (light) light.value = 'cinematic';
  }
  if (options.auth) {
    cookies.push(
      { name: 'velora_mock_staff', value: '1', url: BASE_URL },
      { name: 'velora_mock_role', value: 'Admin', url: BASE_URL }
    );
  }
  await context.addCookies(cookies);
  return context;
}

async function waitForStablePage(page) {
  await page.waitForLoadState('load', { timeout: 30_000 }).catch(() => undefined);
  await page.waitForSelector('html[data-hydrated="true"]', { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
  await page.evaluate(async () => {
    const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await Promise.race([document.fonts.ready.then(() => undefined), timeout(3000)]);
    const pending = Array.from(document.images).filter((image) => !image.complete && image.loading !== 'lazy');
    await Promise.race([
      Promise.all(
        pending.map(
          (image) =>
            new Promise((resolve) => {
              image.addEventListener('load', () => resolve(), { once: true });
              image.addEventListener('error', () => resolve(), { once: true });
            })
        )
      ),
      timeout(5000)
    ]);
  });
  await page.addStyleTag({
    content:
      '.mock-badge{display:none!important}::-webkit-scrollbar{display:none!important}html{scrollbar-width:none!important}'
  });
  await page.evaluate(() => {
    const replacements = [
      ['Mock Staff', 'Mohammad Atash'],
      ['staff@velora.test', 'hello@velora.app'],
      ['Mock staff', 'Mohammad Atash']
    ];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      let value = node.nodeValue ?? '';
      for (const [from, to] of replacements) value = value.replaceAll(from, to);
      if (value !== node.nodeValue) node.nodeValue = value;
    }
    document.querySelectorAll('input, textarea').forEach((input) => {
      let value = input.value ?? '';
      for (const [from, to] of replacements) value = value.replaceAll(from, to);
      if (value !== input.value) input.value = value;
    });
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(650);
}

async function shotPng(page) {
  return Buffer.from(await page.screenshot({ type: 'png' }));
}

async function captureRegularPage(browser, pageDef) {
  const context = await makeContext(browser, pageDef.theme, { auth: pageDef.auth });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}${pageDef.capture}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await waitForStablePage(page);
    return await shotPng(page);
  } finally {
    await context.close();
  }
}

async function addFirstVehicleToCart(page) {
  await page.goto(`${BASE_URL}/vehicles/bmw-m5-2026`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await waitForStablePage(page);
  const add = page.locator('.detail-add');
  await add.waitFor({ state: 'visible', timeout: 20_000 });
  await add.click();
  await page.locator('.cart-drawer').waitFor({ state: 'visible', timeout: 20_000 });
  await page.locator('.cart-drawer-cta').click();
  await page.locator('.cart-page-line').first().waitFor({ state: 'visible', timeout: 20_000 });
  await waitForStablePage(page);
}

async function captureCartPage(browser, pageDef, checkout) {
  const context = await makeContext(browser, pageDef.theme, { auth: true });
  const page = await context.newPage();
  try {
    await addFirstVehicleToCart(page);
    if (checkout) {
      await page.locator('.cart-summary-cta').click();
      await page.locator('#cart-checkout-name').waitFor({ state: 'visible', timeout: 20_000 });
      await page.waitForTimeout(500);
    }
    await waitForStablePage(page);
    return await shotPng(page);
  } finally {
    await context.close();
  }
}

async function captureMfaPage(browser, pageDef) {
  const context = await makeContext(browser, pageDef.theme, {});
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await waitForStablePage(page);
    await page.locator('#login-email').fill('mfa@velora.test');
    await page.locator('#login-password').fill('DemoPassword123!@#');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/mfa$/, { timeout: 20_000 });
    await page.locator('#mfa-code').waitFor({ state: 'visible', timeout: 20_000 });
    await waitForStablePage(page);
    return await shotPng(page);
  } finally {
    await context.close();
  }
}

async function captureHome(browser, theme, options = {}) {
  const context = await makeContext(browser, theme, {
    cinematic: options.cinematic,
    auth: false,
    lightScheme: options.lightScheme
  });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await waitForStablePage(page);
    return await shotPng(page);
  } finally {
    await context.close();
  }
}

// ---------- Inline typography and composition styles ----------
const fontFiles = [
  ['Amiri', 'normal', '400', 'amiri-400-arabic.woff2', 'U+0600-06FF, U+0750-077F, U+0870-0891, U+08A0-08FF, U+200C-200E, U+2010-2011, U+FB50-FDFF, U+FE70-FEFC'],
  ['Amiri', 'normal', '700', 'amiri-700-arabic.woff2', 'U+0600-06FF, U+0750-077F, U+0870-0891, U+08A0-08FF, U+200C-200E, U+2010-2011, U+FB50-FDFF, U+FE70-FEFC'],
  ['Amiri', 'normal', '400', 'amiri-400-latin.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Amiri', 'normal', '700', 'amiri-700-latin.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '500', 'cormorant-garamond-latin-500-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'italic', '500', 'cormorant-garamond-latin-500-italic.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '600', 'cormorant-garamond-latin-600-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '700', 'cormorant-garamond-latin-700-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['DM Sans', 'normal', '100 1000', 'dm-sans-variable-latin.woff2', 'U+0000-00FF, U+2000-206F']
];
const fontCss = fontFiles
  .map(([family, style, weight, file, range]) => {
    const data = readFileSync(path.resolve(webRoot, 'public', 'fonts', file)).toString('base64');
    return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format('woff2');unicode-range:${range};}`;
  })
  .join('\n');

const baseCss = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#05070a}
#stage{position:relative}
.cover{position:relative;overflow:hidden;isolation:isolate;font-family:'DM Sans',sans-serif}
.cover::after{content:"";position:absolute;inset:15px;border:1px solid color-mix(in srgb,var(--accent) 26%,transparent);pointer-events:none;z-index:8}
.brand{display:inline-flex;align-items:center;gap:10px;font-family:'Cormorant Garamond',serif;font-weight:600;letter-spacing:.24em;color:#f7f0e1}

/* Page cover: real UI screenshot in a luxury browser frame */
.page-cover{width:1200px;height:840px;padding:22px 50px 0;color:#f7f0e1;
  background:
    radial-gradient(58% 46% at 88% -4%, color-mix(in srgb,var(--accent) 32%,transparent), transparent 70%),
    radial-gradient(42% 34% at 2% 102%, color-mix(in srgb,var(--accent) 16%,transparent), transparent 72%),
    linear-gradient(145deg,#07090d 0%, color-mix(in srgb,var(--core) 26%,#05070a) 48%, #05070a 100%);}
.page-cover::before{content:"";position:absolute;inset:0;z-index:0;opacity:.16;
  background-image:linear-gradient(color-mix(in srgb,var(--accent) 55%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--accent) 55%,transparent) 1px,transparent 1px);
  background-size:72px 72px;mask-image:radial-gradient(75% 65% at 50% 45%,#000 0%,transparent 78%)}
.pc-top{position:relative;z-index:3;display:flex;align-items:center;justify-content:space-between;height:38px}
.pc-top .brand{font-size:21px;color:#f7f0e1}
.pc-kicker{font-size:10px;letter-spacing:.26em;color:color-mix(in srgb,var(--accent) 80%,#fff 20%);font-weight:700}
.pc-brandline{font-size:9px;letter-spacing:.22em;color:rgba(247,240,225,.5)}
.pc-window{position:relative;z-index:3;margin-top:22px;width:1100px;border:1px solid color-mix(in srgb,var(--accent) 38%,rgba(255,255,255,.14));border-radius:13px;overflow:hidden;background:#0a0d12;
  box-shadow:0 34px 70px rgba(0,0,0,.62), 0 0 0 1px rgba(0,0,0,.4), 0 0 60px color-mix(in srgb,var(--accent) 14%,transparent);}
.pc-chrome{height:29px;display:flex;align-items:center;gap:12px;padding:0 13px;background:linear-gradient(180deg,#1a1e26,#101319);border-bottom:1px solid rgba(255,255,255,.08)}
.dots{display:flex;gap:5px;flex:0 0 auto}
.dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.22);display:block}
.dots i:first-child{background:color-mix(in srgb,var(--accent) 80%,#ff7b6b 20%)}
.pc-url{flex:1;text-align:center;font-size:9.5px;letter-spacing:.08em;color:rgba(247,240,225,.62);background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.07);border-radius:999px;padding:3px 12px;margin:0 60px}
.pc-live{font-size:8px;letter-spacing:.22em;color:color-mix(in srgb,var(--accent) 78%,#fff 22%);font-weight:700;flex:0 0 auto}
.pc-shot{width:1098px;height:686px;overflow:hidden;background:#080b10}
.pc-shot img{display:block;width:1098px;height:686px;object-fit:cover;object-position:top center}
.pc-foot{position:relative;z-index:3;margin-top:15px;display:flex;align-items:center;justify-content:space-between;gap:18px}
.pc-title{display:flex;align-items:baseline;gap:14px;min-width:0;flex:1;overflow:hidden}
.pc-title strong{flex:0 1 auto;min-width:0;font-family:'Cormorant Garamond',serif;font-weight:600;font-size:26px;line-height:1;letter-spacing:.005em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:600px}
.pc-title span{flex:0 1 auto;min-width:0;display:block;font-family:'Amiri',serif;font-weight:700;font-size:19px;line-height:1.2;color:color-mix(in srgb,var(--accent) 72%,#f7f0e1 28%);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:390px}
.pc-meta{display:flex;gap:14px;align-items:center;font-size:9px;letter-spacing:.16em;color:rgba(247,240,225,.54);white-space:nowrap;text-transform:uppercase}
.pc-meta b{color:color-mix(in srgb,var(--accent) 82%,#fff 18%);font-weight:700}

/* Home showcase: actual home page in an obsidian + gold editorial frame */
.hero-cover{width:1600px;height:1100px;padding:36px 70px 0;color:#f7f0e1;
  background:
    radial-gradient(46% 36% at 84% 0%, rgba(200,162,74,.24), transparent 68%),
    radial-gradient(40% 32% at 8% 100%, rgba(108,160,255,.10), transparent 72%),
    linear-gradient(145deg,#07090d 0%,#0a0d12 48%,#05070a 100%);}
.hero-cover::before{content:"";position:absolute;inset:0;z-index:0;opacity:.2;
  background-image:linear-gradient(rgba(200,162,74,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(200,162,74,.18) 1px,transparent 1px);
  background-size:88px 88px;mask-image:radial-gradient(72% 62% at 50% 42%,#000 0%,transparent 78%)}
.hero-cover::after{inset:20px;border-color:rgba(200,162,74,.30)}
.h-top{position:relative;z-index:4;display:flex;align-items:center;justify-content:space-between;height:50px}
.h-top .brand{font-size:34px;color:#f7f0e1}
.h-tag{font-family:'Amiri',serif;font-size:23px;color:#e6ca84;letter-spacing:.01em}
.h-meta{font-size:10px;letter-spacing:.25em;color:rgba(247,240,225,.58);font-weight:600}
.h-window{position:relative;z-index:3;margin-top:20px;width:1460px;border:1px solid rgba(200,162,74,.42);border-radius:15px;overflow:hidden;background:#0a0d12;
  box-shadow:0 42px 90px rgba(0,0,0,.7), 0 0 0 1px rgba(0,0,0,.42), 0 0 80px rgba(200,162,74,.12);}
.h-chrome{height:33px;display:flex;align-items:center;gap:14px;padding:0 16px;background:linear-gradient(180deg,#1b1f27,#101319);border-bottom:1px solid rgba(255,255,255,.08)}
.h-chrome .dots i{width:9px;height:9px}
.h-url{flex:1;text-align:center;font-size:10px;letter-spacing:.1em;color:rgba(247,240,225,.65);background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.07);border-radius:999px;padding:4px 16px;margin:0 120px}
.h-live{font-size:9px;letter-spacing:.24em;color:#e6ca84;font-weight:700}
.h-shot{width:1458px;height:911px;overflow:hidden;background:#080b10}
.h-shot img{display:block;width:1458px;height:911px;object-fit:cover;object-position:top center}
.h-foot{position:relative;z-index:4;margin-top:16px;display:flex;justify-content:space-between;align-items:center;font-size:9.5px;letter-spacing:.22em;color:rgba(247,240,225,.55)}
.h-foot b{color:#e6ca84;font-weight:700}

/* Theme poster: real theme applied to the home page */
.theme-cover{width:800px;height:1000px;padding:36px 42px 28px;color:var(--ink);
  background:
    radial-gradient(92% 56% at 84% 2%, color-mix(in srgb,var(--accent) 32%,transparent), transparent 68%),
    linear-gradient(150deg,var(--edge) 0%,var(--core) 52%,color-mix(in srgb,var(--edge) 78%,#000 22%) 100%);}
.theme-cover::after{inset:14px;border-color:color-mix(in srgb,var(--accent) 30%,transparent)}
.theme-cover::before{content:"";position:absolute;inset:0;z-index:0;opacity:var(--pattern-opacity,.14);
  background-image:linear-gradient(color-mix(in srgb,var(--accent) 60%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--accent) 60%,transparent) 1px,transparent 1px);
  background-size:52px 52px;mask-image:radial-gradient(80% 70% at 50% 40%,#000 0%,transparent 80%)}
.t-top{position:relative;z-index:3;display:flex;align-items:center;justify-content:space-between}
.t-top .brand{font-size:23px;color:var(--ink)}
.t-top .brand svg{filter:saturate(1.1)}
.t-index{font-size:10px;letter-spacing:.24em;color:var(--accent);font-weight:700}
.t-copy{position:relative;z-index:3;margin-top:46px}
.t-kicker{font-size:10px;letter-spacing:.24em;color:var(--accent);font-weight:700;text-transform:uppercase}
.t-en{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:66px;line-height:.94;letter-spacing:-.012em;margin-top:15px;color:var(--ink);max-width:700px;text-wrap:balance}
.t-fa{font-family:'Amiri',serif;font-weight:700;font-size:38px;line-height:1.35;margin-top:10px;color:var(--ink)}
.t-swatches{display:flex;gap:8px;margin-top:18px}
.t-swatches i{width:52px;height:8px;border-radius:999px;border:1px solid var(--line);display:block}
.t-hex{font-size:9px;letter-spacing:.16em;color:var(--muted);margin-top:9px}
.t-window{position:absolute;z-index:3;left:42px;top:394px;width:716px;border:1px solid color-mix(in srgb,var(--accent) 34%,var(--line));border-radius:12px;overflow:hidden;background:var(--edge);
  box-shadow:0 28px 52px rgba(0,0,0,${'.38'}), 0 0 0 1px color-mix(in srgb,var(--accent) 12%,transparent);}
.t-chrome{height:27px;display:flex;align-items:center;gap:10px;padding:0 12px;background:color-mix(in srgb,var(--edge) 88%,var(--ink) 12%);border-bottom:1px solid var(--line)}
.t-chrome .dots i{width:7px;height:7px}
.t-url{flex:1;text-align:center;font-size:8.5px;letter-spacing:.1em;color:var(--muted);background:color-mix(in srgb,var(--core) 65%,transparent);border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin:0 34px}
.t-live{font-size:7.5px;letter-spacing:.2em;color:var(--accent);font-weight:700}
.t-shot{width:714px;height:446px;overflow:hidden;background:var(--core)}
.t-shot img{display:block;width:714px;height:446px;object-fit:cover;object-position:top center}
.t-foot{position:absolute;z-index:4;left:42px;right:42px;bottom:28px;display:flex;justify-content:space-between;align-items:center;padding-top:13px;border-top:1px solid var(--line);font-size:8.5px;letter-spacing:.2em;color:var(--muted)}
.t-foot b{color:var(--accent);font-weight:700}

/* Contact sheets */
.sheet img{display:block}
`;

const pageCoverHtml = (pageDef, index, total, screenshot) => {
  const p = tile(pageDef.theme);
  const copy = resolvePageCopy(pageDef);
  const number = String(index + 1).padStart(2, '0');
  const themeName = themeById.get(pageDef.theme)?.en ?? pageDef.theme;
  return `<div class="cover page-cover" style="--core:${p.core};--edge:${p.edge};--accent:${p.accent}">
    <header class="pc-top">
      <span class="brand">${markSvg(p.accent, 20)} VELORA</span>
      <span class="pc-kicker">PAGE ${number} / ${String(total).padStart(2, '0')} · ${esc(themeName.toUpperCase())}</span>
      <span class="pc-brandline">PERSIAN-FIRST · ENGLISH-SECOND · 42 THEMES</span>
    </header>
    <div class="pc-window">
      <div class="pc-chrome">
        <span class="dots"><i></i><i></i><i></i></span>
        <span class="pc-url">velora.app${esc(pageDef.route === '*' ? '/404' : pageDef.route.split(' ')[0])}</span>
        <span class="pc-live">LIVE UI</span>
      </div>
      <div class="pc-shot"><img src="data:image/png;base64,${screenshot.toString('base64')}" alt=""></div>
    </div>
    <footer class="pc-foot">
      <div class="pc-title"><strong>${esc(copy.titleEn)}</strong><span dir="rtl">${esc(copy.titleFa)}</span></div>
      <div class="pc-meta"><span><b>${esc(pageDef.route.replace(' (checkout state)', ' · checkout'))}</b></span><span>${esc(themeName)}</span></div>
    </footer>
  </div>`;
};

const themePosterHtml = (t, screenshot) => {
  const p = tile(t.id);
  const index = themeById.get(t.id).index;
  const number = String(index + 1).padStart(2, '0');
  return `<div class="cover theme-cover" style="--core:${p.core};--edge:${p.edge};--accent:${p.accent};--ink:${p.ink};--muted:${p.muted};--line:${p.line};--pattern-opacity:${p.dark ? 0.15 : 0.11}">
    <header class="t-top">
      <span class="brand">${markSvg(p.accent, 21)} VELORA</span>
      <span class="t-index">THEME ${number} / ${String(themeLabels.length).padStart(2, '0')}</span>
    </header>
    <div class="t-copy">
      <div class="t-kicker">${p.dark ? 'DARK PALETTE' : 'LIGHT PALETTE'} · ${esc(t.id)}</div>
      <div class="t-en">${esc(t.en)}</div>
      <div class="t-fa" dir="rtl">${esc(t.fa)}</div>
      <div class="t-swatches"><i style="background:${p.core}"></i><i style="background:${p.edge}"></i><i style="background:${p.accent}"></i><i style="background:${p.ink}"></i></div>
      <div class="t-hex">${p.core.toUpperCase()} · ${p.edge.toUpperCase()} · ${p.accent.toUpperCase()}</div>
    </div>
    <div class="t-window">
      <div class="t-chrome">
        <span class="dots"><i></i><i></i><i></i></span>
        <span class="t-url">velora.app / · ${esc(t.id)}</span>
        <span class="t-live">LIVE</span>
      </div>
      <div class="t-shot"><img src="data:image/png;base64,${screenshot.toString('base64')}" alt=""></div>
    </div>
    <footer class="t-foot"><span>VELORA THEME STUDIO · 42 CURATED PALETTES</span><b>${esc(t.id)}</b></footer>
  </div>`;
};

const homeShowcaseHtml = (screenshot) => `<div class="cover hero-cover" style="--accent:#c8a24a;--core:#0b0e14;--edge:#07090d">
  <header class="h-top">
    <span class="brand">${markSvg('#c8a24a', 28)} VELORA</span>
    <span class="h-tag" dir="rtl">ماشین، انتخاب مطمئن</span>
    <span class="h-meta">PERSIAN-FIRST · ENGLISH-SECOND · 42 THEMES</span>
  </header>
  <div class="h-window">
    <div class="h-chrome">
      <span class="dots"><i></i><i></i><i></i></span>
      <span class="h-url">velora.app / — صفحهٔ اصلی · Persian RTL home</span>
      <span class="h-live">HOME · LIVE UI</span>
    </div>
    <div class="h-shot"><img src="data:image/png;base64,${screenshot.toString('base64')}" alt=""></div>
  </div>
  <footer class="h-foot"><span><b>VELORA</b> · PREMIUM AUTOMOTIVE PLATFORM</span><span>HOME PAGE · 29 PAGE COVERS · 42 THEME POSTERS</span></footer>
</div>`;

const contactSheetHtml = (items, columns, cellW, cellH, title, subtitle) => `<div class="sheet" style="width:${columns * cellW + (columns + 1) * 18}px;padding:26px 18px 30px;background:#080a0e;color:#f4ead4;font-family:'DM Sans',sans-serif">
  <div style="display:flex;justify-content:space-between;align-items:baseline;padding:0 4px 18px">
    <div><div style="font-family:'Cormorant Garamond',serif;font-size:34px;line-height:1;letter-spacing:.02em">${esc(title)}</div><div style="color:#9aa6b8;font-size:12px;margin-top:6px;letter-spacing:.12em;text-transform:uppercase">${esc(subtitle)}</div></div>
    <div style="font-size:11px;color:#c8a24a;letter-spacing:.24em">VELORA · LIVE UI GALLERY</div>
  </div>
  <div style="display:grid;grid-template-columns:repeat(${columns},${cellW}px);gap:18px">
    ${items
      .map(
        (item) =>
          `<figure style="margin:0;position:relative;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:#0d1118"><img src="data:image/webp;base64,${item.data.toString('base64')}" style="display:block;width:${cellW}px;height:${cellH}px;object-fit:cover"/><figcaption style="position:absolute;left:10px;bottom:8px;font-size:10px;letter-spacing:.08em;color:#fff;text-shadow:0 1px 6px #000;background:rgba(0,0,0,.5);padding:3px 7px;border-radius:999px">${esc(item.label)}</figcaption></figure>`
      )
      .join('')}
  </div>
</div>`;

// ---------- Render pipeline ----------
async function main() {
  const server = await ensureServer();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}\n${baseCss}</style></head><body><div id="stage"></div></body></html>`
    );
    await page.evaluate(() => document.fonts.ready);

    const render = async (html, selector, width, height, outFile, quality = 86) => {
      await page.setViewportSize({ width, height });
      await page.evaluate((markup) => {
        document.getElementById('stage').innerHTML = markup;
        return Promise.all(
          Array.from(document.images).map((image) =>
            image.decode ? image.decode().catch(() => undefined) : undefined
          )
        );
      }, html);
      await page.evaluate(() => document.fonts.ready);
      const handle = page.locator(selector).first();
      const png = await handle.screenshot({ type: 'png' });
      const webp = await sharp(png).webp({ quality, effort: 5 }).toBuffer();
      if (outFile) writeFileSync(outFile, webp);
      return webp;
    };

    console.log('Capturing real product pages...');
    const pageScreens = new Map();
    for (const pageDef of pages) {
      console.log(`  capture ${pageDef.slug}`);
      let screenshot;
      if (pageDef.special === 'cart') screenshot = await captureCartPage(browser, pageDef, false);
      else if (pageDef.special === 'checkout') screenshot = await captureCartPage(browser, pageDef, true);
      else if (pageDef.special === 'mfa') screenshot = await captureMfaPage(browser, pageDef);
      else screenshot = await captureRegularPage(browser, pageDef);
      pageScreens.set(pageDef.slug, screenshot);
    }

    const heroPath = path.join(outRoot, 'velora-home-showcase.webp');
    if (existsSync(heroPath)) {
      console.log('Preserving curated top showcase image...');
    } else {
      console.log('Capturing home page for the top showcase...');
      const homeScreenshot = await captureHome(browser, 'obsidian', { cinematic: true });
      await render(homeShowcaseHtml(homeScreenshot), '.hero-cover', 1600, 1100, heroPath, 90);
    }

    console.log('Composing page covers...');
    const pageResults = [];
    for (let i = 0; i < pages.length; i += 1) {
      const pageDef = pages[i];
      const filename = `${String(i + 1).padStart(2, '0')}-${pageDef.slug}.webp`;
      const copy = resolvePageCopy(pageDef);
      const buffer = await render(
        pageCoverHtml(pageDef, i, pages.length, pageScreens.get(pageDef.slug)),
        '.page-cover',
        1200,
        840,
        path.join(pagesDir, filename),
        86
      );
      pageResults.push({
        ...pageDef,
        filename,
        copy,
        data: buffer,
        label: `${String(i + 1).padStart(2, '0')} · ${copy.titleEn}`
      });
      console.log(`  ${filename}`);
    }

    console.log('Capturing all 42 theme home pages and composing posters...');
    const themeResults = [];
    for (const t of themeLabels) {
      const index = themeById.get(t.id).index;
      const filename = `${String(index + 1).padStart(2, '0')}-${t.id}.webp`;
      const screenshot = await captureHome(browser, t.id);
      const buffer = await render(
        themePosterHtml({ ...t, index }, screenshot),
        '.theme-cover',
        800,
        1000,
        path.join(themesDir, filename),
        85
      );
      themeResults.push({
        id: t.id,
        filename,
        label: `${String(index + 1).padStart(2, '0')} · ${t.en}`,
        data: buffer
      });
      console.log(`  ${filename}`);
    }

    console.log('Composing gallery contact sheets...');
    const pageCols = 4;
    const pageCellW = 350;
    const pageCellH = 245;
    const pageRows = Math.ceil(pageResults.length / pageCols);
    await render(
      contactSheetHtml(
        pageResults,
        pageCols,
        pageCellW,
        pageCellH,
        'Pages & journeys',
        `${pageResults.length} live UI covers · every route plus checkout`
      ),
      '.sheet',
      pageCols * pageCellW + (pageCols + 1) * 18 + 36,
      110 + pageRows * pageCellH + (pageRows - 1) * 18 + 60,
      path.join(galleryDir, 'pages-overview.webp'),
      86
    );
    const themeSheets = [themeResults.slice(0, 16), themeResults.slice(16, 32), themeResults.slice(32)];
    for (let i = 0; i < themeSheets.length; i += 1) {
      const items = themeSheets[i];
      const first = String((i === 0 ? 0 : i === 1 ? 16 : 32) + 1).padStart(2, '0');
      const last = String((i === 0 ? 16 : i === 1 ? 32 : 42)).padStart(2, '0');
      const rows = Math.ceil(items.length / 4);
      await render(
        contactSheetHtml(
          items,
          4,
          300,
          375,
          `Theme collection ${i + 1}`,
          `42 curated palettes · ${first}–${last}`
        ),
        '.sheet',
        4 * 300 + 5 * 18 + 36,
        110 + rows * 375 + (rows - 1) * 18 + 60,
        path.join(galleryDir, `themes-overview-${i + 1}.webp`),
        85
      );
    }

    const manifest = {
      generatedBy: 'tools/covers/generate-covers.mjs',
      hero: 'docs/covers/velora-home-showcase.webp',
      pages: pageResults.map((p) => ({
        slug: p.slug,
        route: p.route,
        theme: p.theme,
        file: `docs/covers/pages/${p.filename}`,
        en: p.copy.titleEn,
        fa: p.copy.titleFa
      })),
      themes: themeResults.map((t, i) => ({
        id: t.id,
        index: i + 1,
        file: `docs/covers/themes/${t.filename}`,
        en: themeLabels[i].en,
        fa: themeLabels[i].fa,
        dark: tile(t.id).dark
      })),
      gallery: ['pages-overview.webp', 'themes-overview-1.webp', 'themes-overview-2.webp', 'themes-overview-3.webp'].map(
        (file) => `docs/covers/gallery/${file}`
      )
    };
    writeFileSync(path.join(outRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Done: ${pages.length} page covers, ${themeLabels.length} theme posters, 4 gallery sheets.`);
  } finally {
    await browser.close();
    stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
