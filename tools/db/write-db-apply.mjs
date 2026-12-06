#!/usr/bin/env node
// Writes artifacts/db-apply.json — and refuses to do so unless every module was verified
// against a real PostgreSQL database.
//
//   VELORA_DB_URL=... node tools/db/write-db-apply.mjs --seed
//   node tools/db/write-db-apply.mjs --from artifacts/db-verify.json
//   node tools/db/write-db-apply.mjs --from artifacts/db-verify.json --dry-run
//
// Exit codes: 0 written, 1 refused (incomplete apply), 2 database/client unavailable.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { collectReport } from './lib/inspect.mjs';
import { buildMarker, writeMarker, markerProblems, MarkerRefusedError } from './lib/marker.mjs';

const args = process.argv.slice(2);
const fromIndex = args.indexOf('--from');
const fromFile = fromIndex >= 0 ? args[fromIndex + 1] : null;
const outIndex = args.indexOf('--out');
const outFile = outIndex >= 0 ? args[outIndex + 1] : undefined;
const dryRun = args.includes('--dry-run');
const seed = args.includes('--seed');

let report;
if (fromFile) {
  const text = await readFile(resolve(fromFile), 'utf8');
  report = JSON.parse(text.replace(/^\uFEFF/, ''));
} else {
  const connectionString = process.env.VELORA_DB_URL ?? process.env.VELORA_DB;
  if (!connectionString) {
    console.error('db-apply: set VELORA_DB_URL (or pass --from <verification.json>).');
    process.exit(2);
  }
  report = await collectReport(connectionString);
  if (report.unavailable) {
    console.error(`db-apply: database unavailable: ${report.error}`);
    process.exit(2);
  }
}

const problems = markerProblems(report);
if (problems.length > 0) {
  console.error('db-apply: REFUSED — the apply is incomplete:');
  for (const problem of problems) {
    console.error(`  - ${problem}`);
  }
  console.error('db-apply: artifacts/db-apply.json was NOT written.');
  process.exit(1);
}

let marker;
try {
  marker = buildMarker({
    report,
    gitSha: process.env.GITHUB_SHA ?? null,
    seed,
    environment: process.env.ASPNETCORE_ENVIRONMENT ?? process.env.VELORA_ENV ?? null,
  });
} catch (error) {
  if (error instanceof MarkerRefusedError) {
    console.error(`db-apply: REFUSED — ${error.message}`);
    process.exit(1);
  }
  throw error;
}

const result = await writeMarker(marker, { path: outFile, dryRun });
if (dryRun) {
  console.log(JSON.stringify(marker, null, 2));
  console.log('db-apply: dry run — nothing written.');
} else {
  console.log(`db-apply: wrote ${result.path} appliedAt=${marker.appliedAt} modules=${Object.keys(marker.modules).length}`);
}
