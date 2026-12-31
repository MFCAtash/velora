#!/usr/bin/env node
// Guards against hard-coded UI copy: user-facing text must live in src/i18n/messages.ts.
// Scans TS/TSX for Persian/Arabic script outside the dictionary and fixtures.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Only client sources contain UI copy; scanning all of `src` also visits .NET
// `obj`/`bin` trees that change during builds and can vanish mid-walk.
const root = join('src', 'Clients', 'web', 'src');
const excludedSegments = new Set(['i18n', 'mocks', 'node_modules', 'dist', 'bin', 'obj']);
const scriptRange = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

const violations = [];

function walk(directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory)) {
    const full = join(directory, entry);
    let stats;
    try {
      stats = statSync(full);
    } catch {
      continue;
    }
    if (stats.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry)) continue;
    const segments = relative(process.cwd(), full).split(/[\\/]/);
    if (segments.some((segment) => excludedSegments.has(segment))) continue;

    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (scriptRange.test(line)) {
        violations.push(`${relative(process.cwd(), full)}:${index + 1}: ${line.trim()}`);
      }
    });
  }
}

walk(root);

if (violations.length > 0) {
  console.error('lint:i18n — hard-coded UI text found (move it to src/i18n/messages.ts):');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('lint:i18n — OK (no hard-coded Persian/Arabic UI text outside src/i18n).');
