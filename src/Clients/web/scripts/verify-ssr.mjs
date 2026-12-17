#!/usr/bin/env node
/**
 * Browser verification for the prerendered bilingual build (ADR-003).
 * Requires `pnpm --dir src/Clients/web run preview:ssg` (port 4173) and the API.
 * Checks hydration without console errors, server head retained after hydration, bilingual
 * RTL/LTR routes (`/` fa and `/en` en), client-side navigation and language-switch head
 * updates, and saves screenshots + a JSON summary.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '..');
const repo = resolve(web, '../../..');
const resultsDir = resolve(repo, 'docs/poc/results');
const baseUrl = (process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/+$/, '');
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath = existsSync(chromePath) ? chromePath : undefined;
const siteOrigin = 'https://velora.example';

mkdirSync(resultsDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const summary = {
  baseUrl,
  generatedAt: new Date().toISOString(),
  pages: [],
  navigation: {},
  navigationLtr: {},
  languageSwitch: {},
  legacyLang: {},
  failures: []
};

function fail(message) {
  summary.failures.push(message);
  console.error(`FAIL ${message}`);
}

async function readPageState(page) {
  return page.evaluate(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
    title: document.title,
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((el) => ({
      lang: el.getAttribute('hreflang'),
      href: el.getAttribute('href')
    })),
    jsonLdIds: [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) => el.id),
    jsonLdCount: document.querySelectorAll('script[type="application/ld+json"]').length,
    hasPayload: Boolean(window.__VELORA_DATA__),
    mainText: (document.querySelector('main')?.textContent ?? '').slice(0, 200)
  }));
}

function expectedAlternatesFor(path) {
  const logical = path === '/en' ? '/' : path.startsWith('/en/') ? path.slice(3) : path;
  const faUrl = `${siteOrigin}${logical === '/' ? '/' : logical}`;
  const enUrl = `${siteOrigin}${logical === '/' ? '/en' : `/en${logical}`}`;
  return { fa: faUrl, en: enUrl, 'x-default': faUrl };
}

function checkAlternates(state, path, label) {
  if (state.alternates.length !== 3) {
    fail(`${label}: expected 3 hreflang links, found ${state.alternates.length}`);
    return;
  }
  const expected = expectedAlternatesFor(path);
  for (const alternate of state.alternates) {
    if (alternate.href !== expected[alternate.lang]) {
      fail(`${label}: hreflang ${alternate.lang} points to ${alternate.href} (expected ${expected[alternate.lang]})`);
    }
    if (alternate.href?.includes('?lang=')) fail(`${label}: hreflang ${alternate.lang} still uses ?lang=`);
  }
}

const pages = [
  {
    name: 'home-rtl',
    path: '/',
    lang: 'fa',
    dir: 'rtl',
    expectTitle: 'VELORA — خودروی ممتاز، انتخاب مطمئن',
    expectH1Includes: 'خودروی بعدی',
    expectCanonical: `${siteOrigin}/`
  },
  {
    name: 'catalog-rtl',
    path: '/catalog',
    lang: 'fa',
    dir: 'rtl',
    expectTitle: 'کاتالوگ برندها | VELORA',
    expectH1Includes: 'برندها',
    expectCanonical: `${siteOrigin}/catalog`
  },
  {
    name: 'about-rtl',
    path: '/about',
    lang: 'fa',
    dir: 'rtl',
    expectTitle: 'دربارهٔ VELORA',
    expectH1Includes: 'خودرو',
    expectCanonical: `${siteOrigin}/about`
  },
  {
    name: 'vehicle-rtl',
    path: '/vehicles/bmw-m5-g90-2026',
    lang: 'fa',
    dir: 'rtl',
    expectTitle: 'BMW M5 | VELORA',
    expectH1Includes: 'M5',
    expectCanonical: `${siteOrigin}/vehicles/bmw-m5-g90-2026`,
    expectJsonLdIds: ['vehicle-jsonld', 'vehicle-breadcrumb-jsonld'],
    forbidRequests: [
      '/api/v1/catalog/vehicles/by-slug/',
      '/api/v1/catalog/vehicles/bmw-m5-g90-2026'
    ]
  },
  {
    name: 'listing-rtl',
    path: '/listings/lst_bmw-m5-g90-2026',
    lang: 'fa',
    dir: 'rtl',
    expectTitle: 'BMW M5 — lst_bmw-m5-g90-2026 | VELORA',
    expectH1Includes: 'BMW M5',
    expectCanonical: `${siteOrigin}/listings/lst_bmw-m5-g90-2026`,
    expectJsonLdIds: ['listing-jsonld', 'listing-breadcrumb-jsonld'],
    // Prerendered data must feed the page: no client refetch of the listing/vehicle/price index.
    forbidRequests: [
      '/api/v1/commerce/listings/by-reference/',
      '/api/v1/commerce/listings/?',
      '/api/v1/catalog/vehicles/by-slug/',
      '/api/v1/catalog/vehicles/bmw-m5-g90-2026'
    ]
  },
  {
    name: 'home-ltr',
    path: '/en',
    lang: 'en',
    dir: 'ltr',
    expectTitle: 'VELORA — luxury cars, chosen with confidence',
    expectH1Includes: 'Choose your next car',
    expectCanonical: `${siteOrigin}/en`
  },
  {
    name: 'catalog-ltr',
    path: '/en/catalog',
    lang: 'en',
    dir: 'ltr',
    expectTitle: 'Brand catalog | VELORA',
    expectH1Includes: 'Every brand',
    expectCanonical: `${siteOrigin}/en/catalog`
  },
  {
    name: 'about-ltr',
    path: '/en/about',
    lang: 'en',
    dir: 'ltr',
    expectTitle: 'About VELORA',
    expectH1Includes: 'Cars',
    expectCanonical: `${siteOrigin}/en/about`
  },
  {
    name: 'vehicle-ltr',
    path: '/en/vehicles/bmw-m5-g90-2026',
    lang: 'en',
    dir: 'ltr',
    expectTitle: 'BMW M5 | VELORA',
    expectH1Includes: 'M5',
    expectCanonical: `${siteOrigin}/en/vehicles/bmw-m5-g90-2026`,
    expectJsonLdIds: ['vehicle-jsonld', 'vehicle-breadcrumb-jsonld'],
    forbidRequests: [
      '/api/v1/catalog/vehicles/by-slug/',
      '/api/v1/catalog/vehicles/bmw-m5-g90-2026'
    ]
  },
  {
    name: 'listing-ltr',
    path: '/en/listings/lst_bmw-m5-g90-2026',
    lang: 'en',
    dir: 'ltr',
    expectTitle: 'BMW M5 — lst_bmw-m5-g90-2026 | VELORA',
    expectH1Includes: 'BMW M5',
    expectCanonical: `${siteOrigin}/en/listings/lst_bmw-m5-g90-2026`,
    expectJsonLdIds: ['listing-jsonld', 'listing-breadcrumb-jsonld'],
    forbidRequests: [
      '/api/v1/commerce/listings/by-reference/',
      '/api/v1/commerce/listings/?',
      '/api/v1/catalog/vehicles/by-slug/',
      '/api/v1/catalog/vehicles/bmw-m5-g90-2026'
    ]
  }
];

for (const entry of pages) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  const requests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin === baseUrl) requests.push(url.pathname + url.search);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push({ status: res.status(), url: res.url() });
  });

  const response = await page.goto(`${baseUrl}${entry.path}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('h1');
  // Hydration is scheduled after the largest paint (`main.tsx`); wait for it to finish so
  // the checks and the screenshot cover the hydrated page.
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, { timeout: 15000 });
  const state = await readPageState(page);
  // Network 401/404 responses are logged by the browser as console errors too; hydration
  // correctness is judged on real script errors, while failed requests are reported separately.
  const hydrationErrors = consoleErrors.filter((text) => !text.startsWith('Failed to load resource'));

  if (!response || response.status() !== 200) fail(`${entry.name}: HTTP status ${response?.status()}`);
  if (state.title !== entry.expectTitle) fail(`${entry.name}: title ${JSON.stringify(state.title)}`);
  if (!state.h1?.includes(entry.expectH1Includes)) fail(`${entry.name}: h1 ${JSON.stringify(state.h1)}`);
  if (state.lang !== entry.lang || state.dir !== entry.dir) {
    fail(`${entry.name}: html lang/dir ${state.lang}/${state.dir} (expected ${entry.lang}/${entry.dir})`);
  }
  if (!state.hasPayload) fail(`${entry.name}: hydration payload missing`);
  if (state.canonical !== entry.expectCanonical) {
    fail(`${entry.name}: canonical ${state.canonical} (expected ${entry.expectCanonical})`);
  }
  checkAlternates(state, entry.path, entry.name);
  for (const id of entry.expectJsonLdIds ?? []) {
    if (!state.jsonLdIds.includes(id)) fail(`${entry.name}: JSON-LD ${id} missing after hydration`);
  }
  for (const pattern of entry.forbidRequests ?? []) {
    const hit = requests.find((url) => url.startsWith(pattern));
    if (hit) fail(`${entry.name}: unexpected client fetch ${hit} (prerendered data was not used)`);
  }
  if (hydrationErrors.length > 0) fail(`${entry.name}: script errors: ${hydrationErrors.join(' | ')}`);

  await page.screenshot({ path: resolve(resultsDir, `ssr-${entry.name}.png`) });
  summary.pages.push({ ...entry, status: response?.status(), state, consoleErrors, failedRequests, requests });
  console.log(
    `${entry.name}: title=${state.title} | h1=${state.h1} | lang=${state.lang}/${state.dir} | jsonLd=${state.jsonLdCount} | scriptErrors=${hydrationErrors.length} | failedRequests=${failedRequests.map((r) => r.status).join(',') || 'none'}`,
  );
  await context.close();
}

// Client-side navigation from the prerendered Persian home to a vehicle: head must be updated by JS.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push({ status: res.status(), url: res.url() });
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, { timeout: 15000 });
  // A marker on `window` survives client-side navigation but not a full document load.
  await page.evaluate(() => {
    window.__veloraSpa = true;
  });
  await page.locator('a[href="/vehicles/bmw-m5-g90-2026"]').first().click();
  await page.waitForSelector('h1.detail-title');
  await page.waitForFunction(() => document.getElementById('vehicle-jsonld') !== null);
  const stayedInSpa = await page.evaluate(() => window.__veloraSpa === true);
  const state = await readPageState(page);
  const scriptErrors = consoleErrors.filter((text) => !text.startsWith('Failed to load resource'));
  if (!stayedInSpa) fail('spa navigation: page reloaded instead of navigating on the client');
  if (state.title !== 'BMW M5 | VELORA') fail(`spa navigation: title ${JSON.stringify(state.title)}`);
  if (state.canonical !== `${siteOrigin}/vehicles/bmw-m5-g90-2026`) {
    fail(`spa navigation: canonical ${state.canonical}`);
  }
  if (state.lang !== 'fa' || state.dir !== 'rtl') fail(`spa navigation: lang/dir ${state.lang}/${state.dir}`);
  checkAlternates(state, '/vehicles/bmw-m5-g90-2026', 'spa navigation');
  if (!state.jsonLdIds.includes('vehicle-jsonld') || !state.jsonLdIds.includes('vehicle-breadcrumb-jsonld')) {
    fail(`spa navigation: JSON-LD ids ${state.jsonLdIds.join(',')}`);
  }
  if (scriptErrors.length > 0) fail(`spa navigation: script errors: ${scriptErrors.join(' | ')}`);
  summary.navigation = { ...state, consoleErrors, failedRequests };
  console.log(`spa navigation: title=${state.title} | canonical=${state.canonical} | jsonLd=${state.jsonLdCount}`);
  await context.close();
}

// Client-side navigation within English (/en -> /en/vehicles/...): head/canonical stay under /en.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push({ status: res.status(), url: res.url() });
  });

  await page.goto(`${baseUrl}/en`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, { timeout: 15000 });
  await page.evaluate(() => {
    window.__veloraSpa = true;
  });
  await page.locator('a[href="/en/vehicles/bmw-m5-g90-2026"]').first().click();
  await page.waitForSelector('h1.detail-title');
  await page.waitForFunction(
    (expected) => document.querySelector('link[rel="canonical"]')?.getAttribute('href') === expected,
    `${siteOrigin}/en/vehicles/bmw-m5-g90-2026`,
    { timeout: 15000 },
  );
  const stayedInSpa = await page.evaluate(() => window.__veloraSpa === true);
  const state = await readPageState(page);
  const scriptErrors = consoleErrors.filter((text) => !text.startsWith('Failed to load resource'));
  if (!stayedInSpa) fail('spa navigation (en): page reloaded instead of navigating on the client');
  if (state.pathname !== '/en/vehicles/bmw-m5-g90-2026') fail(`spa navigation (en): path ${state.pathname}`);
  if (state.title !== 'BMW M5 | VELORA') fail(`spa navigation (en): title ${JSON.stringify(state.title)}`);
  if (state.canonical !== `${siteOrigin}/en/vehicles/bmw-m5-g90-2026`) {
    fail(`spa navigation (en): canonical ${state.canonical}`);
  }
  if (state.lang !== 'en' || state.dir !== 'ltr') fail(`spa navigation (en): lang/dir ${state.lang}/${state.dir}`);
  checkAlternates(state, '/en/vehicles/bmw-m5-g90-2026', 'spa navigation (en)');
  if (!state.jsonLdIds.includes('vehicle-jsonld') || !state.jsonLdIds.includes('vehicle-breadcrumb-jsonld')) {
    fail(`spa navigation (en): JSON-LD ids ${state.jsonLdIds.join(',')}`);
  }
  if (scriptErrors.length > 0) fail(`spa navigation (en): script errors: ${scriptErrors.join(' | ')}`);
  await page.screenshot({ path: resolve(resultsDir, 'ssr-vehicle-ltr-spa.png') });
  summary.navigationLtr = { ...state, consoleErrors, failedRequests };
  console.log(`spa navigation (en): title=${state.title} | canonical=${state.canonical} | jsonLd=${state.jsonLdCount}`);
  await context.close();
}

// Language switch stays in the SPA and swaps route prefix, direction and head for the same page.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

  await page.goto(`${baseUrl}/about`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, { timeout: 15000 });
  await page.evaluate(() => {
    window.__veloraSpa = true;
  });
  await page.locator('.lang-switch button').nth(1).click();
  await page.waitForFunction(
    () => window.location.pathname === '/en/about' && document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr',
    null,
    { timeout: 15000 },
  );
  const stayedInSpa = await page.evaluate(() => window.__veloraSpa === true);
  const enState = await readPageState(page);
  const scriptErrors = consoleErrors.filter((text) => !text.startsWith('Failed to load resource'));
  if (!stayedInSpa) fail('language switch: page reloaded instead of switching on the client');
  if (enState.title !== 'About VELORA' || !enState.h1?.includes('Cars')) {
    fail(`language switch (en): title/h1 ${JSON.stringify(enState.title)} / ${JSON.stringify(enState.h1)}`);
  }
  if (enState.canonical !== `${siteOrigin}/en/about`) fail(`language switch (en): canonical ${enState.canonical}`);
  checkAlternates(enState, '/about', 'language switch (en)');
  if (scriptErrors.length > 0) fail(`language switch (en): script errors: ${scriptErrors.join(' | ')}`);
  await page.screenshot({ path: resolve(resultsDir, 'ssr-language-switch-en.png') });

  await page.locator('.lang-switch button').nth(0).click();
  await page.waitForFunction(
    () => window.location.pathname === '/about' && document.documentElement.lang === 'fa' && document.documentElement.dir === 'rtl',
    null,
    { timeout: 15000 },
  );
  const faState = await readPageState(page);
  if (faState.canonical !== `${siteOrigin}/about`) fail(`language switch (fa): canonical ${faState.canonical}`);
  if (faState.title !== 'دربارهٔ VELORA') fail(`language switch (fa): title ${JSON.stringify(faState.title)}`);
  checkAlternates(faState, '/about', 'language switch (fa)');
  summary.languageSwitch = { en: enState, fa: faState, consoleErrors };
  console.log(`language switch: /about -> /en/about -> /about | canonical=${faState.canonical}`);
  await context.close();
}

// Legacy `?lang=en` normalizes to the canonical `/en` route after hydration.
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

  await page.goto(`${baseUrl}/?lang=en`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', null, { timeout: 15000 });
  await page.waitForFunction(
    () => window.location.pathname === '/en' && window.location.search === '' && document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr',
    null,
    { timeout: 15000 },
  );
  const state = await readPageState(page);
  const scriptErrors = consoleErrors.filter((text) => !text.startsWith('Failed to load resource'));
  if (!state.h1?.toLowerCase().includes('next')) fail(`legacy ?lang=en: h1 ${JSON.stringify(state.h1)}`);
  if (state.canonical !== `${siteOrigin}/en`) fail(`legacy ?lang=en: canonical ${state.canonical}`);
  checkAlternates(state, '/en', 'legacy ?lang=en');
  if (scriptErrors.length > 0) fail(`legacy ?lang=en: script errors: ${scriptErrors.join(' | ')}`);
  summary.legacyLang = { ...state, consoleErrors };
  console.log(`legacy ?lang=en: url=${state.pathname}${state.search} | lang=${state.lang}/${state.dir} | h1=${state.h1}`);
  await context.close();
}

await browser.close();
writeFileSync(resolve(resultsDir, 'ssr-verify.json'), `${JSON.stringify(summary, null, 2)}\n`);

if (summary.failures.length > 0) {
  console.error(`verify-ssr: FAIL (${summary.failures.length})`);
  process.exit(1);
}
console.log('verify-ssr: OK');
