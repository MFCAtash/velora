#!/usr/bin/env node
// Migration gate: fails unless all four schemas exist, every required table is present and
// each module has at least one applied migration. Used by the deploy job before the marker.
//   VELORA_DB_URL=... node tools/db/check-migrations.mjs --json --out artifacts/db-verify.json
// Exit codes: 0 ok, 1 incomplete, 2 database/client unavailable.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { collectReport, structuralProblems } from './lib/inspect.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const outIndex = args.indexOf('--out');
const outFile = outIndex >= 0 ? args[outIndex + 1] : null;

const connectionString = process.env.VELORA_DB_URL ?? process.env.VELORA_DB;
if (!connectionString) {
  console.error('check-migrations: set VELORA_DB_URL (or VELORA_DB).');
  process.exit(2);
}

const report = await collectReport(connectionString);
if (report.unavailable) {
  console.error(`check-migrations: database unavailable: ${report.error}`);
  process.exit(2);
}

const problems = structuralProblems(report);
report.problems = problems;
report.ok = problems.length === 0;

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const entry of report.modules) {
    const status = entry.ok ? 'OK  ' : 'FAIL';
    console.log(`${status} ${entry.schema.padEnd(10)} migrations=${entry.migrations.length}`);
  }
  for (const problem of problems) {
    console.log(`  - ${problem}`);
  }
}

if (outFile) {
  const target = resolve(outFile);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

if (!report.ok) {
  console.error(`check-migrations: ${problems.length} problem(s).`);
  process.exit(1);
}

console.log('check-migrations: OK');
