#!/usr/bin/env node
// Verifies the prerendered SSG output (ADR-003) without a browser: crawler-facing HTML in
// both locales (Persian/RTL at the root, English/LTR under `/en`), a single
// title/description/canonical, reciprocal hreflang alternates, valid JSON-LD, the hydration
// payload, no loading fallback in the markup, sitemap coverage and robots.txt.
// Run after `pnpm --dir src/Clients/web run build:ssg`.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = 'src/Clients/web/dist';
const manifestPath = resolve(dist, 'ssg-manifest.json');
const failures = [];
const persianScript = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * English JSON-LD must not leak Persian UI copy, but URL values (image, item,
 * @id, url) are data and may contain non-Latin characters (vehicle media file
 * names use Persian digits). Only non-URL strings are checked.
 */
function jsonLdHasPersianCopy(block) {
  const stack = [block];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === 'string') {
      if (node.includes('/')) continue;
      if (persianScript.test(node)) return true;
    } else if (node !== null && typeof node === 'object') {
      stack.push(...Object.values(node));
    }
  }
  return false;
}

function fail(message) {
  failures.push(message);
}

function countMatches(text, regex) {
  return (text.match(regex) ?? []).length;
}

function routeLanguage(route) {
  return route === '/en' || route.startsWith('/en/') ? 'en' : 'fa';
}

function logicalPath(route) {
  if (route === '/en') return '/';
  if (route.startsWith('/en/')) return route.slice(3) || '/';
  return route;
}

function englishRoute(logical) {
  return logical === '/' ? '/en' : `/en${logical}`;
}

