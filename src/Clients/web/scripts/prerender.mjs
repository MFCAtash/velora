#!/usr/bin/env node
/**
 * SSG prerender (ADR-003, option A — React Router + Vite SSR/prerender).
 *
 * Requires `vite build` (client -> dist) + `vite build --ssr src/entry-server.tsx --outDir dist-server`,
 * and a reachable Catalog API (`API_ORIGIN`, default http://127.0.0.1:5080).
 *
 * Every public route is prerendered twice: Persian at the root (`/`, `/vehicles/...`) and
 * English under `/en` (`/en`, `/en/vehicles/...`), so crawlers receive complete HTML in either
 * language/LTR direction without client-side switching. For every route it fetches the real
 * data, renders the same React tree on the server (`renderToReadableStream` so lazy routes
 * resolve), injects crawler-facing head tags (title, description, canonical, hreflang, OG,
 * JSON-LD) and serializes the same data as `window.__VELORA_DATA__` in a hashed same-origin
 * `defer` script for hydration (external scripts stay compatible with the document CSP
 * `script-src 'self'`). No data is invented: a route is emitted only when its API call
 * succeeds. `Seo:BaseUrl` on the API must equal `SITE_ORIGIN` so B-08 canonical URLs, JSON-LD
 * and sitemap links share one origin.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractInitialTheme } from './lib/palette-guard.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '..');
const dist = resolve(web, 'dist');
const serverEntry = resolve(web, 'dist-server', 'entry-server.js');
const origin = (process.env.SITE_ORIGIN ?? 'https://velora.example').replace(/\/+$/, '');
const apiOrigin = (process.env.API_ORIGIN ?? 'http://127.0.0.1:5080').replace(/\/+$/, '');

const template = readFileSync(resolve(dist, 'index.html'), 'utf8');
// Preserve the clean Vite SPA shell before the root route overwrites dist/index.html with
// prerendered Persian home markup. Non-prerendered routes (compare, content, private pages)
// must fall back to this empty-root shell; serving prerendered home HTML under another URL
// makes React replace mismatched markup during hydration (CLS + hydration error #418).
writeFileSync(resolve(dist, 'app-shell.html'), template);
const { render } = await import(pathToFileURL(serverEntry).href);

// Server guard: the template's data-theme must be an allowlisted palette id; anything
// else falls back to the default so prerendered HTML never carries forged attributes.
const initialTheme = extractInitialTheme(template);

async function api(path) {
  let response;
  try {
    response = await fetch(`${apiOrigin}${path}`, { headers: { accept: 'application/json' } });
  } catch (cause) {
    throw new Error(
      `Cannot reach the Catalog API at ${apiOrigin} (${path}). Start the API or set API_ORIGIN. ${cause instanceof Error ? cause.message : ''}`,
    );
  }
  if (!response.ok) {
    throw new Error(`API ${path} failed with HTTP ${response.status}`);
  }
  return response.json();
}

async function listAllVehicles() {
  const items = [];
  for (let page = 1; ; page += 1) {
    const result = await api(`/api/v1/catalog/vehicles?page=${page}&pageSize=100`);
    items.push(...result.items);
    if (!result.hasNext) break;
  }
  return items;
}

async function fetchVehicleRoute(id) {
  const [detail, seoFa, seoEn] = await Promise.all([
    api(`/api/v1/catalog/vehicles/by-slug/${encodeURIComponent(id)}`),
    api(`/api/v1/catalog/vehicles/${encodeURIComponent(id)}/seo?lang=fa`),
    api(`/api/v1/catalog/vehicles/${encodeURIComponent(id)}/seo?lang=en`),
  ]);

  const expectedFa = `${origin}/vehicles/${encodeURIComponent(id)}`;
  const expectedEn = `${origin}/en/vehicles/${encodeURIComponent(id)}`;
  if (seoFa.canonicalUrl !== expectedFa || seoEn.canonicalUrl !== expectedEn) {
    throw new Error(
      `Seo:BaseUrl mismatch: API returned canonicals ${seoFa.canonicalUrl} / ${seoEn.canonicalUrl} ` +
        `but SITE_ORIGIN expects ${expectedFa} / ${expectedEn}. ` +
        `Start the API with Seo__BaseUrl=${origin}.`,
    );
  }

  return { detail, seo: { fa: seoFa, en: seoEn } };
}

function toNumber(value) {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Mirrors `fetchReferencePriceMap` in the web app: the public reference-price index
 * derived from Commerce listings. Pre-rendering it into the payload removes the
 * listings request from the first load and lets server markup show the same price
 * the hydrated app shows.
 */
