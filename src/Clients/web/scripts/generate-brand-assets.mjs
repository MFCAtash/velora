#!/usr/bin/env node
/**
 * Deterministic brand asset generator derived from the Prism Emblem (concept B)
 * and the Aurelia V mark (concept A). Writes PWA icons, the adaptive favicon
 * family, the monogram, the horizontal/vertical/mono lockups, the email header
 * and the default Open Graph card into public/.
 *
 * Run from src/Clients/web: `pnpm run brand:assets`.
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve('public');
mkdirSync(outDir, { recursive: true });

const DARK = '#0B0E14';
const LIGHT = '#F6F3EA';
const CREAM = '#F4EAD4';
const GOLD = '#C8A24A';
const INK = '#111111';

const darkRing = ['#6FC3FF', '#C9A0FF', '#6FD9BC', '#F1DEA8'];
const darkCore = ['#F6E7BB', '#C8A24A'];
const lightRing = ['#2F6FB5', '#7C4DD8', '#1F8A70', '#8A6A1F'];
const lightCore = ['#B8860B', '#6E4E12'];

function svgWrap(size, body, viewBox = `0 0 ${size} ${size}`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">
${body}
</svg>`;
}

function emblemSvg(size, { radius = size * 0.22, emblemScale = 0.76, glow = true, orbit = true } = {}) {
  const inset = (size * (1 - emblemScale)) / 2;
  const scale = (size * emblemScale) / 48;
  const r = Math.max(0, radius);
  return svgWrap(
    size,
    `  <defs>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#F2DEA7" stop-opacity="0.38"/>
      <stop offset="0.62" stop-color="#C8A24A" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#C8A24A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6FC3FF"/>
      <stop offset="0.33" stop-color="#C9A0FF"/>
      <stop offset="0.66" stop-color="#6FD9BC"/>
      <stop offset="1" stop-color="#F1DEA8"/>
    </linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F6E7BB"/>
      <stop offset="1" stop-color="#C8A24A"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${r}" fill="${DARK}"/>
  ${glow ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.44}" fill="url(#halo)"/>` : ''}
  <g transform="translate(${inset} ${inset}) scale(${scale})">
    ${orbit ? '<circle cx="24" cy="24" r="20.5" fill="none" stroke="url(#ring)" stroke-width="0.55" stroke-linecap="round" stroke-dasharray="10 22" opacity="0.6"/>' : ''}
    <polygon points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.8 17.6 L24 33.6 L31.2 17.6" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`
  );
}

function faviconSvg({ background, ring, core }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="VELORA">
  <defs>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${ring[0]}"/>
      <stop offset="0.33" stop-color="${ring[1]}"/>
      <stop offset="0.66" stop-color="${ring[2]}"/>
      <stop offset="1" stop-color="${ring[3]}"/>
    </linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${core[0]}"/>
      <stop offset="1" stop-color="${core[1]}"/>
    </linearGradient>
  </defs>
  <rect width="48" height="48" rx="11" fill="${background}"/>
  <polygon points="24,7 38.7,15.5 38.7,32.5 24,41 9.3,32.5 9.3,15.5" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M17.6 19.4 L24 33.2 L30.4 19.4" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

function adaptiveFaviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="VELORA">
  <style>
    .bg { fill: ${DARK}; }
    .ring-a { stop-color: ${darkRing[0]}; }
    .ring-b { stop-color: ${darkRing[1]}; }
    .ring-c { stop-color: ${darkRing[2]}; }
    .ring-d { stop-color: ${darkRing[3]}; }
    .core-a { stop-color: ${darkCore[0]}; }
    .core-b { stop-color: ${darkCore[1]}; }
    @media (prefers-color-scheme: light) {
      .bg { fill: ${LIGHT}; }
      .ring-a { stop-color: ${lightRing[0]}; }
      .ring-b { stop-color: ${lightRing[1]}; }
      .ring-c { stop-color: ${lightRing[2]}; }
      .ring-d { stop-color: ${lightRing[3]}; }
      .core-a { stop-color: ${lightCore[0]}; }
      .core-b { stop-color: ${lightCore[1]}; }
    }
  </style>
  <defs>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop class="ring-a" offset="0" stop-color="${darkRing[0]}"/>
      <stop class="ring-b" offset="0.33" stop-color="${darkRing[1]}"/>
      <stop class="ring-c" offset="0.66" stop-color="${darkRing[2]}"/>
      <stop class="ring-d" offset="1" stop-color="${darkRing[3]}"/>
    </linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1">
      <stop class="core-a" offset="0" stop-color="${darkCore[0]}"/>
      <stop class="core-b" offset="1" stop-color="${darkCore[1]}"/>
    </linearGradient>
  </defs>
  <rect class="bg" width="48" height="48" rx="11" fill="${DARK}"/>
  <polygon points="24,7 38.7,15.5 38.7,32.5 24,41 9.3,32.5 9.3,15.5" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M17.6 19.4 L24 33.2 L30.4 19.4" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

function monogramSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="VELORA monogram">
  <defs>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6FC3FF"/>
      <stop offset="0.33" stop-color="#C9A0FF"/>
      <stop offset="0.66" stop-color="#6FD9BC"/>
      <stop offset="1" stop-color="#F1DEA8"/>
    </linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F6E7BB"/>
      <stop offset="1" stop-color="#C8A24A"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#F2DEA7" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#C8A24A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="48" height="48" rx="13" fill="#0B0E14"/>
  <circle cx="24" cy="24" r="17" fill="url(#halo)"/>
  <circle cx="24" cy="24" r="19.5" fill="none" stroke="url(#ring)" stroke-width="1.3"/>
  <path d="M13.4 15.6 L24 36.6 L34.6 15.6" fill="none" stroke="url(#core)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

function emblemGroup(transform) {
  return `<g transform="${transform}">
    <circle cx="24" cy="24" r="20.5" fill="none" stroke="url(#ring)" stroke-width="0.55" stroke-linecap="round" stroke-dasharray="10 22" opacity="0.6"/>
    <polygon points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.8 17.6 L24 33.6 L31.2 17.6" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

function gradientDefs() {
  return `    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6FC3FF"/>
      <stop offset="0.33" stop-color="#C9A0FF"/>
      <stop offset="0.66" stop-color="#6FD9BC"/>
      <stop offset="1" stop-color="#F1DEA8"/>
    </linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F6E7BB"/>
      <stop offset="1" stop-color="#C8A24A"/>
    </linearGradient>`;
}

function logoHorizontalSvg() {
  return svgWrap(
    760,
    `  <defs>
${gradientDefs()}
  </defs>
  <rect width="760" height="220" rx="28" fill="${DARK}"/>
  ${emblemGroup('translate(58 46) scale(2.7)')}
  <text x="260" y="118" font-family="'Segoe UI', Arial, sans-serif" font-size="62" font-weight="300" letter-spacing="18" fill="${CREAM}">VELORA</text>
  <text x="262" y="160" font-family="'Segoe UI', Tahoma, Arial, sans-serif" font-size="26" font-weight="600" fill="${GOLD}" direction="rtl">ولورا</text>
  <text x="380" y="158" font-family="'Segoe UI', Arial, sans-serif" font-size="12" letter-spacing="5" fill="#8D9AAE">PREMIUM AUTOMOTIVE</text>
  <rect x="260" y="178" width="420" height="1.5" fill="${GOLD}" opacity="0.5"/>`,
    '0 0 760 220'
  );
}

function logoVerticalSvg() {
  return svgWrap(
    420,
    `  <defs>
${gradientDefs()}
  </defs>
  <rect width="420" height="420" rx="28" fill="${DARK}"/>
  ${emblemGroup('translate(130 56) scale(3.35)')}
  <text x="210" y="278" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-size="48" font-weight="300" letter-spacing="14" fill="${CREAM}">VELORA</text>
  <text x="210" y="318" text-anchor="middle" font-family="'Segoe UI', Tahoma, Arial, sans-serif" font-size="24" font-weight="600" fill="${GOLD}">ولورا</text>
  <text x="210" y="354" text-anchor="middle" font-family="'Segoe UI', Arial, sans-serif" font-size="11" letter-spacing="5" fill="#8D9AAE">PREMIUM AUTOMOTIVE</text>`,
    '0 0 420 420'
  );
}

function logoMonoSvg() {
  return svgWrap(
    760,
    `  <g transform="translate(58 46) scale(2.7)">
    <polygon points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.8 17.6 L24 33.6 L31.2 17.6" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="260" y="118" font-family="'Segoe UI', Arial, sans-serif" font-size="62" font-weight="300" letter-spacing="18" fill="${INK}">VELORA</text>
  <text x="262" y="160" font-family="'Segoe UI', Tahoma, Arial, sans-serif" font-size="26" font-weight="600" fill="${INK}" direction="rtl">ولورا</text>
  <text x="380" y="158" font-family="'Segoe UI', Arial, sans-serif" font-size="12" letter-spacing="5" fill="${INK}">PREMIUM AUTOMOTIVE</text>`,
    '0 0 760 220'
  );
}

function ogCard() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.45" r="0.7">
      <stop offset="0" stop-color="#141B28"/>
      <stop offset="0.55" stop-color="#0B0E14"/>
      <stop offset="1" stop-color="#06080C"/>
    </radialGradient>
    <radialGradient id="warm" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#C8A24A" stop-opacity="0.24"/>
      <stop offset="1" stop-color="#C8A24A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="cool" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#6FC3FF" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#6FC3FF" stop-opacity="0"/>
    </radialGradient>
${gradientDefs()}
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <ellipse cx="280" cy="315" rx="360" ry="300" fill="url(#warm)"/>
  <ellipse cx="980" cy="360" rx="360" ry="280" fill="url(#cool)"/>
  ${emblemGroup('translate(122 166) scale(6.2)')}
  <text x="545" y="316" font-family="'Segoe UI', Arial, sans-serif" font-size="112" font-weight="300" letter-spacing="30" fill="${CREAM}">VELORA</text>
  <text x="550" y="374" font-family="'Segoe UI', Arial, sans-serif" font-size="21" letter-spacing="8" fill="#8D9AAE">PREMIUM AUTOMOTIVE</text>
  <rect x="550" y="404" width="394" height="1.5" fill="${GOLD}" opacity="0.5"/>
</svg>`;
}

function emailHeader() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101724"/>
      <stop offset="1" stop-color="#06080C"/>
    </linearGradient>
    <radialGradient id="warm" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#C8A24A" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#C8A24A" stop-opacity="0"/>
    </radialGradient>
${gradientDefs()}
  </defs>
  <rect width="1200" height="300" fill="url(#bg)"/>
  <ellipse cx="240" cy="150" rx="300" ry="190" fill="url(#warm)"/>
  ${emblemGroup('translate(88 72) scale(3.25)')}
  <text x="294" y="160" font-family="'Segoe UI', Arial, sans-serif" font-size="76" font-weight="300" letter-spacing="24" fill="${CREAM}">VELORA</text>
  <text x="300" y="212" font-family="'Segoe UI', Arial, sans-serif" font-size="18" letter-spacing="7" fill="#8D9AAE">PREMIUM AUTOMOTIVE</text>
  <rect x="300" y="238" width="520" height="2" fill="${GOLD}" opacity="0.55"/>
</svg>`;
}

function writeRaw(name, content) {
  writeFileSync(resolve(outDir, name), content, 'utf8');
  console.log(`wrote public/${name}`);
}

async function writePng(name, svg, width, height) {
  await sharp(Buffer.from(svg)).resize(width, height).png().toFile(resolve(outDir, name));
  console.log(`wrote public/${name} (${width}x${height})`);
}

writeRaw('favicon.svg', adaptiveFaviconSvg());
writeRaw('favicon-dark.svg', faviconSvg({ background: DARK, ring: darkRing, core: darkCore }));
writeRaw('favicon-light.svg', faviconSvg({ background: LIGHT, ring: lightRing, core: lightCore }));
writeRaw('monogram.svg', monogramSvg());
writeRaw('logo-horizontal.svg', logoHorizontalSvg());
writeRaw('logo-vertical.svg', logoVerticalSvg());
writeRaw('logo-mono.svg', logoMonoSvg());

await writePng('icon-192.png', emblemSvg(512, { radius: 112 }), 192, 192);
await writePng('icon-512.png', emblemSvg(512, { radius: 112 }), 512, 512);
await writePng('maskable-512.png', emblemSvg(512, { radius: 0, emblemScale: 0.56, glow: false }), 512, 512);
await writePng('apple-touch-icon.png', emblemSvg(512, { radius: 0, emblemScale: 0.72 }), 180, 180);
await writePng('monogram-512.png', monogramSvg(), 512, 512);
await writePng('email-header.png', emailHeader(), 1200, 300);
await writePng('og-image.png', ogCard(), 1200, 630);