function expectedAlternates(origin, logical) {
  const faUrl = logical === '/' ? `${origin}/` : `${origin}${logical}`;
  const enUrl = `${origin}${englishRoute(logical)}`;
  return { fa: faUrl, en: enUrl, 'x-default': faUrl };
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
let articlePages = 0;
let contentPages = 0;

function htmlPath(route) {
  return route === '/' ? resolve(dist, 'index.html') : resolve(dist, route.replace(/^\//, ''), 'index.html');
}

// Non-prerendered routes must fall back to the clean empty-root SPA shell, not the
// prerendered Persian home document at dist/index.html (hydration mismatch + layout shift).
const shellPath = resolve(dist, 'app-shell.html');
if (!existsSync(shellPath)) {
  fail('dist/app-shell.html is missing (prerender must preserve the clean Vite SPA shell)');
} else {
  const shell = readFileSync(shellPath, 'utf8');
  if (!shell.includes('<div id="root"></div>')) fail('app-shell.html must keep an empty #root for SPA routes');
  if (!/<title>[^<]+<\/title>/.test(shell)) fail('app-shell.html has no fallback <title>');
  if (shell.includes('__VELORA_DATA__') || /\bhreflang=/.test(shell)) {
    fail('app-shell.html must not contain prerendered hydration data or route-specific head');
  }
}

for (const required of ['/', '/catalog', '/about', '/compare', '/en', '/en/catalog', '/en/about', '/en/compare']) {
  if (!routes.includes(required)) fail(`manifest is missing required route ${required}`);
}
if (!routes.some((route) => route.startsWith('/vehicles/'))) fail('manifest has no Persian vehicle routes');
if (!routes.some((route) => route.startsWith('/en/vehicles/'))) fail('manifest has no English vehicle routes');
if (!routes.some((route) => route.startsWith('/listings/'))) fail('manifest has no Persian listing routes');
if (!routes.some((route) => route.startsWith('/en/listings/'))) fail('manifest has no English listing routes');
// Public content routes are prerendered only while their server flag is enabled; validate
// their locale pairing here and their markup/payload strictly below whenever they exist.
const articlesRoutes = routes.filter((route) => logicalPath(route) === '/articles');
const offlineRoutes = routes.filter((route) => logicalPath(route) === '/offline');
if (articlesRoutes.length > 0 && articlesRoutes.length !== 2) fail('manifest has unpaired /articles routes');
if (offlineRoutes.length > 0 && offlineRoutes.length !== 2) fail('manifest has unpaired /offline routes');
if (routes.length % 2 !== 0) fail(`manifest has an odd route count (${routes.length}); expected fa/en pairs`);
for (const route of routes) {
  const logical = logicalPath(route);
  const paired = routeLanguage(route) === 'en' ? logical : englishRoute(logical);
  if (!routes.includes(paired)) fail(`manifest route ${route} has no locale pair ${paired}`);
  if (new Set(routes).size !== routes.length) fail('manifest contains duplicate routes');
}

for (const route of routes) {
  const file = htmlPath(route);
  if (!existsSync(file)) {
    fail(`${route}: missing HTML file ${file}`);
    continue;
  }
  const html = readFileSync(file, 'utf8');
  const language = routeLanguage(route);
  const logical = logicalPath(route);
  const expectedDir = language === 'fa' ? 'rtl' : 'ltr';
  const isVehicle = logical.startsWith('/vehicles/');
  const isListing = logical.startsWith('/listings/');
  const isHome = logical === '/';
  const isCatalog = logical === '/catalog';
  const isAbout = logical === '/about';
  const isArticles = logical === '/articles';
  const isArticle = logical.startsWith('/articles/');
  const isOffline = logical === '/offline';
  const isCompare = logical === '/compare';

  if (new RegExp(`<html[^>]*lang="${language}"[^>]*dir="${expectedDir}"[^>]*>`).test(html) === false) {
    fail(`${route}: <html> is not lang="${language}" dir="${expectedDir}"`);
  }

  const titleCount = countMatches(html, /<title>/g);
  if (titleCount !== 1) fail(`${route}: expected exactly 1 <title>, found ${titleCount}`);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
  if (title.trim().length === 0) fail(`${route}: empty <title>`);

  const descriptionCount = countMatches(html, /<meta\s+name="description"/g);
  if (descriptionCount !== 1) fail(`${route}: expected exactly 1 meta description, found ${descriptionCount}`);
  const description = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)?.[1] ?? '';
  if (description.trim().length === 0) fail(`${route}: empty meta description`);

  const canonicalCount = countMatches(html, /<link\s+rel="canonical"/g);
  if (canonicalCount !== 1) fail(`${route}: expected exactly 1 canonical link, found ${canonicalCount}`);
  const canonical = /<link\s+rel="canonical"\s+href="([^"]+)">/.exec(html)?.[1] ?? '';
  const expectedCanonical = `${origin}${route}`;
  if (canonical !== expectedCanonical) fail(`${route}: canonical ${canonical} !== ${expectedCanonical}`);

  const expectedAlt = expectedAlternates(origin, logical);
  const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)">/g)].map(
    (match) => ({ lang: match[1], url: match[2] }),
  );
  const langs = alternates.map((alternate) => alternate.lang).sort().join(',');
  if (langs !== 'en,fa,x-default') fail(`${route}: expected hreflang en/fa/x-default, found ${langs || 'none'}`);
  for (const alternate of alternates) {
    if (alternate.url !== expectedAlt[alternate.lang]) {
      fail(`${route}: hreflang ${alternate.lang} points to ${alternate.url} (expected ${expectedAlt[alternate.lang]})`);
    }
    if (alternate.url.includes('?lang=')) fail(`${route}: hreflang ${alternate.lang} still uses ?lang=`);
  }

  const robotMeta = /<meta\s+name="robots"\s+content="([^"]+)">/.exec(html)?.[1] ?? '';
  if (robotMeta !== 'index,follow') fail(`${route}: robots meta is ${robotMeta || 'missing'}`);

  const ogUrl = /<meta\s+property="og:url"\s+content="([^"]+)">/.exec(html)?.[1] ?? '';
  if (ogUrl !== expectedCanonical) fail(`${route}: og:url ${ogUrl} !== ${expectedCanonical}`);
  const ogLocale = /<meta\s+property="og:locale"\s+content="([^"]+)">/.exec(html)?.[1] ?? '';
  const expectedLocale = language === 'fa' ? 'fa_IR' : 'en_US';
  if (ogLocale !== expectedLocale) fail(`${route}: og:locale ${ogLocale} !== ${expectedLocale}`);

  if (language === 'en') {
    if (persianScript.test(title)) fail(`${route}: English <title> contains Persian script`);
    if (persianScript.test(description)) fail(`${route}: English meta description contains Persian script`);
  }

  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? '';
  if (noscript.trim().length === 0) fail(`${route}: empty <noscript> fallback`);
  if (language === 'en' && persianScript.test(noscript)) fail(`${route}: English <noscript> contains Persian script`);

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
    if (language === 'en' && jsonLdHasPersianCopy(block)) {
      fail(`${route}: English JSON-LD contains Persian script`);
    }
  }
  const localizedHome = language === 'en' ? `${origin}/en` : `${origin}/`;
  const localizedCatalog = language === 'en' ? `${origin}/en/catalog` : `${origin}/catalog`;
  const localizedArticles = language === 'en' ? `${origin}/en/articles` : `${origin}/articles`;
  for (const block of parsedJsonLd) {
    if (block['@type'] !== 'BreadcrumbList') continue;
    const items = Array.isArray(block.itemListElement) ? block.itemListElement : [];
    if (items[0]?.item !== localizedHome) {
      fail(`${route}: breadcrumb home item ${items[0]?.item} !== ${localizedHome}`);
    }
    if (items.length === 3 && items[1]?.item !== (isArticle ? localizedArticles : localizedCatalog)) {
      fail(
        `${route}: breadcrumb middle item ${items[1]?.item} !== ${isArticle ? localizedArticles : localizedCatalog}`,
      );
    }
    const last = items[items.length - 1];
    if (last?.item !== expectedCanonical) {
      fail(`${route}: breadcrumb last item ${last?.item} !== ${expectedCanonical}`);
    }
  }
  if (isHome) {
    const website = parsedJsonLd.find((block) => block['@type'] === 'WebSite');
    if (!website) fail(`${route}: no WebSite JSON-LD`);
    else {
      if (website.url !== expectedCanonical) fail(`${route}: WebSite url ${website.url} !== ${expectedCanonical}`);
      if (website.inLanguage !== language) fail(`${route}: WebSite inLanguage ${website.inLanguage} !== ${language}`);
    }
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
          if (payload.language !== language) fail(`${route}: payload language is ${payload.language} (expected ${language})`);
          const referencePrices = payload.data?.referencePrices;
          if (!referencePrices || Object.keys(referencePrices).length === 0) {
            fail(`${route}: payload has no referencePrices index`);
          }
          const flags = payload.data?.featureFlags;
          if (!flags || typeof flags !== 'object' || typeof flags['content.articles'] !== 'boolean') {
            fail(`${route}: payload has no public featureFlags snapshot`);
          }
          if ((isArticles || isArticle) && flags?.['content.articles'] !== true) {
            fail(`${route}: content route payload was emitted with content.articles disabled`);
          }
          if (isOffline && flags?.['content.offline-pack'] !== true) {
            fail(`${route}: offline route payload was emitted with content.offline-pack disabled`);
          }
          if (isHome) {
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
          if (isCatalog) {
            const catalog = payload.data?.catalog;
            if (!catalog) fail(`${route}: payload has no catalog data`);
            else if (catalog.brands[0] && !root.includes(catalog.brands[0].name)) {
              fail(`${route}: markup does not contain the first brand from the payload`);
            }
          }
          if (isAbout && !root.includes('<h1')) {
            fail(`${route}: about markup has no <h1>`);
          }
          if (isCompare) {
            if (!root.includes('id="compare-title"')) fail(`${route}: compare markup has no heading`);
            if (!html.includes('id="compare-breadcrumb-jsonld"')) fail(`${route}: compare JSON-LD id is missing`);
          }
          if (isArticles) {
            const articles = payload.data?.articles;
            if (!articles || !Array.isArray(articles.items)) fail(`${route}: payload has no articles list`);
            else {
              const firstTitle = articles.items[0]?.title;
              if (firstTitle && !root.includes(firstTitle)) {
                fail(`${route}: markup does not contain the first article title`);
              }
              if (articles.items.length === 0) fail(`${route}: articles payload is empty`);
            }
            if (!parsedJsonLd.some((block) => block['@type'] === 'CollectionPage')) {
              fail(`${route}: no CollectionPage JSON-LD`);
            }
            if (!html.includes('id="articles-collection-jsonld"') || !html.includes('id="articles-breadcrumb-jsonld"')) {
              fail(`${route}: articles JSON-LD script ids are missing`);
            }
          }
          if (isArticle) {
            const article = payload.data?.article?.article;
            const requestedSlug = decodeURIComponent(logical.slice('/articles/'.length));
            if (!article) fail(`${route}: payload has no article data`);
            else {
              if (article.slug !== requestedSlug) {
                fail(`${route}: article payload slug ${article.slug} !== ${requestedSlug}`);
              }
              if (article.locale !== language) {
                fail(`${route}: article payload locale ${article.locale} !== ${language}`);
              }
              if (!root.includes(article.title)) {
                fail(`${route}: markup does not contain the article title`);
              }
              const articleLd = parsedJsonLd.find((block) => block['@type'] === 'Article');
              if (!articleLd) fail(`${route}: no Article JSON-LD`);
              else {
                if (articleLd['@id'] !== expectedCanonical) {
                  fail(`${route}: Article JSON-LD @id ${articleLd['@id']} !== ${expectedCanonical}`);
                }
                if (articleLd.headline !== article.title) {
                  fail(`${route}: Article JSON-LD headline does not match the payload title`);
                }
              }
              if (!html.includes('id="article-jsonld"') || !html.includes('id="article-breadcrumb-jsonld"')) {
                fail(`${route}: article JSON-LD script ids are missing`);
              }
            }
          }
          if (isOffline) {
            const pack = payload.data?.offlinePack?.pack;
            if (!pack) fail(`${route}: payload has no offline pack data`);
            else {
              if (pack.locale !== language) {
                fail(`${route}: offline pack locale ${pack.locale} !== ${language}`);
              }
              if (!Array.isArray(pack.articles) || pack.articles.length === 0) {
                fail(`${route}: offline pack payload has no articles`);
              }
              if (!root.includes(pack.version)) {
                fail(`${route}: markup does not contain the offline pack version`);
              }
            }
            if (!html.includes('id="offline-breadcrumb-jsonld"')) {
              fail(`${route}: offline JSON-LD id is missing`);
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
              if (vehicleLd && vehicleLd['@id'] !== expectedCanonical) {
                fail(`${route}: Vehicle JSON-LD @id ${vehicleLd['@id']} !== ${expectedCanonical}`);
              }
              if (vehicle.seo?.canonicalUrl !== expectedCanonical) {
                fail(`${route}: vehicle payload canonical ${vehicle.seo?.canonicalUrl} !== ${expectedCanonical}`);
              }
              const seoAlternates = Object.fromEntries(
                (vehicle.seo?.alternates ?? []).map((alternate) => [alternate.lang, alternate.url]),
              );
              for (const [lang, url] of Object.entries(expectedAlt)) {
                if (seoAlternates[lang] !== url) {
                  fail(`${route}: vehicle payload alternate ${lang} is ${seoAlternates[lang]} (expected ${url})`);
                }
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
              const requestedReference = decodeURIComponent(logical.slice('/listings/'.length));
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
              if (listingLd && listingLd['@id'] !== expectedCanonical) {
                fail(`${route}: listing JSON-LD @id ${listingLd['@id']} !== ${expectedCanonical}`);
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
  if (isArticle) articlePages += 1;
  if (isArticles || isArticle || isOffline || isCompare) contentPages += 1;
}

const sitemapPath = resolve(dist, 'sitemap.xml');
if (!existsSync(sitemapPath)) {
  fail('dist/sitemap.xml is missing');
} else {
  const sitemap = readFileSync(sitemapPath, 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  const locSet = new Set(locs);
  if (locs.length !== routes.length) {
    fail(`sitemap.xml has ${locs.length} urls but ${routes.length} routes were prerendered`);
  }
  for (const route of routes) {
    if (!locSet.has(route)) fail(`sitemap.xml is missing prerendered route ${route}`);
  }
  for (const loc of locs) {
    if (!routes.includes(loc)) fail(`sitemap.xml lists a route that was not prerendered: ${loc}`);
  }
  const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
  if (urlBlocks.length !== locs.length) fail('sitemap.xml has malformed <url> entries');
  for (const block of urlBlocks) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1] ?? '(missing loc)';
    const locPath = new URL(loc).pathname;
    const expectedAlt = expectedAlternates(origin, logicalPath(locPath));
    const alternates = [...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g)].map(
      (match) => ({ lang: match[1], href: match[2] }),
    );
    const langs = alternates.map((alternate) => alternate.lang).sort().join(',');
    if (langs !== 'en,fa,x-default') fail(`sitemap.xml entry ${loc} has hreflang "${langs || 'none'}"`);
    for (const alternate of alternates) {
      if (alternate.href !== expectedAlt[alternate.lang]) {
        fail(`sitemap.xml entry ${loc} hreflang ${alternate.lang} points to ${alternate.href} (expected ${expectedAlt[alternate.lang]})`);
      }
      if (alternate.href.includes('?lang=')) fail(`sitemap.xml entry ${loc} still uses ?lang=`);
      const hrefPath = new URL(alternate.href).pathname;
      if (!locSet.has(hrefPath)) fail(`sitemap.xml entry ${loc} alternates to non-prerendered route ${hrefPath}`);
    }
  }
  const listingCount = locs.filter((loc) => logicalPath(loc).startsWith('/listings/')).length;
  console.log(`ssr-check: sitemap has ${locs.length} urls (${listingCount} listings across fa/en, all prerendered)`);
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
  `ssr-check: OK — ${routes.length} routes (${vehiclePages} vehicle pages, ${listingPages} listing pages, ${articlePages} article pages, ${contentPages} content/compare pages across fa/en), ${jsonLdCount.total} JSON-LD blocks, hydration payload present.`,
);