function buildReferencePriceMap(page) {
  const map = {};
  for (const listing of page.items ?? []) {
    if (listing.concept || listing.vehicleId in map) continue;
    const price = listing.price ?? {};
    map[listing.vehicleId] = {
      amount: toNumber(price.amount),
      currency: price.currency || listing.currency || 'USD',
      verified: Boolean(price.verified),
      source: price.source ?? null,
    };
  }
  return map;
}

const [brandPage, homeVehicles, facets, vehicleList, listingPage, featureFlagsResponse] = await Promise.all([
  api('/api/v1/catalog/brands?page=1&pageSize=50'),
  api('/api/v1/catalog/vehicles?page=1&pageSize=24'),
  api('/api/v1/catalog/facets'),
  listAllVehicles(),
  api('/api/v1/commerce/listings/?page=1&pageSize=60'),
  api('/api/v1/platform/feature-flags'),
]);

const featureFlags = featureFlagsResponse?.flags ?? {};
const referencePrices = buildReferencePriceMap(listingPage);

async function fetchOptional(path, label) {
  try {
    return await api(path);
  } catch (error) {
    console.warn(
      `prerender: skipping ${label} (${error instanceof Error ? error.message : 'API error'})`,
    );
    return null;
  }
}

const vehicleRoutes = [];
for (const vehicle of vehicleList) {
  const { detail, seo } = await fetchVehicleRoute(vehicle.id);
  vehicleRoutes.push({ id: vehicle.id, detail, seo });
}
const vehicleDetailById = new Map(vehicleRoutes.map((vehicle) => [vehicle.id, vehicle.detail]));

// Public Commerce listings (active/reference only) become prerendered /listings/:reference pages.
// The payload keeps the raw ListingDto and the same client mapper (`mapListing`) is applied on
// both server render and hydration, so there is one source of truth for the listing shape.
const listingRoutes = (listingPage.items ?? []).map((dto) => ({
  reference: dto.reference,
  dto,
  vehicle: vehicleDetailById.get(dto.vehicleId) ?? null,
}));

// Public content routes (C1/C3) are prerendered only while their server-evaluated public
// flags are enabled at build time and when the Content API succeeds for both locales. A
// disabled or unavailable section is left to the clean SPA shell, which still fails closed
// on the client flag gate; no gated content is baked into HTML when the flag is off.
const contentRoutes = [];
if (featureFlags['content.articles'] === true) {
  const [faList, enList] = await Promise.all([
    fetchOptional('/api/v1/content/articles?locale=fa&page=1&pageSize=20', 'Persian article index'),
    fetchOptional('/api/v1/content/articles?locale=en&page=1&pageSize=20', 'English article index'),
  ]);
  if (faList && enList) {
    const faItems = faList.items ?? [];
    const enItems = enList.items ?? [];
    contentRoutes.push({
      path: '/articles',
      data: (language) => ({
        articles: { items: language === 'fa' ? faItems : enItems },
        referencePrices,
      }),
    });
    const enSlugs = new Set(enItems.map((item) => item.slug));
    const sharedSlugs = faItems.map((item) => item.slug).filter((slug) => enSlugs.has(slug));
    const detailRoutes = await Promise.all(
      sharedSlugs.map(async (slug) => {
        const encoded = encodeURIComponent(slug);
        const [faArticle, enArticle] = await Promise.all([
          fetchOptional(`/api/v1/content/articles/${encoded}?locale=fa`, `article ${slug} (fa)`),
          fetchOptional(`/api/v1/content/articles/${encoded}?locale=en`, `article ${slug} (en)`),
        ]);
        if (!faArticle || !enArticle) return null;
        return {
          path: `/articles/${encoded}`,
          data: (language) => ({
            article: { article: language === 'fa' ? faArticle : enArticle },
            referencePrices,
          }),
        };
      }),
    );
    for (const route of detailRoutes) {
      if (route) contentRoutes.push(route);
    }
  }
}
if (featureFlags['content.offline-pack'] === true) {
  const [faPack, enPack] = await Promise.all([
    fetchOptional('/api/v1/content/offline-pack?locale=fa', 'Persian offline pack'),
    fetchOptional('/api/v1/content/offline-pack?locale=en', 'English offline pack'),
  ]);
  if (faPack && enPack) {
    contentRoutes.push({
      path: '/offline',
      data: (language) => ({
        offlinePack: { pack: language === 'fa' ? faPack : enPack },
        referencePrices,
      }),
    });
  }
}

