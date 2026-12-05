#!/usr/bin/env node
// Route-level size budget for the built SPA (G1 / §6.2.6). Fails CI when a bundle regresses.
// Budgets are gzip bytes; adjust deliberately (and note why) rather than raising them casually.
import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'src/Clients/web/dist/assets';
const budgets = {
  totalJs: 380 * 1024,
  totalCss: 60 * 1024,
  largestAsset: 220 * 1024,
};

let files;
try {
  files = readdirSync(dist).filter((name) => /\.(js|css)$/.test(name));
} catch {
  console.error(`size-budget: ${dist} not found. Run the web build first.`);
  process.exit(1);
}

if (files.length === 0) {
  console.error(`size-budget: no JS/CSS assets in ${dist}.`);
  process.exit(1);
}

let totalJs = 0;
let totalCss = 0;
let largest = { name: '', bytes: 0 };
const rows = [];

for (const name of files) {
  const path = join(dist, name);
  const raw = statSync(path).size;
  const gzip = gzipSync(readFileSync(path)).length;
  rows.push({ name, raw, gzip });
  if (name.endsWith('.js')) totalJs += gzip;
  if (name.endsWith('.css')) totalCss += gzip;
  if (gzip > largest.bytes) largest = { name, bytes: gzip };
}

rows.sort((a, b) => b.gzip - a.gzip);
for (const row of rows) {
  console.log(`${row.name.padEnd(40)} ${(row.gzip / 1024).toFixed(1)} kB gzip (${(row.raw / 1024).toFixed(1)} kB raw)`);
}
console.log(`\nJS total: ${(totalJs / 1024).toFixed(1)} kB / ${(budgets.totalJs / 1024).toFixed(0)} kB`);
console.log(`CSS total: ${(totalCss / 1024).toFixed(1)} kB / ${(budgets.totalCss / 1024).toFixed(0)} kB`);
console.log(`Largest asset: ${largest.name} ${(largest.bytes / 1024).toFixed(1)} kB / ${(budgets.largestAsset / 1024).toFixed(0)} kB`);

const failures = [];
if (totalJs > budgets.totalJs) failures.push('JS total budget exceeded');
if (totalCss > budgets.totalCss) failures.push('CSS total budget exceeded');
if (largest.bytes > budgets.largestAsset) failures.push(`largest asset budget exceeded (${largest.name})`);

if (failures.length > 0) {
  console.error(`\nsize-budget: FAIL — ${failures.join('; ')}`);
  process.exit(1);
}

console.log('\nsize-budget: OK');
