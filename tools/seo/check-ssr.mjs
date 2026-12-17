#!/usr/bin/env node
// Verifies the prerendered SSG output (ADR-003) without a browser: crawler-facing HTML,
// a single title/description/canonical, hreflang alternates, valid JSON-LD, the hydration
// payload, no loading fallback in the markup, sitemap coverage and robots.txt.
// Run after `pnpm --dir src/Clients/web run build:ssg`.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = 'src/Clients/web/dist';
const manifestPath = resolve(dist, 'ssg-manifest.json');
const failures = [];

function fail(message) {
  failures.push(message);
}

function countMatches(text, regex) {
  return (text.match(regex) ?? []).length;
}

if (!existsSync(manifestPath)) {
  console.error('ssr-check: dist/ssg-manifest.json not found. Run `pnpm --dir src/Clients/web run build:ssg` first.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const origin = manifest.origin;
const routes = manifest.routes;
const jsonLdCount = { total: 0 };
let vehiclePages = 0;
let listingPages = 0;

function htmlPath(route) {
  return route === '/' ? resolve(dist, 'index.html') : resolve(dist, route.replace(/^\//, ''), 'index.html');
}

for (const required of ['/', '/catalog', '/about']) {
  if (!routes.includes(required)) fail(`manifest is missing required route ${required}`);
}
if (!routes.some((route) => route.startsWith('/vehicles/'))) fail('manifest has no vehicle routes');
if (!routes.some((route) => route.startsWith('/listings/'))) fail('manifest has no listing routes');

for (const route of routes) {
  const file = htmlPath(route);
  if (!existsSync(file)) {
    fail(`${route}: missing HTML file ${file}`);
    continue;
  }
  const html = readFileSync(file, 'utf8');
  const isVehicle = route.startsWith('/vehicles/');
  const isListing = route.startsWith('/listings/');

  if (/<html[^>]*lang="fa"[^>]*dir="rtl"[^>]*>/.test(html) === false) {
    fail(`${route}: <html> is not lang="fa" dir="rtl"`);
  }

  const titleCount = countMatches(html, /<title>/g);
  if (titleCount !== 1) fail(`${route}: expected exactly 1 <title>, found ${titleCount}`);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
  if (title.trim().length === 0) fail(`${route}: empty <title>`);

  const descriptionCount = countMatches(html, /<meta\s+name="description"/g);
  if (descriptionCount !== 1) fail(`${route}: expected exactly 1 meta description, found ${descriptionCount}`);

  const canonicalCount = countMatches(html, /<link\s+rel="canonical"/g);
  if (canonicalCount !== 1) fail(`${route}: expected exactly 1 canonical link, found ${canonicalCount}`);
  const canonical = /<link\s+rel="canonical"\s+href="([^"]+)">/.exec(html)?.[1] ?? '';
  const expectedCanonical = `${origin}${route}`;
  if (canonical !== expectedCanonical) fail(`${route}: canonical ${canonical} !== ${expectedCanonical}`);

  const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)">/g)].map(
    (match) => ({ lang: match[1], url: match[2] }),
  );
  const langs = alternates.map((alternate) => alternate.lang).sort().join(',');
  if (langs !== 'en,fa,x-default') fail(`${route}: expected hreflang en/fa/x-default, found ${langs || 'none'}`);
  for (const alternate of alternates) {
    const expectedLang = alternate.lang === 'x-default' ? 'fa' : alternate.lang;
    if (alternate.url !== `${expectedCanonical}?lang=${expectedLang}`) {
      fail(`${route}: hreflang ${alternate.lang} points to ${alternate.url}`);
    }
  }

  const robotMeta = /<meta\s+name="robots"\s+content="([^"]+)">/.exec(html)?.[1] ?? '';
  if (robotMeta !== 'index,follow') fail(`${route}: robots meta is ${robotMeta || 'missing'}`);

  const ogUrl = /<meta\s+property="og:url"\s+content="([^"]+)">/.exec(html)?.[1] ?? '';
  if (ogUrl !== expectedCanonical) fail(`${route}: og:url ${ogUrl} !== ${expectedCanonical}`);

  const jsonLdBlocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
    (match) => match[1],
  );
  const parsedJsonLd = [];
  for (const block of jsonLdBlocks) {
    try {
      parsedJsonLd.push(JSON.parse(block));
      jsonLdCount.total += 1;
    } catch (error) {
      fail(`${route}: invalid JSON-LD (${error instanceof Error ? error.message : 'parse error'})`);
    }
  }
  if (parsedJsonLd.length === 0) fail(`${route}: no JSON-LD block`);
  for (const block of parsedJsonLd) {
    if (block['@context'] !== 'https://schema.org') fail(`${route}: JSON-LD without schema.org context`);
    if (!block['@type']) fail(`${route}: JSON-LD without @type`);
  }

  const rootMatch = /<div id="root">([\s\S]*?)<\/div>\s*<noscript>/.exec(html);
  const root = rootMatch ? rootMatch[1] : '';
  if (!rootMatch) {
    fail(`${route}: could not locate the server-rendered #root markup`);
  } else {
    if (root.trim().length === 0) fail(`${route}: #root is empty`);
    if (!root.includes('<h1')) fail(`${route}: #root contains no <h1>`);
    if (root.includes('Loading…')) fail(`${route}: #root contains the Suspense loading fallback`);
  }

  // The document CSP is `script-src 'self'`: only JSON-LD data blocks and external scripts are allowed.
  for (const script of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    const attrs = script[1] ?? '';
    if (/\bsrc=/.test(attrs)) continue;
    if (/type="application\/ld\+json"/.test(attrs)) continue;
    fail(`${route}: inline executable script is not allowed under script-src 'self' (${attrs.trim() || 'no attrs'})`);
  }
  for (const requiredScript of ['/theme-init.js']) {
    if (!html.includes(`<script src="${requiredScript}"></script>`)) {
      fail(`${route}: missing external bootstrap script ${requiredScript}`);
    }
  }

  const payloadMatch = /<script defer src="(\/ssg-data\/[^"]+\.js)"><\/script>/.exec(html);
  if (!payloadMatch) {
    fail(`${route}: external hydration payload script is missing`);
  } else {
    const payloadUrl = payloadMatch[1];
    if (manifest.payloads && manifest.payloads[route] !== payloadUrl) {
      fail(`${route}: manifest payload ${manifest.payloads[route]} !== ${payloadUrl}`);
    }
    const payloadFile = resolve(dist, payloadUrl.replace(/^\//, ''));
    if (!existsSync(payloadFile)) {
      fail(`${route}: payload file ${payloadFile} is missing`);
    } else {
      const payloadSource = readFileSync(payloadFile, 'utf8');
      const dataMatch = /^window\.__VELORA_DATA__=(\{[\s\S]*\});\s*$/.exec(payloadSource);
      if (!dataMatch) {
        fail(`${route}: payload file does not assign window.__VELORA_DATA__`);
      } else {
        try {
          const payload = JSON.parse(dataMatch[1]);
      if (payload.initialPath !== route) fail(`${route}: payload initialPath is ${payload.initialPath}`);
      if (payload.language !== 'fa') fail(`${route}: payload language is ${payload.language}`);
      const referencePrices = payload.data?.referencePrices;
      if (!referencePrices || Object.keys(referencePrices).length === 0) {
        fail(`${route}: payload has no referencePrices index`);
      }
      if (route === '/') {
        const home = payload.data?.home;
        if (!home) fail(`${route}: payload has no home data`);
        else {
          if (home.vehicles[0] && !root.includes(home.vehicles[0].modelName)) {
            fail(`${route}: markup does not contain the first vehicle model from the payload`);
          }
          if (home.brands[0] && !root.includes(home.brands[0].name)) {
            fail(`${route}: markup does not contain the first brand from the payload`);
          }
        }
      }
      if (route === '/catalog') {
        const catalog = payload.data?.catalog;
        if (!catalog) fail(`${route}: payload has no catalog data`);
        else if (catalog.brands[0] && !root.includes(catalog.brands[0].name)) {
          fail(`${route}: markup does not contain the first brand from the payload`);
        }
      }
      if (isVehicle) {
        const vehicle = payload.data?.vehicle;
        if (!vehicle) fail(`${route}: payload has no vehicle data`);
        else {
          if (!root.includes(vehicle.detail.card.modelName)) {
            fail(`${route}: markup does not contain the vehicle model name from the payload`);
          }
          if (!parsedJsonLd.some((block) => block['@type'] === 'Vehicle')) {
            fail(`${route}: no Vehicle JSON-LD`);
          }
          if (!parsedJsonLd.some((block) => block['@type'] === 'BreadcrumbList')) {
            fail(`${route}: no BreadcrumbList JSON-LD`);
          }
          const vehicleLd = parsedJsonLd.find((block) => block['@type'] === 'Vehicle');
          if (vehicleLd && ('offers' in vehicleLd || 'vehicleIdentificationNumber' in vehicleLd)) {
            fail(`${route}: Vehicle JSON-LD must not contain price/offers or VIN (Catalog owns neither)`);
          }
          if (vehicle.detail.card.seo.title.includes(vehicle.detail.card.modelName) === false) {
            fail(`${route}: vehicle payload missing expected model title`);
          }
        }
      }
      if (isListing) {
        const listing = payload.data?.listing;
        if (!listing) fail(`${route}: payload has no listing data`);
        else {
          const requestedReference = decodeURIComponent(route.slice('/listings/'.length));
          if (listing.dto?.reference !== requestedReference) {
            fail(`${route}: listing payload reference ${listing.dto?.reference} !== ${requestedReference}`);
          }
          const label = [listing.dto?.brandName, listing.dto?.modelName].filter(Boolean).join(' ');
          if (label && !root.includes(label)) {
            fail(`${route}: markup does not contain the listing title "${label}"`);
          }
          if (!('vehicle' in listing)) fail(`${route}: listing payload has no vehicle slice`);
          if (!parsedJsonLd.some((block) => block['@type'] === 'Vehicle')) {
            fail(`${route}: no Vehicle JSON-LD`);
          }
          if (!parsedJsonLd.some((block) => block['@type'] === 'BreadcrumbList')) {
            fail(`${route}: no BreadcrumbList JSON-LD`);
          }
          const listingLd = parsedJsonLd.find((block) => block['@type'] === 'Vehicle');
          if (
            listingLd &&
            ('offers' in listingLd || 'price' in listingLd || 'vehicleIdentificationNumber' in listingLd)
          ) {
            fail(`${route}: listing JSON-LD must not contain price/offers or VIN (reference-only price)`);
          }
          if (listingLd && listingLd.sku !== requestedReference) {
            fail(`${route}: listing JSON-LD sku ${listingLd.sku} !== ${requestedReference}`);
          }
          if (!html.includes('id="listing-jsonld"') || !html.includes('id="listing-breadcrumb-jsonld"')) {
            fail(`${route}: listing JSON-LD script ids are missing`);
          }
        }
      }
        } catch (error) {
          fail(`${route}: hydration payload is not valid JSON (${error instanceof Error ? error.message : 'parse error'})`);
        }
      }
    }
  }

  if (isVehicle) vehiclePages += 1;
  if (isListing) listingPages += 1;
}

const sitemapPath = resolve(dist, 'sitemap.xml');
if (!existsSync(sitemapPath)) {
  fail('dist/sitemap.xml is missing');
} else {
  const sitemap = readFileSync(sitemapPath, 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  for (const route of routes) {
    if (!locs.includes(route)) fail(`sitemap.xml is missing prerendered route ${route}`);
  }
  for (const loc of locs) {
    if (!routes.includes(loc)) fail(`sitemap.xml lists a route that was not prerendered: ${loc}`);
  }
  const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
  if (urlBlocks.length !== locs.length) fail('sitemap.xml has malformed <url> entries');
  for (const block of urlBlocks) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1] ?? '(missing loc)';
    const alternates = [...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g)];
    const langs = alternates.map((match) => match[1]).sort().join(',');
    if (langs !== 'en,fa,x-default') fail(`sitemap.xml entry ${loc} has hreflang "${langs || 'none'}"`);
  }
  const listingCount = locs.filter((loc) => loc.startsWith('/listings/')).length;
  console.log(`ssr-check: sitemap has ${locs.length} urls (${listingCount} listings, all prerendered)`);
}

const robotsPath = resolve(dist, 'robots.txt');
if (!existsSync(robotsPath)) {
  fail('dist/robots.txt is missing');
} else {
  const robots = readFileSync(robotsPath, 'utf8');
  if (!robots.includes('Sitemap:')) fail('robots.txt has no Sitemap directive');
  if (!robots.includes('Disallow: /api/')) fail('robots.txt does not disallow /api/');
}

if (failures.length > 0) {
  console.error(`ssr-check: FAIL (${failures.length})`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `ssr-check: OK — ${routes.length} routes (${vehiclePages} vehicles, ${listingPages} listings), ${jsonLdCount.total} JSON-LD blocks, hydration payload present.`,
);