// Logical (Persian/root) routes. Each is rendered in both locales: fa at the same path and
// en under `/en` (the home page becomes `/en`). Vehicle payloads carry the language-specific
// B-08 SEO artifact; the rest of the data is locale-independent.
const logicalRoutes = [
  {
    path: '/',
    data: () => ({
      home: {
        brands: brandPage.items,
        vehicles: homeVehicles.items,
        totalCount: homeVehicles.totalCount,
        totalCapped: Boolean(homeVehicles.totalCapped),
        facets,
      },
      referencePrices,
    }),
  },
  { path: '/catalog', data: () => ({ catalog: { brands: brandPage.items, facets }, referencePrices }) },
  { path: '/about', data: () => ({ referencePrices }) },
  ...vehicleRoutes.map((vehicle) => ({
    path: `/vehicles/${vehicle.id}`,
    data: (language) => ({
      vehicle: { detail: vehicle.detail, seo: vehicle.seo[language] },
      referencePrices,
    }),
  })),
  ...listingRoutes.map((listing) => ({
    path: `/listings/${encodeURIComponent(listing.reference)}`,
    data: () => ({ listing: { dto: listing.dto, vehicle: listing.vehicle }, referencePrices }),
  })),
  ...contentRoutes,
  { path: '/compare', data: () => ({ referencePrices }) },
];

const routes = logicalRoutes.flatMap((logical) => [
  {
    path: logical.path,
    language: 'fa',
    data: { ...logical.data('fa'), featureFlags },
  },
  {
    path: logical.path === '/' ? '/en' : `/en${logical.path}`,
    language: 'en',
    data: { ...logical.data('en'), featureFlags },
  },
]);

function stripTemplateHead(html) {
  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/g, '')
    .replace(/<meta\s+name="description"[\s\S]*?>\s*/g, '')
    .replace(/<meta\s+property="og:[^"]+"[\s\S]*?>\s*/g, '')
    .replace(/<meta\s+name="twitter:[^"]+"[\s\S]*?>\s*/g, '');
}

const payloadDir = resolve(dist, 'ssg-data');
mkdirSync(payloadDir, { recursive: true });
const payloads = {};

function payloadKey(path) {
  if (path === '/') return 'home';
  return path.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

for (const route of routes) {
  const { html, language, dir, head, noscript, dataPayload } = await render(route.path, {
    origin,
    language: route.language,
    data: route.data,
  });

  const hash = createHash('sha256').update(dataPayload).digest('hex').slice(0, 10);
  const payloadFile = `${payloadKey(route.path)}.${hash}.js`;
  writeFileSync(resolve(payloadDir, payloadFile), dataPayload);
  const payloadUrl = `/ssg-data/${payloadFile}`;
  payloads[route.path] = payloadUrl;

  // The deferred payload must appear before the deferred module entry in document order so
  // `window.__VELORA_DATA__` is set before hydration starts (both are non-blocking).
  const output = stripTemplateHead(template)
    .replace(/<html[^>]*>/, () => `<html lang="${language}" dir="${dir}" data-theme="${initialTheme}">`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript>${noscript}</noscript>`)
    .replace('<head>', () => `<head>\n<script defer src="${payloadUrl}"></script>`)
    .replace('</head>', () => `${head}\n</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${html}</div>`);

  const outDir = route.path === '/' ? dist : resolve(dist, route.path.replace(/^\//, ''));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'index.html'), output);
  console.log(`prerendered ${route.path} (${language}, ${(output.length / 1024).toFixed(1)} kB, payload ${(dataPayload.length / 1024).toFixed(1)} kB)`);
}

// The sitemap is written from the exact prerendered route list so it can never point at a
// route that was not emitted. Each logical page is listed once per locale with reciprocal
// `fa`/`en` alternates and `x-default` pointing at Persian (same format as the API sitemap).
const sitemapUrls = logicalRoutes
  .flatMap((route) => {
    const faLoc = route.path === '/' ? `${origin}/` : `${origin}${route.path}`;
    const enLoc = `${origin}${route.path === '/' ? '/en' : `/en${route.path}`}`;
    return [faLoc, enLoc].map(
      (loc) => `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fa" href="${faLoc}" />
    <xhtml:link rel="alternate" hreflang="en" href="${enLoc}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${faLoc}" />
  </url>`,
    );
  })
  .join('\n');
writeFileSync(
  resolve(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapUrls}
</urlset>
`,
);

const manifest = {
  origin,
  apiOrigin,
  generatedAt: new Date().toISOString(),
  routes: routes.map((route) => route.path),
  payloads,
};
writeFileSync(resolve(dist, 'ssg-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `prerender complete: ${routes.length} routes (${logicalRoutes.length} pages x fa/en; ${vehicleRoutes.length} vehicles, ${listingRoutes.length} listings, ${contentRoutes.length} content pages, compare)`,
);
