#!/usr/bin/env node
/** Generates sitemap.xml for VELORA vehicle pages + listings from VELOXIA seed. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const seedPath = 'data/seed/vehicles.sample.json';
const outPath = 'src/Clients/web/public/sitemap.xml';
const baseUrl = (process.env.VELORA_SITE_URL || 'https://velora.example').replace(/\/$/, '');

const seed = JSON.parse(await readFile(seedPath, 'utf8'));
const ids = seed.map((x) => x.vehicle?.vehicle_id ?? x.vehicle_id).filter(Boolean);

const urls = [
  `${baseUrl}/`,
  ...ids.flatMap((id) => [`${baseUrl}/vehicles/${id}`, `${baseUrl}/listings/${id}`]),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls
    .map(
      (loc) => `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fa" href="${loc}" />
    <xhtml:link rel="alternate" hreflang="en" href="${loc}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />
  </url>`,
    )
    .join('\n')}
</urlset>
`;

await mkdir(new URL('.', new URL(`file://${process.cwd()}/${outPath}`)).pathname.replace(/^\//, ''), { recursive: true }).catch(() => {});
await writeFile(outPath, xml, 'utf8');
console.log(`sitemap: wrote ${outPath} (${urls.length} urls, ${ids.length} vehicles)`);
