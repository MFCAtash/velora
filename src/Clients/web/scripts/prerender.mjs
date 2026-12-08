#!/usr/bin/env node
/**
 * SSG prerender. Requires `vite build` (client -> dist) + `vite build --ssr src/entry-server.tsx --outDir dist-server`.
 * Renders known routes with `renderToString`, injects SEO (`<link canonical>`, hreflang, robots) into `<head>`,
 * fills `<div id="root">`, emits `dist/<route>/index.html`. `hydrateRoot` then hydrates in the browser.
 *
 * Data-driven routes (`/vehicles/:slug`, `/listings/:reference`) are NOT data-injected here: without a live
 * backend (P0/PG) `render()` emits the loading shell; hydration fetches the real API. SSR data injection is a
 * follow-up once P0 is available. No invented data.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '..');
const dist = resolve(web, 'dist');
const serverEntry = resolve(web, 'dist-server', 'entry-server.js');
const origin = process.env.SITE_ORIGIN ?? 'https://velora.example';

const template = readFileSync(resolve(dist, 'index.html'), 'utf8');
const { render } = await import(pathToFileURL(serverEntry).href);

const initialTheme = /data-theme="([^"]+)"/.exec(template)?.[1] ?? 'obsidian';
const routes = ['/'];

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function seoHead(route) {
  const url = origin + route;
  const sep = route.includes('?') ? '&' : '?';
  const alt = (lang) => `${url}${sep}lang=${lang}`;
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    `<link rel="alternate" hreflang="fa" href="${esc(alt('fa'))}">`,
    `<link rel="alternate" hreflang="en" href="${esc(alt('en'))}">`,
    `<link rel="alternate" hreflang="x-default" href="${esc(url)}">`,
    `<meta name="robots" content="index,follow">`,
  ].join('\n');
}

for (const route of routes) {
  const { html, language, dir } = render(route, { origin });
  const output = template
    .replace(/<html[^>]*>/, `<html lang="${language}" dir="${dir}" data-theme="${initialTheme}">`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`)
    .replace('</head>', `${seoHead(route)}\n</head>`);

  const outDir = route === '/' ? dist : resolve(dist, route.replace(/^\//, ''));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'index.html'), output);
  console.log(`prerendered ${route}`);
}
