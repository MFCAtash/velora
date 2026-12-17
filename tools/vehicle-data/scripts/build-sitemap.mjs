#!/usr/bin/env node
/** Generates sitemap.xml for VELORA static pages, vehicles and listings from the VELOXIA seed. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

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

// Default language is Persian; hreflang alternates use the same `?lang=` switch as the
// prerendered head (ADR-003) and the Catalog sitemap endpoint (B-08).
const paths = [
  '/',
  '/catalog',
  '/about',
  ...ids.map((id) => `/vehicles/${id}`),
  ...references.map((reference) => `/listings/${reference}`),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths
  .map((path) => {
    const loc = `${baseUrl}${path}`;
    return `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fa" href="${loc}?lang=fa" />
    <xhtml:link rel="alternate" hreflang="en" href="${loc}?lang=en" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}?lang=fa" />
  </url>`;
  })
  .join('\n')}
</urlset>
`;

await mkdir(new URL('.', new URL(`file://${process.cwd()}/${outPath}`)).pathname.replace(/^\//, ''), { recursive: true }).catch(() => {});
await writeFile(outPath, xml, 'utf8');
console.log(`sitemap: wrote ${outPath} (${paths.length} urls, ${ids.length} vehicles, ${references.length} listings)`);
