#!/usr/bin/env node
/** Generates sitemap.xml for VELORA static pages, vehicles and listings from the VELOXIA seed. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const seedPath = 'data/seed/vehicles.sample.json';
const listingsPath = 'data/listings/veloxia-30.listings.json';
const outPath = 'src/Clients/web/public/sitemap.xml';
const baseUrl = (process.env.VELORA_SITE_URL || 'https://velora.example').replace(/\/$/, '');

const seed = JSON.parse(await readFile(seedPath, 'utf8'));
const ids = seed.map((x) => x.vehicle?.vehicle_id ?? x.vehicle_id).filter(Boolean);
const listings = JSON.parse(await readFile(listingsPath, 'utf8'));
// Listing routes use the Commerce reference (`lst_...`), never the bare vehicle id.
const references = listings
  .filter((x) => ['reference', 'active'].includes(String(x.status).toLowerCase()))
  .map((x) => x.listing_id ?? `lst_${x.vehicle_id}`)
  .filter(Boolean);

// Locale URL scheme (ADR-003): Persian routes live at the root and English routes under `/en`.
// Every logical page is listed once per locale with reciprocal `fa`/`en` hreflang alternates
// and `x-default` pointing at Persian, matching the prerendered head and the Catalog API sitemap.
// Public content routes match the seeded, published editorial guides and the prerender
// contract (content.articles / content.offline-pack flags default on in the flag catalog).
const contentPaths = [
  '/articles',
  '/offline',
  '/articles/trim-comparison-guide',
  '/articles/ownership-cost-basics',
  '/articles/vehicle-document-checklist',
];

const paths = [
  '/',
  '/catalog',
  '/about',
  '/compare',
  ...ids.map((id) => `/vehicles/${id}`),
  ...references.map((reference) => `/listings/${reference}`),
  ...contentPaths,
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths
  .flatMap((path) => {
    const faLoc = path === '/' ? `${baseUrl}/` : `${baseUrl}${path}`;
    const enLoc = `${baseUrl}${path === '/' ? '/en' : `/en${path}`}`;
    return [faLoc, enLoc].map(
      (loc) => `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fa" href="${faLoc}" />
    <xhtml:link rel="alternate" hreflang="en" href="${enLoc}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${faLoc}" />
  </url>`,
    );
  })
  .join('\n')}
</urlset>
`;

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, xml, 'utf8');
console.log(`sitemap: wrote ${outPath} (${paths.length * 2} urls; ${paths.length} pages x fa/en, ${ids.length} vehicles, ${references.length} listings)`);
