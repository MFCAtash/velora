#!/usr/bin/env node
/**
 * Deterministic VELORA cover/poster generator.
 *
 * Produces:
 *   docs/covers/velora-hero-cover.webp          top README cover
 *   docs/covers/pages/NN-slug.webp              one cover for every route/page
 *   docs/covers/themes/NN-slug.webp             one poster for every theme
 *   docs/covers/gallery/*.webp                  contact sheets for the README gallery
 *
 * The artwork is original vector illustration composed with the real self-hosted
 * Amiri, Cormorant Garamond and DM Sans files, palette tokens from `themes.ts`,
 * and bilingual copy extracted from `messages.ts`.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const webRoot = path.resolve(repoRoot, 'src', 'Clients', 'web');
const outRoot = path.resolve(repoRoot, 'docs', 'covers');
const pagesDir = path.join(outRoot, 'pages');
const themesDir = path.join(outRoot, 'themes');
const galleryDir = path.join(outRoot, 'gallery');
for (const dir of [outRoot, pagesDir, themesDir, galleryDir]) mkdirSync(dir, { recursive: true });

const requireFromWeb = createRequire(path.resolve(webRoot, 'package.json'));
const { chromium } = requireFromWeb('@playwright/test');
const sharp = requireFromWeb('sharp');

// ---------- Source parsing ----------
const messagesSource = readFileSync(path.resolve(webRoot, 'src', 'i18n', 'messages.ts'), 'utf8');
const lineRe = /^\s*'([^']+)':\s*'((?:\\'|[^'])*)'\s*,?\s*$/;
function parseDictionary(startMarker, endMarker) {
  const start = messagesSource.indexOf(startMarker);
  const end = endMarker ? messagesSource.indexOf(endMarker, start) : messagesSource.length;
  const map = new Map();
  for (const line of messagesSource.slice(start, end).split(/\r?\n/)) {
    const match = line.match(lineRe);
    if (match) map.set(match[1], match[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
  }
  return map;
}
const fa = parseDictionary('export const fa = {', '} as const;');
const en = parseDictionary('export const en: Record<MessageKey, string> = {', null);
for (const [key, value] of en) if (fa.has(key) === false) throw new Error(`Missing fa key ${key}`);

const themesSource = readFileSync(path.resolve(webRoot, 'src', 'theme', 'themes.ts'), 'utf8');
const themeIdsBlock = themesSource.match(/export const themeIds = \[([\s\S]*?)\] as const;/)?.[1] ?? '';
const themeIds = [...themeIdsBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const swatchBlock = themesSource.match(/export const themeSwatches:[\s\S]*?= \{([\s\S]*?)\n\};/)?.[1] ?? '';
const swatches = new Map();
for (const line of swatchBlock.split(/\r?\n/)) {
  const m = line.match(/^\s*'?([a-z0-9-]+)'?:\s*\{\s*core:\s*'([^']+)',\s*edge:\s*'([^']+)',\s*accent:\s*'([^']+)'\s*\}/);
  if (m) swatches.set(m[1], { core: m[2], edge: m[3], accent: m[4] });
}
for (const id of themeIds) if (!swatches.has(id)) throw new Error(`Missing swatch for ${id}`);

const themeLabels = themeIds.map((id) => ({
  id,
  en: en.get(`theme.${id}`) ?? id,
  fa: fa.get(`theme.${id}`) ?? id,
  ...swatches.get(id),
}));
const themeById = new Map(themeLabels.map((t, index) => [t.id, { ...t, index }]));

// ---------- Palettes ----------
function hexToRgb(hex) {
  const n = hex.replace('#', '');
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function mix(a, b, amount) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const c = (x, y) => Math.round(x + (y - x) * amount).toString(16).padStart(2, '0');
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`;
}
function tile(id) {
  const t = themeById.get(id) ?? themeLabels[0];
  const dark = luminance(t.core) < 0.42;
  const ink = dark ? '#f7f2e7' : '#18140f';
  const muted = dark ? mix(ink, t.core, 0.38) : mix(ink, t.core, 0.36);
  const surface = dark ? mix(t.core, '#ffffff', 0.06) : mix(t.core, '#ffffff', 0.55);
  return { ...t, dark, ink, muted, surface, line: dark ? 'rgba(255,255,255,0.16)' : 'rgba(20,15,10,0.16)' };
}

// ---------- Typography / layout helpers ----------
function esc(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function truncate(value, max) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}
function pickSize(text, normal, small, tiny, thresholds = [34, 58]) {
  const n = String(text ?? '').length;
  if (n > thresholds[1]) return tiny;
  if (n > thresholds[0]) return small;
  return normal;
}

// ---------- Brand mark ----------
function markSvg(accent, size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="mark-${accent.replace('#', '')}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f6e7bb"/><stop offset="0.55" stop-color="${accent}"/><stop offset="1" stop-color="#6fc3ff"/>
      </linearGradient>
    </defs>
    <polygon points="24,3 43,13.5 43,34.5 24,45 5,34.5 5,13.5" fill="none" stroke="url(#mark-${accent.replace('#', '')})" stroke-width="1.8"/>
    <path d="M16 17 L24 34 L32 17" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

// ---------- Original vector car illustrations ----------
function carSvg(kind, accent, dark, uid, scale = 1) {
  const bodyLight = dark ? mix(accent, '#ffffff', 0.08) : mix(accent, '#ffffff', 0.18);
  const bodyDark = dark ? mix('#0b0e14', accent, 0.16) : mix('#4a4134', accent, 0.2);
  const glassTop = dark ? mix('#cfe4ff', '#0b0e14', 0.42) : mix('#e6f2ff', '#0b0e14', 0.32);
  const glassBottom = dark ? mix('#4f6f95', '#0b0e14', 0.55) : mix('#7c94ad', '#0b0e14', 0.35);
  const rim = dark ? '#d7deea' : '#2b2a28';
  const spec = {
    coupe: {
      body: 'M 34 184 C 45 158 88 141 150 132 C 208 108 288 94 374 101 C 444 106 494 121 551 132 C 601 140 652 154 681 173 L 694 187 C 702 199 694 210 674 210 L 58 210 C 38 210 26 198 34 184 Z',
      glass: 'M 196 132 C 246 111 309 104 372 109 C 421 113 462 124 499 133 L 468 158 L 221 158 Z',
      wheelA: 162, wheelB: 552, wheelY: 205, wheelR: 42,
      highlight: 'M 66 176 C 180 155 414 145 648 166',
      intake: 'M 300 188 L 348 188',
      head: 'M 664 170 L 686 181 L 666 183 Z',
      tail: 'M 38 177 L 58 168 L 56 178 Z'
    },
    sedan: {
      body: 'M 30 184 C 44 158 86 142 150 134 C 208 112 280 94 362 99 C 430 103 490 122 552 133 C 604 141 656 154 683 173 L 695 187 C 703 199 695 210 675 210 L 56 210 C 36 210 24 198 30 184 Z',
      glass: 'M 202 132 C 255 111 318 104 372 108 C 424 112 466 124 506 134 L 474 158 L 228 158 Z',
      wheelA: 160, wheelB: 556, wheelY: 205, wheelR: 42,
      highlight: 'M 62 176 C 180 155 416 146 650 167',
      intake: 'M 292 188 L 350 188',
      head: 'M 667 170 L 688 181 L 668 184 Z',
      tail: 'M 34 176 L 55 167 L 53 178 Z'
    },
    hyper: {
      body: 'M 24 187 C 58 166 120 151 198 143 C 262 121 350 103 440 109 C 512 114 578 136 638 158 L 696 177 C 705 183 702 197 684 202 L 60 203 C 38 203 20 196 24 187 Z',
      glass: 'M 236 140 C 292 119 372 111 438 120 L 472 140 L 300 154 Z',
      wheelA: 154, wheelB: 566, wheelY: 204, wheelR: 43,
      highlight: 'M 56 179 C 190 158 448 148 662 170',
      intake: 'M 336 190 L 414 190',
      wing: 'M 420 125 L 448 82 L 566 88 L 572 97 L 468 95 L 448 126 Z',
      head: 'M 671 172 L 691 183 L 671 186 Z',
      tail: 'M 28 180 L 50 170 L 48 182 Z'
    },
    suv: {
      body: 'M 30 190 C 34 158 54 126 92 118 L 144 110 L 202 74 C 262 64 372 66 436 80 L 510 112 L 618 130 C 664 140 694 158 698 182 L 700 200 C 700 211 690 216 670 216 L 58 216 C 36 216 26 206 30 190 Z',
      glass: 'M 168 114 L 212 82 C 270 74 362 76 424 89 L 478 116 Z',
      wheelA: 162, wheelB: 562, wheelY: 211, wheelR: 47,
      highlight: 'M 58 181 C 200 158 474 152 676 178',
      intake: 'M 300 198 L 366 198',
      head: 'M 668 178 L 690 189 L 670 192 Z',
      tail: 'M 36 180 L 58 171 L 56 184 Z'
    },
    roadster: {
      body: 'M 30 184 C 46 162 92 148 160 140 C 214 128 270 127 326 128 L 398 112 C 450 123 506 132 558 140 C 610 148 660 160 686 177 L 696 190 C 702 201 692 210 672 210 L 56 210 C 36 210 24 198 30 184 Z',
      glass: 'M 320 128 L 398 111 L 430 130 L 342 140 Z',
      wheelA: 164, wheelB: 558, wheelY: 205, wheelR: 42,
      highlight: 'M 60 178 C 190 158 430 152 656 171',
      intake: 'M 286 190 L 346 190',
      head: 'M 668 173 L 690 184 L 669 187 Z',
      tail: 'M 34 178 L 56 168 L 54 180 Z'
    },
    offroad: {
      body: 'M 28 190 C 32 154 52 118 92 110 L 132 106 L 180 64 C 250 54 378 56 446 70 L 520 104 L 620 122 C 666 134 696 154 700 180 L 702 200 C 702 213 690 218 670 218 L 58 218 C 36 218 24 206 28 190 Z',
      glass: 'M 154 108 L 190 72 C 252 64 368 66 434 78 L 494 108 Z',
      wheelA: 158, wheelB: 566, wheelY: 213, wheelR: 50,
      highlight: 'M 56 180 C 200 156 478 150 680 178',
      intake: 'M 292 200 L 372 200',
      head: 'M 670 176 L 692 188 L 672 191 Z',
      tail: 'M 34 180 L 58 170 L 56 184 Z',
      roofRack: 'M 176 61 L 436 65 M 194 58 L 194 67 M 290 58 L 290 66 M 390 60 L 390 68'
    }
  }[kind] ?? null;
  const p = spec ?? { body: '', glass: '', wheelA: 160, wheelB: 556, wheelY: 205, wheelR: 42 };
  const wheel = (cx) => `<g>
      <circle cx="${cx}" cy="${p.wheelY}" r="${p.wheelR + 6}" fill="#05070b" opacity="0.96"/>
      <circle cx="${cx}" cy="${p.wheelY}" r="${p.wheelR}" fill="#0b0d12"/>
      <circle cx="${cx}" cy="${p.wheelY}" r="${p.wheelR * 0.62}" fill="none" stroke="${rim}" stroke-width="4" opacity="0.9"/>
      <circle cx="${cx}" cy="${p.wheelY}" r="${p.wheelR * 0.56}" fill="none" stroke="${accent}" stroke-width="2" opacity="0.85"/>
      ${Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        const x1 = cx + Math.cos(angle) * p.wheelR * 0.17;
        const y1 = p.wheelY + Math.sin(angle) * p.wheelR * 0.17;
        const x2 = cx + Math.cos(angle) * p.wheelR * 0.54;
        const y2 = p.wheelY + Math.sin(angle) * p.wheelR * 0.54;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${rim}" stroke-width="3" stroke-linecap="round" opacity="0.72"/>`;
      }).join('')}
      <circle cx="${cx}" cy="${p.wheelY}" r="${p.wheelR * 0.16}" fill="${accent}"/>
    </g>`;
  return `<svg class="car" viewBox="0 0 720 270" width="100%" height="100%" aria-hidden="true" style="overflow:visible">
    <defs>
      <linearGradient id="body-${uid}" x1="0" y1="0" x2="0.15" y2="1">
        <stop offset="0" stop-color="${bodyLight}"/>
        <stop offset="0.36" stop-color="${accent}"/>
        <stop offset="0.72" stop-color="${bodyDark}"/>
        <stop offset="1" stop-color="${dark ? '#05070b' : '#1c1a16'}"/>
      </linearGradient>
      <linearGradient id="glass-${uid}" x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0" stop-color="${glassTop}" stop-opacity="0.96"/>
        <stop offset="1" stop-color="${glassBottom}" stop-opacity="0.92"/>
      </linearGradient>
      <linearGradient id="beam-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff6d8" stop-opacity="0.95"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </linearGradient>
      <filter id="soft-${uid}" x="-30%" y="-30%" width="160%" height="180%">
        <feGaussianBlur stdDeviation="16"/>
      </filter>
    </defs>
    <ellipse cx="368" cy="236" rx="300" ry="20" fill="#000" opacity="${dark ? 0.55 : 0.2}" filter="url(#soft-${uid})"/>
    ${p.wing ? `<path d="${p.wing}" fill="url(#body-${uid})" stroke="${mix(accent, '#ffffff', 0.25)}" stroke-width="1.5"/>` : ''}
    ${p.roofRack ? `<path d="${p.roofRack}" fill="none" stroke="${rim}" stroke-width="4" stroke-linecap="round" opacity="0.8"/>` : ''}
    <path d="${p.body}" fill="url(#body-${uid})" stroke="${mix(accent, '#ffffff', 0.34)}" stroke-width="1.4"/>
    <path d="${p.glass}" fill="url(#glass-${uid})" stroke="${mix('#ffffff', accent, 0.35)}" stroke-width="1.2" opacity="0.95"/>
    <path d="M 330 134 L 330 158" stroke="${dark ? '#0b0e14' : '#3a342b'}" stroke-width="3" opacity="0.55"/>
    <path d="${p.highlight}" fill="none" stroke="${mix('#ffffff', accent, 0.12)}" stroke-width="2.2" opacity="0.55" stroke-linecap="round"/>
    <path d="${p.intake}" fill="none" stroke="${dark ? '#05070b' : '#2a251d'}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
    ${wheel(p.wheelA)}
    ${wheel(p.wheelB)}
    <path d="${p.head}" fill="#fff7da"/>
    <path d="${p.tail}" fill="${mix('#ff4d3d', accent, 0.3)}"/>
    <path d="M 686 178 L 720 186 L 720 202 L 686 188 Z" fill="url(#beam-${uid})" opacity="${dark ? 0.55 : 0.25}"/>
    <path d="M 58 194 C 210 204 490 204 656 194" fill="none" stroke="${dark ? '#ffffff' : '#1a1712'}" stroke-width="1.3" opacity="0.2"/>
  </svg>`;
}

// ---------- Background motifs ----------
function motifSvg(motif, w, h, accent, ink, dark, uid) {
  const low = dark ? 0.46 : 0.34;
  const mid = dark ? 0.2 : 0.16;
  const base = (() => {
    switch (motif) {
      case 'arch':
        return `<path d="M ${w * 0.56} ${h * 0.86} L ${w * 0.56} ${h * 0.34} C ${w * 0.56} ${h * 0.1} ${w * 0.72} ${h * 0.06} ${w * 0.79} ${h * 0.08} C ${w * 0.88} ${h * 0.1} ${w * 0.98} ${h * 0.22} ${w * 0.98} ${h * 0.42} L ${w * 0.98} ${h * 0.86}" fill="none" stroke="${accent}" stroke-width="2" opacity="${low}"/>
          <path d="M ${w * 0.6} ${h * 0.86} L ${w * 0.6} ${h * 0.4} C ${w * 0.6} ${h * 0.22} ${w * 0.72} ${h * 0.16} ${w * 0.79} ${h * 0.16} C ${w * 0.88} ${h * 0.18} ${w * 0.94} ${h * 0.28} ${w * 0.94} ${h * 0.45} L ${w * 0.94} ${h * 0.86}" fill="none" stroke="${accent}" stroke-width="1" opacity="${mid}"/>
          ${Array.from({ length: 7 }, (_, i) => `<path d="M ${w * 0.6} ${h * (0.22 + i * 0.085)} Q ${w * 0.79} ${h * (0.1 + i * 0.085)} ${w * 0.94} ${h * (0.28 + i * 0.085)}" fill="none" stroke="${accent}" stroke-width="1" opacity="${mid}"/>`).join('')}`;
      case 'girih': {
        const star = (x, y, r) => Array.from({ length: 16 }, (_, i) => {
          const angle = (i / 16) * Math.PI * 2;
          const radius = i % 2 === 0 ? r : r * 0.62;
          return `${(x + Math.cos(angle) * radius).toFixed(1)},${(y + Math.sin(angle) * radius).toFixed(1)}`;
        }).join(' ');
        return Array.from({ length: 5 }, (_, row) => Array.from({ length: 7 }, (_, col) => {
          const x = w * 0.58 + col * w * 0.095 + (row % 2 ? w * 0.047 : 0);
          const y = h * 0.15 + row * h * 0.17;
          return `<polygon points="${star(x, y, h * 0.07)}" fill="none" stroke="${accent}" stroke-width="1.1" opacity="${row < 2 ? low : mid}"/>`;
        }).join('')).join('');
      }
      case 'grid':
        return Array.from({ length: 12 }, (_, i) => `<line x1="${w * (0.48 + i * 0.05)}" y1="${h * 0.12}" x2="${w * (0.28 + i * 0.085)}" y2="${h * 0.92}" stroke="${accent}" stroke-width="1" opacity="${mid}"/>`).join('') +
          Array.from({ length: 7 }, (_, i) => `<line x1="${w * 0.45}" y1="${h * (0.46 + i * 0.065)}" x2="${w}" y2="${h * (0.46 + i * 0.065)}" stroke="${accent}" stroke-width="1" opacity="${mid}"/>`).join('');
      case 'waves':
        return Array.from({ length: 9 }, (_, i) => `<path d="M ${w * 0.45} ${h * (0.55 + i * 0.055)} C ${w * 0.55} ${h * (0.45 + i * 0.055)} ${w * 0.65} ${h * (0.65 + i * 0.055)} ${w * 0.75} ${h * (0.55 + i * 0.055)} S ${w * 0.9} ${h * (0.44 + i * 0.055)} ${w} ${h * (0.5 + i * 0.055)}" fill="none" stroke="${accent}" stroke-width="1.2" opacity="${i % 2 ? mid : low}"/>`).join('');
      case 'dunes':
        return `<path d="M ${w * 0.42} ${h} C ${w * 0.56} ${h * 0.7} ${w * 0.68} ${h * 0.86} ${w * 0.76} ${h * 0.7} C ${w * 0.85} ${h * 0.53} ${w * 0.93} ${h * 0.68} ${w} ${h * 0.62} L ${w} ${h} Z" fill="${accent}" opacity="${dark ? 0.12 : 0.1}"/>
          <path d="M ${w * 0.48} ${h * 0.94} C ${w * 0.62} ${h * 0.7} ${w * 0.74} ${h * 0.86} ${w * 0.86} ${h * 0.68} C ${w * 0.92} ${h * 0.6} ${w * 0.97} ${h * 0.64} ${w} ${h * 0.6}" fill="none" stroke="${accent}" stroke-width="1.4" opacity="${low}"/>
          ${Array.from({ length: 5 }, (_, i) => `<path d="M ${w * 0.55} ${h * (0.76 + i * 0.04)} Q ${w * 0.76} ${h * (0.62 + i * 0.04)} ${w} ${h * (0.76 + i * 0.04)}" fill="none" stroke="${accent}" stroke-width="1" opacity="${mid}"/>`).join('')}`;
      case 'radar':
        return [0.17, 0.27, 0.37, 0.48].map((r, i) => `<circle cx="${w * 0.78}" cy="${h * 0.54}" r="${h * r}" fill="none" stroke="${accent}" stroke-width="1.2" opacity="${i % 2 ? mid : low}"/>`).join('') +
          `<line x1="${w * 0.78}" y1="${h * 0.54}" x2="${w * 0.92}" y2="${h * 0.2}" stroke="${accent}" stroke-width="2" opacity="${low}"/>
           <circle cx="${w * 0.88}" cy="${h * 0.31}" r="5" fill="${accent}" opacity="0.85"/>`;
      case 'columns':
        return Array.from({ length: 12 }, (_, i) => {
          const x = w * 0.54 + i * w * 0.036;
          const hh = h * (0.16 + ((i * 37) % 45) / 100);
          return `<rect x="${x}" y="${h * 0.84 - hh}" width="${w * 0.018}" height="${hh}" rx="3" fill="${accent}" opacity="${i % 3 === 0 ? low : mid}"/>`;
        }).join('') + `<line x1="${w * 0.52}" y1="${h * 0.84}" x2="${w * 0.98}" y2="${h * 0.84}" stroke="${accent}" stroke-width="1.2" opacity="${low}"/>`;
      case 'rings':
        return [0.2, 0.32, 0.44].map((r, i) => `<ellipse cx="${w * 0.8}" cy="${h * 0.5}" rx="${w * r * 0.8}" ry="${h * r}" fill="none" stroke="${accent}" stroke-width="1.1" opacity="${i % 2 ? mid : low}" transform="rotate(-18 ${w * 0.8} ${h * 0.5})"/>`).join('') +
          `<circle cx="${w * 0.8}" cy="${h * 0.5}" r="${h * 0.14}" fill="none" stroke="${accent}" stroke-width="1.4" opacity="${low}"/>`;
      case 'route':
        return `<path d="M ${w * 0.5} ${h * 0.72} C ${w * 0.62} ${h * 0.36} ${w * 0.72} ${h * 0.84} ${w * 0.84} ${h * 0.42} S ${w * 0.92} ${h * 0.3} ${w} ${h * 0.38}" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="7 9" opacity="${low}"/>
          ${[0.5, 0.64, 0.78, 0.92].map((x, i) => `<circle cx="${w * x}" cy="${h * (0.72 - i * 0.08)}" r="7" fill="${dark ? '#0b0e14' : '#fffdf7'}" stroke="${accent}" stroke-width="2" opacity="${low}"/>`).join('')}`;
      case 'stars':
        return Array.from({ length: 34 }, (_, i) => {
          const x = w * 0.45 + ((i * 137.5) % 55) / 100 * w * 0.55;
          const y = h * 0.08 + ((i * 71.3) % 60) / 100 * h * 0.62;
          const r = i % 5 === 0 ? 2.2 : 1.1;
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${i % 4 === 0 ? '#fff4d0' : accent}" opacity="${i % 3 ? 0.55 : 0.9}"/>`;
        }).join('') + `<path d="M ${w * 0.56} ${h * 0.22} L ${w * 0.68} ${h * 0.15} L ${w * 0.78} ${h * 0.24} L ${w * 0.9} ${h * 0.18}" fill="none" stroke="${accent}" stroke-width="1" opacity="${mid}"/>`;
      case 'frame':
        return `<rect x="${w * 0.5}" y="${h * 0.12}" width="${w * 0.44}" height="${h * 0.74}" fill="none" stroke="${accent}" stroke-width="1.4" opacity="${low}"/>
          <rect x="${w * 0.515}" y="${h * 0.15}" width="${w * 0.41}" height="${h * 0.68}" fill="none" stroke="${accent}" stroke-width="0.8" opacity="${mid}"/>
          ${[0, 1, 2, 3].map((i) => `<path d="M ${w * (0.5 + i * 0.005)} ${h * (0.12 + i * 0.01)} l ${w * 0.03} 0 M ${w * (0.5 + i * 0.005)} ${h * (0.12 + i * 0.01)} l 0 ${h * 0.035}" stroke="${accent}" stroke-width="1.3" opacity="${low}"/>`).join('')}`;
      case 'editorial':
        return `<g opacity="${dark ? 0.1 : 0.08}" fill="none" stroke="${ink}" stroke-width="1"><line x1="${w * 0.55}" y1="${h * 0.2}" x2="${w * 0.95}" y2="${h * 0.2}"/><line x1="${w * 0.55}" y1="${h * 0.26}" x2="${w * 0.95}" y2="${h * 0.26}"/><line x1="${w * 0.55}" y1="${h * 0.32}" x2="${w * 0.88}" y2="${h * 0.32}"/><line x1="${w * 0.55}" y1="${h * 0.38}" x2="${w * 0.95}" y2="${h * 0.38}"/></g>
          <text x="${w * 0.52}" y="${h * 0.72}" font-family="Georgia, serif" font-size="${h * 0.52}" fill="none" stroke="${accent}" stroke-width="1" opacity="${dark ? 0.28 : 0.22}">V</text>`;
      default:
        return '';
    }
  })();
  return `<svg class="motif" viewBox="0 0 ${w} ${h}" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <radialGradient id="glow-${uid}" cx="0.78" cy="0.42" r="0.62">
        <stop offset="0" stop-color="${accent}" stop-opacity="${dark ? 0.28 : 0.2}"/>
        <stop offset="0.55" stop-color="${accent}" stop-opacity="${dark ? 0.07 : 0.05}"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="floor-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${accent}" stop-opacity="0"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="${dark ? 0.22 : 0.14}"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#glow-${uid})"/>
    ${base}
    <rect x="0" y="${h * 0.78}" width="${w}" height="${h * 0.22}" fill="url(#floor-${uid})"/>
  </svg>`;
}

// ---------- Theme poster ----------
const themeMotifs = ['girih', 'arch', 'rings', 'dunes', 'grid', 'stars', 'waves', 'frame', 'radar', 'columns', 'route', 'editorial'];
const carKinds = ['coupe', 'hyper', 'sedan', 'suv', 'roadster', 'offroad'];
const poly = ['Obsidian', 'Sapphire', 'Rosso', 'Emerald', 'Bronze', 'Amethyst', 'Monaco', 'Carbon', 'Bordeaux', 'Teal', 'Aurora', 'Nebula', 'Voltage', 'Ember', 'Solar', 'Magenta', 'Indigo', 'Copper', 'Holo', 'Solaris', 'Abyss', 'Titanium', 'Velvet', 'Liquid Chrome', 'Prism Refract', 'Sakura Noir', 'Ocean Abyss', 'Volcanic Ash', 'Patina Copper', 'Lunar Silver', 'Neon Grid', 'Royal Garnet', 'Celestial Gold', 'Pearl Daylight', 'Ivory Sand', 'Orosi Night', 'Zarrin Qalam', 'Abnus Silver', 'Anar Yalda', 'Mah Kavir', 'Sahar Baran', 'Firouzeh Dawn'];
void poly;

function themeCoverHtml(t) {
  const p = tile(t.id);
  const uid = `th${t.index}`;
  const motif = themeMotifs[t.index % themeMotifs.length];
  const car = carKinds[(t.index + 1) % carKinds.length];
  const number = String(t.index + 1).padStart(2, '0');
  return `<div class="cover theme-cover" style="--core:${p.core};--edge:${p.edge};--accent:${p.accent};--ink:${p.ink};--muted:${p.muted};--surface:${p.surface};--line:${p.line}">
    <div class="bg">${motifSvg(motif, 800, 1000, p.accent, p.ink, p.dark, uid)}</div>
    <header class="t-top">
      <span class="brand">${markSvg(p.accent, 22)} VELORA</span>
      <span class="t-index">THEME  / </span>
    </header>
    <div class="t-copy">
      <div class="t-kicker">${p.dark ? 'DARK PALETTE' : 'LIGHT PALETTE'} · ${esc(t.id)}</div>
      <div class="t-en">${esc(t.en)}</div>
      <div class="t-fa" dir="rtl">${esc(t.fa)}</div>
      <div class="t-swatches">
        <i style="background:${p.core}"></i><i style="background:${p.edge}"></i><i style="background:${p.accent}"></i><i style="background:${p.ink}"></i>
      </div>
      <div class="t-hex">${p.core.toUpperCase()} · ${p.edge.toUpperCase()} · ${p.accent.toUpperCase()}</div>
    </div>
    <div class="t-art">${carSvg(car, p.accent, p.dark, uid, 1)}</div>
    <footer class="t-foot"><span>VELORA THEME STUDIO</span><span>${esc(t.id)}</span></footer>
  </div>`;
}

// ---------- Page covers ----------
const pages = [
  { slug: 'home', route: '/', theme: 'obsidian', motif: 'arch', car: 'hyper', layout: 'centered', kicker: 'PREMIUM AUTOMOTIVE · BILINGUAL', enTitle: 'VELORA', faTitle: 'ولورا', enSub: 'Premium cars, chosen with confidence.', faSub: 'خودروی ممتاز، انتخابی مطمئن', chips: ['Bilingual FA / EN', '42 themes', 'Catalog · Compare · Commerce'] },
  { slug: 'catalog', route: '/catalog', theme: 'zarrin-qalam', motif: 'grid', car: 'sedan', titleKey: 'catalogPage.title', subKey: 'catalogPage.lead', chips: ['Search', 'Filters', 'Brands'] },
  { slug: 'vehicle-detail', route: '/vehicles/:slug', theme: 'titanium', motif: 'editorial', car: 'coupe', kicker: 'SPECIFICATIONS · PROVENANCE', enTitle: 'Vehicle dossier', faTitle: 'پروندهٔ خودرو', enSub: 'Specifications, trims, media and provenance in one calm view.', faSub: 'مشخصات، تیپ‌ها، رسانه و منبع داده در یک نمای روشن.', chips: ['Specs', 'Media', 'Price history'] },
  { slug: 'listing-detail', route: '/listings/:reference', theme: 'bronze', motif: 'frame', car: 'suv', kicker: 'PUBLIC LISTING', enTitle: 'Listing detail', faTitle: 'جزئیات آگهی', enSub: 'Price status, seller facts and readiness with transparent provenance.', faSub: 'وضعیت قیمت، مشخصات فروشنده و آمادگی انتشار با منبع شفاف.', chips: ['Reference price', 'Readiness', 'Provenance'] },
  { slug: 'compare', route: '/compare', theme: 'sapphire', motif: 'columns', car: 'coupe', titleKey: 'compare.title', subKey: 'compare.subtitle', chips: ['Side by side', 'Differences', 'Decision support'] },
  { slug: 'favorites', route: '/favorites', theme: 'anar-yalda', motif: 'girih', car: 'roadster', kicker: 'SAVED CARS', enTitle: 'Favorites & saved cars', faTitle: 'علاقه‌مندی‌ها و خودروهای ذخیره‌شده', enSub: 'Keep a shortlist, share it and return to it on any device.', faSub: 'فهرست کوتاه خود را نگه دارید، به اشتراک بگذارید و روی هر دستگاه بازگردید.', chips: ['Shortlist', 'Share link', 'Compare'] },
  { slug: 'garage', route: '/garage', theme: 'orosi-night', motif: 'arch', car: 'suv', titleKey: 'garage.title', subKey: 'garage.subtitle', chips: ['Collections', 'Notes', 'Saved searches'] },
  { slug: 'alerts', route: '/alerts', theme: 'aqueous', motif: 'radar', car: 'sedan', titleKey: 'alerts.title', subKey: 'alerts.subtitle', chips: ['Rules', 'Notifications', 'No duplicates'] },
  { slug: 'orders', route: '/orders', theme: 'sahar-baran', motif: 'route', car: 'sedan', titleKey: 'orders.track.title', subKey: 'orders.track.subtitle', chips: ['Timeline', 'Delivery', 'Showroom'] },
  { slug: 'account', route: '/account', theme: 'abnus-silver', motif: 'frame', car: 'coupe', titleKey: 'account.title', subKeyKey: null, enSub: 'Profile, password, passkeys, active sessions and privacy controls.', faSub: 'پروفایل، رمز عبور، کلیدهای عبور، نشست‌های فعال و کنترل‌های حریم خصوصی.', chips: ['MFA', 'Sessions', 'Privacy'] },
  { slug: 'payments', route: '/payments/:id', theme: 'emerald', motif: 'rings', car: 'sedan', titleKey: 'payments.title', enSub: 'Follow payment status from initiation to confirmation.', faSub: 'وضعیت پرداخت را از آغاز تا تأیید نهایی پیگیری کنید.', chips: ['Status', 'Receipt', 'Audit trail'] },
  { slug: 'admin', route: '/admin', theme: 'carbon', motif: 'columns', car: 'hyper', titleKey: 'admin.title', subKey: 'admin.subtitle', chips: ['Cockpit', 'Media', 'Publishing'] },
  { slug: 'crm', route: '/crm', theme: 'indigo', motif: 'grid', car: 'suv', titleKey: 'crm.title', subKey: 'crm.subtitle', chips: ['Pipeline', 'Leads', 'Quotations'] },
  { slug: 'sales', route: '/sales', theme: 'monaco', motif: 'editorial', car: 'coupe', titleKey: 'sales.title', subKey: 'sales.subtitle', chips: ['Purchase request', 'Human review', 'Quote'] },
  { slug: 'sell', route: '/sell', theme: 'copper', motif: 'frame', car: 'offroad', titleKey: 'seller.title', subKey: 'seller.subtitle', chips: ['Smart paste', 'Photos', 'Staff review'] },
  { slug: 'articles', route: '/articles', theme: 'ivory-sand', motif: 'editorial', car: 'roadster', titleKey: 'articles.title', subKey: 'articles.subtitle', chips: ['Guides', 'FA / EN', 'Offline pack'] },
  { slug: 'article-reader', route: '/articles/:slug', theme: 'pearl-daylight', motif: 'editorial', car: 'sedan', kicker: 'EDITORIAL READER', enTitle: 'Editorial reader', faTitle: 'خواندن مقاله', enSub: 'Original VELORA guides with reading progress and offline support.', faSub: 'راهنماهای اصیل VELORA با پیشرفت مطالعه و پشتیبانی آفلاین.', chips: ['Reading progress', 'Offline pack', 'Bilingual'] },
  { slug: 'offline', route: '/offline', theme: 'abyss', motif: 'radar', car: 'suv', titleKey: 'offline.title', subKey: 'offline.subtitle', chips: ['Opt-in pack', 'Public articles', 'No PII'] },
  { slug: 'about', route: '/about', theme: 'celestial-gold', motif: 'stars', car: 'coupe', titleKey: 'aboutPage.title', subKey: 'aboutPage.lead', chips: ['Data honesty', 'Curated choice', 'Human guidance'] },
  { slug: 'styleguide', route: '/styleguide', theme: 'prism-refract', motif: 'rings', car: 'hyper', titleKey: 'styleGuide.title', enSub: 'Theme studio, contrast checks, brand marks and luminous components.', faSub: 'استودیوی تم، سنجش کنتراست، نشان برند و کامپوننت‌های نوری.', chips: ['42 themes', 'AA / AAA', 'Brand system'] },
  { slug: 'cart', route: '/cart', theme: 'bordeaux', motif: 'frame', car: 'sedan', titleKey: 'cart.title', subKey: 'cart.lead', chips: ['Reserved items', 'Quantity', 'Checkout'] },
  { slug: 'login', route: '/login', theme: 'velvet', motif: 'arch', car: 'coupe', titleKey: 'auth.login.title', subKey: 'auth.login.subtitle', chips: ['Email + password', 'MFA', 'Secure session'], layout: 'centered' },
  { slug: 'register', route: '/register', theme: 'sakura-noir', motif: 'girih', car: 'roadster', titleKey: 'auth.register.title', subKey: 'auth.register.subtitle', chips: ['Email verification', 'Strong password', 'Privacy'], layout: 'centered' },
  { slug: 'verify-email', route: '/verify-email', theme: 'aurora', motif: 'stars', car: 'sedan', titleKey: 'auth.verify.title', subKey: 'auth.verify.subtitle', chips: ['One-time link', 'Expiry', 'Resend'], layout: 'centered' },
  { slug: 'forgot-password', route: '/forgot-password', theme: 'lunar-silver', motif: 'rings', car: 'suv', titleKey: 'auth.forgot.title', subKey: 'auth.forgot.subtitle', chips: ['Email link', 'Expiry', 'No enumeration'], layout: 'centered' },
  { slug: 'reset-password', route: '/reset-password', theme: 'amethyst', motif: 'waves', car: 'hyper', titleKey: 'auth.reset.title', subKey: 'auth.reset.subtitle', chips: ['12+ characters', 'Symbols', 'Session revoke'], layout: 'centered' },
  { slug: 'mfa', route: '/mfa', theme: 'firouzeh-dawn', motif: 'girih', car: 'offline', titleKey: 'auth.mfa.title', subKey: 'auth.mfa.subtitle', chips: ['TOTP', 'Recovery codes', 'Protected login'], layout: 'centered' },
  { slug: 'not-found', route: '*', theme: 'rosso', motif: 'route', car: 'offroad', kicker: '404 · LOST ROAD', enTitle: 'Page not found', faTitle: 'صفحه پیدا نشد', enSub: 'The road ends here — head back to the catalog.', faSub: 'جاده اینجا تمام می‌شود — به کاتالوگ بازگردید.', chips: ['Return home', 'Search catalog', 'FA / EN'], layout: 'centered' }
];

// Fix accidental theme id and unknown keys.
for (const page of pages) {
  if (page.theme === 'aqueous') page.theme = 'ocean-abyss';
  if (!themeById.has(page.theme)) throw new Error(`Unknown theme ${page.theme} for ${page.slug}`);
  if (page.car === 'offline') page.car = 'suv';
}

function resolvePageCopy(page) {
  const fallbackTitle = { en: page.enTitle, fa: page.faTitle };
  const titleEn = page.titleKey ? (en.get(page.titleKey) ?? page.enTitle) : page.enTitle;
  const titleFa = page.titleKey ? (fa.get(page.titleKey) ?? page.faTitle) : page.faTitle;
  const subEn = page.subKey ? (en.get(page.subKey) ?? page.enSub ?? '') : (page.enSub ?? '');
  const subFa = page.subKey ? (fa.get(page.subKey) ?? page.faSub ?? '') : (page.faSub ?? '');
  return { titleEn: titleEn || fallbackTitle.en, titleFa: titleFa || fallbackTitle.fa, subEn, subFa };
}

function pageCoverHtml(page, index, total) {
  const p = tile(page.theme);
  const uid = `pg${index}`;
  const copy = resolvePageCopy(page);
  const layout = page.layout ?? (index % 4 === 1 ? 'editorial' : index % 5 === 3 ? 'framed' : 'split');
  const number = String(index + 1).padStart(2, '0');
  const enSize = pickSize(copy.titleEn, 84, 66, 52, [20, 34]);
  const faSize = pickSize(copy.titleFa, 42, 36, 30, [28, 48]);
  const showKicker = page.kicker ?? `VELORA · ${page.route === '/' ? 'HOME' : 'PAGE'}`;
  const art = carSvg(page.car, p.accent, p.dark, uid, 1);
  return `<div class="cover page-cover layout-${layout}" style="--core:${p.core};--edge:${p.edge};--accent:${p.accent};--ink:${p.ink};--muted:${p.muted};--surface:${p.surface};--line:${p.line};--en-size:${enSize}px;--fa-size:${faSize}px">
    <div class="bg">${motifSvg(page.motif, 1200, 675, p.accent, p.ink, p.dark, uid)}</div>
    ${layout === 'editorial' ? `<div class="watermark">${number}</div>` : ''}
    <header class="p-top">
      <span class="brand">${markSvg(p.accent, 24)} VELORA</span>
      <span class="p-index">PAGE ${number} / ${String(total).padStart(2, '0')}</span>
    </header>
    <div class="p-copy">
      <div class="p-kicker">${esc(showKicker)}</div>
      <h1 class="p-en">${esc(copy.titleEn)}</h1>
      <div class="p-fa" dir="rtl">${esc(copy.titleFa)}</div>
      ${copy.subEn || copy.subFa ? `<div class="p-subs"><p class="p-sub-en">${esc(truncate(copy.subEn, 150))}</p><p class="p-sub-fa" dir="rtl">${esc(truncate(copy.subFa, 120))}</p></div>` : ''}
      <div class="p-chips">${(page.chips ?? []).map((chip) => `<span>${esc(chip)}</span>`).join('')}</div>
    </div>
    <div class="p-art">${art}</div>
    <footer class="p-foot">
      <span class="p-route">${esc(page.route)}</span>
      <span class="p-foot-brand">VELORA · PREMIUM AUTOMOTIVE · FA / EN</span>
    </footer>
  </div>`;
}

// ---------- Hero cover ----------
function heroCoverHtml() {
  const p = tile('obsidian');
  const uid = 'hero';
  return `<div class="cover hero-cover" style="--core:${p.core};--edge:${p.edge};--accent:${p.accent};--ink:${p.ink};--muted:${p.muted};--surface:${p.surface};--line:${p.line}">
    <div class="bg">${motifSvg('arch', 1600, 900, p.accent, p.ink, true, uid)}</div>
    <header class="h-top">
      <span class="brand">${markSvg(p.accent, 30)} VELORA</span>
      <span class="h-top-right">PREMIUM AUTOMOTIVE PLATFORM · 2026</span>
    </header>
    <div class="h-copy">
      <div class="h-kicker">CURATED CATALOG · COMMERCE · BILINGUAL BY DESIGN</div>
      <h1>VELORA</h1>
      <div class="h-fa" dir="rtl">ولورا — خودروی ممتاز، انتخابی مطمئن</div>
      <p class="h-lead">A Persian-first, English-second automotive catalog and commerce platform. Every vehicle, specification and price carries provenance — presented through 42 palettes, editorial typography and a calm, accessible interface.</p>
      <p class="h-lead-fa" dir="rtl">پلتفرم کاتالوگ و تجارت خودرو، فارسی‌اول و انگلیسی‌دوم؛ هر خودرو، مشخصه و قیمت با منبع مشخص، در ۴۲ پالت رنگ و تجربه‌ای آرام و دسترس‌پذیر.</p>
      <div class="h-pills">
        <span>Modular Monolith · .NET 10</span><span>React 19 + Vite</span><span>PostgreSQL 17</span><span>42 Themes</span><span>FA / EN · RTL / LTR</span>
      </div>
    </div>
    <div class="h-art">${carSvg('hyper', p.accent, true, uid, 1)}</div>
    <footer class="h-foot">
      <span>VELORA · PREMIUM AUTOMOTIVE</span>
      <span>READ THE STORY IN ENGLISH &amp; PERSIAN</span>
    </footer>
  </div>`;
}

// ---------- Contact sheets ----------
function contactSheetHtml(items, columns, cellW, cellH, title, subtitle) {
  return `<div class="sheet" style="width:${columns * cellW + (columns + 1) * 18}px;padding:26px 18px 30px;background:#080a0e;color:#f4ead4;font-family:'DM Sans',sans-serif">
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:0 4px 18px">
      <div><div style="font-family:'Cormorant Garamond',serif;font-size:34px;line-height:1;letter-spacing:.02em">${esc(title)}</div><div style="color:#9aa6b8;font-size:12px;margin-top:6px;letter-spacing:.12em;text-transform:uppercase">${esc(subtitle)}</div></div>
      <div style="font-size:11px;color:#c8a24a;letter-spacing:.24em">VELORA · COVER GALLERY</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(${columns},${cellW}px);gap:18px">
      ${items.map((item) => `<figure style="margin:0;position:relative;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:#0d1118"><img src="data:image/webp;base64,${item.data.toString('base64')}" style="display:block;width:${cellW}px;height:${cellH}px;object-fit:cover"/><figcaption style="position:absolute;left:10px;bottom:8px;font-size:10px;letter-spacing:.08em;color:#fff;text-shadow:0 1px 6px #000;background:rgba(0,0,0,.45);padding:3px 7px;border-radius:999px">${esc(item.label)}</figcaption></figure>`).join('')}
    </div>
  </div>`;
}

// ---------- Browser rendering ----------
const fontFiles = [
  ['Amiri', 'normal', '400', 'amiri-400-arabic.woff2', 'U+0600-06FF, U+0750-077F, U+0870-0891, U+08A0-08FF, U+200C-200E, U+2010-2011, U+FB50-FDFF, U+FE70-FEFC'],
  ['Amiri', 'normal', '700', 'amiri-700-arabic.woff2', 'U+0600-06FF, U+0750-077F, U+0870-0891, U+08A0-08FF, U+200C-200E, U+2010-2011, U+FB50-FDFF, U+FE70-FEFC'],
  ['Amiri', 'normal', '400', 'amiri-400-latin.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Amiri', 'normal', '700', 'amiri-700-latin.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '500', 'cormorant-garamond-latin-500-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'italic', '500', 'cormorant-garamond-latin-500-italic.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '600', 'cormorant-garamond-latin-600-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['Cormorant Garamond', 'normal', '700', 'cormorant-garamond-latin-700-normal.woff2', 'U+0000-00FF, U+2000-206F'],
  ['DM Sans', 'normal', '100 1000', 'dm-sans-variable-latin.woff2', 'U+0000-00FF, U+2000-206F']
];
const fontCss = fontFiles.map(([family, style, weight, file, range]) => {
  const data = readFileSync(path.resolve(webRoot, 'public', 'fonts', file)).toString('base64');
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format('woff2');unicode-range:${range};}`;
}).join('\n');

const baseCss = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#080a0e}
#stage{position:relative}
.cover{position:relative;overflow:hidden;background:
  radial-gradient(110% 80% at 85% 10%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 60%),
  linear-gradient(135deg, var(--edge) 0%, var(--core) 48%, color-mix(in srgb, var(--edge) 82%, #000 18%) 100%);
  color:var(--ink); isolation:isolate; font-family:'DM Sans',sans-serif;}
.cover::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 26%,transparent), inset 0 0 120px rgba(0,0,0,${(true ? 0.26 : 0.08)});mix-blend-mode:multiply}
.bg{position:absolute;inset:0;z-index:0}
.bg svg{display:block;width:100%;height:100%}
.brand{display:inline-flex;align-items:center;gap:10px;font-family:'Cormorant Garamond',serif;font-size:24px;font-weight:600;letter-spacing:.24em;color:var(--ink)}
.brand svg{flex:0 0 auto}
.page-cover{width:1200px;height:675px;padding:38px 58px 32px;display:flex;flex-direction:column}
.p-top{position:relative;z-index:3;display:flex;align-items:center;justify-content:space-between;height:40px}
.p-index,.t-index{font-size:11px;letter-spacing:.24em;color:var(--accent);font-weight:600}
.p-copy{position:relative;z-index:4;margin-top:58px;width:60%;display:flex;flex-direction:column;align-items:flex-start}
.p-kicker{font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:var(--accent);font-weight:700;padding:7px 12px;border:1px solid color-mix(in srgb,var(--accent) 44%,transparent);border-radius:999px;background:color-mix(in srgb,var(--accent) 8%,transparent)}
.p-en{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:var(--en-size);line-height:.98;letter-spacing:-.01em;margin:18px 0 12px;max-width:680px;text-wrap:balance;color:var(--ink)}
.p-fa{font-family:'Amiri',serif;font-weight:700;font-size:var(--fa-size);line-height:1.45;color:color-mix(in srgb,var(--ink) 92%,var(--accent) 8%);max-width:640px}
.p-subs{display:grid;gap:8px;margin:20px 0 0;max-width:600px}
.p-sub-en{margin:0;color:var(--muted);font-size:15px;line-height:1.62;font-weight:450}
.p-sub-fa{margin:0;color:var(--muted);font-family:'Amiri',serif;font-size:17px;line-height:1.75}
.p-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
.p-chips span{font-size:11px;letter-spacing:.06em;padding:7px 11px;border-radius:999px;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 68%,transparent);color:var(--ink);backdrop-filter:blur(8px)}
.p-art{position:absolute;z-index:2;right:8px;bottom:36px;width:650px;height:320px;filter:drop-shadow(0 34px 34px rgba(0,0,0,.48));transform:rotate(-1.2deg)}
.p-foot{position:absolute;z-index:6;left:58px;right:58px;bottom:24px;display:flex;justify-content:space-between;align-items:center;padding-top:14px;border-top:1px solid var(--line);font-size:10px;letter-spacing:.18em;color:var(--muted)}
.p-route{color:var(--accent);font-weight:700;letter-spacing:.1em;font-size:12px}
.page-cover.layout-centered{text-align:center}
.layout-centered .p-top{width:100%}
.layout-centered .p-copy{margin:66px auto 0;width:78%;align-items:center}
.layout-centered .p-en{margin-top:16px;max-width:900px;font-size:calc(var(--en-size) + 12px)}
.layout-centered .p-fa{max-width:820px}
.layout-centered .p-subs{justify-items:center}
.layout-centered .p-chips{justify-content:center}
.layout-centered .p-art{right:auto;left:50%;transform:translateX(-50%) rotate(-.6deg);bottom:-86px;width:800px;height:390px;opacity:.72}
.layout-centered .p-foot{background:linear-gradient(transparent,rgba(0,0,0,.25))}
.layout-editorial .p-copy{margin-top:48px}
.layout-editorial .watermark{position:absolute;z-index:1;left:34px;bottom:-94px;font-family:'Cormorant Garamond',serif;font-size:430px;font-weight:700;line-height:1;color:color-mix(in srgb,var(--accent) 20%,transparent);-webkit-text-stroke:1px color-mix(in srgb,var(--accent) 35%,transparent)}
.layout-editorial .p-art{right:-6px;bottom:14px;width:700px;height:345px}
.layout-framed .p-copy{width:57%;margin-top:50px}
.layout-framed .p-art{right:16px;bottom:58px;width:590px;height:286px;padding:18px;border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);background:color-mix(in srgb,var(--surface) 26%,transparent)}
.layout-framed::before{content:"";position:absolute;z-index:1;right:44px;top:104px;width:548px;height:418px;border:1px solid color-mix(in srgb,var(--accent) 24%,transparent);border-radius:4px}
.theme-cover{width:800px;height:1000px;padding:38px 44px 32px;display:flex;flex-direction:column}
.t-top{position:relative;z-index:3;display:flex;align-items:center;justify-content:space-between}
.t-copy{position:relative;z-index:4;margin-top:78px}
.t-kicker{font-size:10px;letter-spacing:.24em;color:var(--accent);font-weight:700;text-transform:uppercase}
.t-en{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:78px;line-height:.92;letter-spacing:-.015em;margin-top:18px;color:var(--ink);max-width:690px;text-wrap:balance}
.t-fa{font-family:'Amiri',serif;font-weight:700;font-size:44px;line-height:1.45;margin-top:14px;color:var(--ink)}
.t-swatches{display:flex;gap:8px;margin-top:28px}
.t-swatches i{width:52px;height:9px;border-radius:999px;border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.2)}
.t-hex{font-size:10px;letter-spacing:.16em;color:var(--muted);margin-top:11px}
.t-art{position:absolute;z-index:2;left:32px;right:32px;bottom:164px;height:390px;filter:drop-shadow(0 30px 38px rgba(0,0,0,.48));transform:rotate(-1deg)}
.t-foot{position:absolute;z-index:6;left:44px;right:44px;bottom:28px;display:flex;justify-content:space-between;padding-top:14px;border-top:1px solid var(--line);font-size:10px;letter-spacing:.2em;color:var(--muted)}
.hero-cover{width:1600px;height:900px;padding:48px 72px 38px;display:flex;flex-direction:column}
.h-top{position:relative;z-index:3;display:flex;justify-content:space-between;align-items:center}
.h-top .brand{font-size:30px}
.h-top-right{font-size:11px;letter-spacing:.26em;color:var(--accent)}
.h-copy{position:relative;z-index:4;margin-top:92px;width:58%}
.h-kicker{font-size:12px;letter-spacing:.28em;color:var(--accent);font-weight:700}
.h-copy h1{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:176px;line-height:.8;letter-spacing:.02em;margin:20px 0 0;color:var(--ink)}
.h-fa{font-family:'Amiri',serif;font-weight:700;font-size:40px;line-height:1.5;margin-top:26px;color:#e9cf8f}
.h-lead{font-size:17px;line-height:1.68;color:color-mix(in srgb,var(--ink) 82%,var(--core) 18%);margin:26px 0 0;max-width:720px;font-weight:450}
.h-lead-fa{font-family:'Amiri',serif;font-size:20px;line-height:1.9;color:var(--muted);margin:12px 0 0;max-width:720px}
.h-pills{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.h-pills span{font-size:11px;letter-spacing:.07em;padding:8px 13px;border-radius:999px;border:1px solid var(--line);background:rgba(8,10,14,.38);backdrop-filter:blur(10px)}
.h-art{position:absolute;z-index:2;right:24px;bottom:48px;width:890px;height:434px;filter:drop-shadow(0 42px 44px rgba(0,0,0,.58));transform:rotate(-1.5deg)}
.h-foot{position:absolute;z-index:6;left:72px;right:72px;bottom:30px;display:flex;justify-content:space-between;padding-top:16px;border-top:1px solid var(--line);font-size:11px;letter-spacing:.22em;color:var(--muted)}
.sheet img{display:block}
`;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}\n${baseCss}</style></head><body><div id="stage"></div></body></html>`);
  await page.evaluate(() => document.fonts.ready);

  const shot = async (html, selector, width, height, outFile, quality = 88) => {
    await page.setViewportSize({ width, height });
    await page.evaluate((markup) => {
      const stage = document.getElementById('stage');
      stage.innerHTML = markup;
    }, html);
    await page.evaluate(() => document.fonts.ready);
    const handle = await page.locator(selector).first();
    const png = await handle.screenshot({ type: 'png' });
    const webp = await sharp(png).webp({ quality, effort: 5 }).toBuffer();
    writeFileSync(outFile, webp);
    return webp;
  };

  console.log('Rendering top cover...');
  await shot(heroCoverHtml(), '.hero-cover', 1600, 900, path.join(outRoot, 'velora-hero-cover.webp'), 90);

  console.log('Rendering page covers...');
  const pageResults = [];
  for (let i = 0; i < pages.length; i += 1) {
    const pageDef = pages[i];
    const filename = `${String(i + 1).padStart(2, '0')}-${pageDef.slug}.webp`;
    const buffer = await shot(pageCoverHtml(pageDef, i, pages.length), '.page-cover', 1200, 675, path.join(pagesDir, filename), 86);
    pageResults.push({ ...pageDef, filename, label: `${String(i + 1).padStart(2, '0')} · ${resolvePageCopy(pageDef).titleEn}`, data: buffer });
    console.log(`  ${filename}`);
  }

  console.log('Rendering theme covers...');
  const themeResults = [];
  for (const t of themeLabels) {
    const index = themeById.get(t.id).index;
    const filename = `${String(index + 1).padStart(2, '0')}-${t.id}.webp`;
    const buffer = await shot(themeCoverHtml({ ...t, index }), '.theme-cover', 800, 1000, path.join(themesDir, filename), 86);
    themeResults.push({ id: t.id, filename, label: `${String(index + 1).padStart(2, '0')} · ${t.en}`, data: buffer });
    console.log(`  ${filename}`);
  }

  console.log('Rendering gallery contact sheets...');
  await shot(contactSheetHtml(pageResults, 4, 350, 197, 'Pages & journeys', `${pages.length} bilingual covers · every route in the product`), '.sheet', 1484, 1760, path.join(galleryDir, 'pages-overview.webp'), 86);
  const themeSheets = [themeResults.slice(0, 16), themeResults.slice(16, 32), themeResults.slice(32)];
  for (let i = 0; i < themeSheets.length; i += 1) {
    const items = themeSheets[i];
    const sheet = contactSheetHtml(items, 4, 300, 375, `Theme collection ${i + 1}`, `42 curated palettes · ${items[0].label.split(' · ')[0]}–${items[items.length - 1].label.split(' · ')[0]}`);
    await shot(sheet, '.sheet', 1284, 1680, path.join(galleryDir, `themes-overview-${i + 1}.webp`), 86);
  }

  // Stable manifest used by the README and link-check.
  const manifest = {
    generatedBy: 'tools/covers/generate-covers.mjs',
    hero: 'docs/covers/velora-hero-cover.webp',
    pages: pageResults.map((p) => ({ slug: p.slug, route: p.route, theme: p.theme, file: `docs/covers/pages/${p.filename}`, en: resolvePageCopy(p).titleEn, fa: resolvePageCopy(p).titleFa })),
    themes: themeResults.map((t, i) => ({ id: t.id, index: i + 1, file: `docs/covers/themes/${t.filename}`, en: themeLabels[i].en, fa: themeLabels[i].fa, dark: tile(t.id).dark })),
    gallery: ['pages-overview.webp', 'themes-overview-1.webp', 'themes-overview-2.webp', 'themes-overview-3.webp'].map((f) => `docs/covers/gallery/${f}`)
  };
  writeFileSync(path.join(outRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  await browser.close();
  console.log(`Done: ${pages.length} page covers, ${themeLabels.length} theme covers, 4 gallery sheets.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
