#!/usr/bin/env node
/**
 * Recomputes the ADR-005 acceptance summary from the raw quality output and writes
 * `docs/poc/results/search-acceptance-raw.json`. Lets the criteria be re-evaluated (and reviewed)
 * without re-running the 1M-row benchmark.
 *
 * Usage: node tools/search-poc/summarize.mjs [--quality <path>] [--out <path>]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { acceptance } from './lib/acceptance.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const qualityPath = arg('--quality', join(repoRoot, 'docs', 'poc', 'results', 'search-quality-raw.json'));
const outPath = arg('--out', join(repoRoot, 'docs', 'poc', 'results', 'search-acceptance-raw.json'));

const rows = JSON.parse(readFileSync(qualityPath, 'utf8'));
const result = { generatedAt: new Date().toISOString(), source: qualityPath, ...acceptance(rows) };

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');

console.log(`aliases «BMW»/«بی ام و»/«ب ام و» identical: ${result.aliasIdentical.pass}`);
for (const query of result.typoRecovery.queries) {
  console.log(`typo ${query.id} ${query.query}: precision@5=${query.precision5} allExpectedInTop5=${query.allExpectedInTop5} → ${query.pass ? 'PASS' : 'FAIL'}`);
}
console.log(`acceptance: ${result.pass ? 'PASS' : 'FAIL'}`);
if (!result.pass) process.exitCode = 1;
