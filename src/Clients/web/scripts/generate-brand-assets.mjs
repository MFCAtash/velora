#!/usr/bin/env node
/**
 * Deterministic raster brand assets derived from the Prism Emblem (concept B).
 * Writes PWA icons, apple-touch-icon and the default Open Graph card into public/.
 * Run from src/Clients/web: `pnpm run brand:assets`.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve('public');
mkdirSync(outDir, { recursive: true });

function emblem(size, { radius = size * 0.22, emblemScale = 0.76, glow = true } = {}) {
  const inset = (size * (1 - emblemScale)) / 2;
  const scale = (size * emblemScale) / 48;
  const r = Math.max(0, radius);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <defs>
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
  <rect width="${size}" height="${size}" rx="${r}" fill="#0B0E14"/>
  ${glow ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.44}" fill="url(#halo)"/>` : ''}
  <g transform="translate(${inset} ${inset}) scale(${scale})">
    <circle cx="24" cy="24" r="20.5" fill="none" stroke="url(#ring)" stroke-width="0.55" stroke-linecap="round" stroke-dasharray="10 22" opacity="0.6"/>
    <polygon points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.8 17.6 L24 33.6 L31.2 17.6" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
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
  <rect width="1200" height="630" fill="url(#bg)"/>
  <ellipse cx="280" cy="315" rx="360" ry="300" fill="url(#warm)"/>
  <ellipse cx="980" cy="360" rx="360" ry="280" fill="url(#cool)"/>
  <g transform="translate(122 166) scale(6.2)">
    <circle cx="24" cy="24" r="20.5" fill="none" stroke="url(#ring)" stroke-width="0.55" stroke-linecap="round" stroke-dasharray="10 22" opacity="0.6"/>
    <polygon points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14" fill="none" stroke="url(#ring)" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.8 17.6 L24 33.6 L31.2 17.6" fill="none" stroke="url(#core)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="545" y="316" font-family="'Segoe UI', Arial, sans-serif" font-size="112" font-weight="300" letter-spacing="30" fill="#F4EAD4">VELORA</text>
  <text x="550" y="374" font-family="'Segoe UI', Arial, sans-serif" font-size="21" letter-spacing="8" fill="#8D9AAE">PREMIUM AUTOMOTIVE</text>
  <rect x="550" y="404" width="394" height="1.5" fill="#C8A24A" opacity="0.5"/>
</svg>`;
}

async function writePng(name, svg, width, height) {
  await sharp(Buffer.from(svg)).resize(width, height).png().toFile(resolve(outDir, name));
  console.log(`wrote public/${name} (${width}x${height})`);
}

await writePng('icon-192.png', emblem(512, { radius: 112 }), 192, 192);
await writePng('icon-512.png', emblem(512, { radius: 112 }), 512, 512);
await writePng('maskable-512.png', emblem(512, { radius: 0, emblemScale: 0.56, glow: false }), 512, 512);
await writePng('apple-touch-icon.png', emblem(512, { radius: 0, emblemScale: 0.72 }), 180, 180);
await writePng('og-image.png', ogCard(), 1200, 630);
