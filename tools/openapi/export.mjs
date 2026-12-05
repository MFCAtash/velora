#!/usr/bin/env node
// Exports the running API's OpenAPI document (G1 contract artifact).
//   node tools/openapi/export.mjs --out docs/api/openapi.json
// With --check, compares against the committed baseline and exits 1 on drift.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const out = outIndex >= 0 ? args[outIndex + 1] : 'docs/api/openapi.json';
const check = args.includes('--check');
const base = process.env.VELORA_BASE_URL || 'http://localhost:5080';

const url = `${base.replace(/\/$/, '')}/openapi/v1.json`;
const response = await fetch(url);
if (!response.ok) {
  console.error(`openapi: GET ${url} returned ${response.status}. Is the API running in Development?`);
  process.exit(1);
}

const document = await response.json();
const canonical = `${JSON.stringify(document, null, 2)}\n`;

if (check) {
  let baseline;
  try {
    baseline = readFileSync(out, 'utf8');
  } catch {
    console.error(`openapi: baseline ${out} not found; run without --check to create it.`);
    process.exit(1);
  }
  if (baseline !== canonical) {
    console.error(`openapi: contract drift detected against ${out}. Review the diff and commit the new baseline.`);
    process.exit(1);
  }
  console.log(`openapi: no drift (${Object.keys(document.paths ?? {}).length} paths).`);
  process.exit(0);
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canonical);
console.log(`openapi: wrote ${out} (${Object.keys(document.paths ?? {}).length} paths, ${Object.keys(document.components?.schemas ?? {}).length} schemas).`);
