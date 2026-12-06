#!/usr/bin/env node
// Post-migration / post-restore verification against real PostgreSQL.
//   VELORA_DB_URL="Host=...;Database=velora;Username=...;Password=..." node tools/db/verify.mjs
//   node tools/db/verify.mjs --json --out artifacts/db-verify.json
//   node tools/db/verify.mjs --strict        # also enforces seeded row counts
//
// Exit codes: 0 verified, 1 verification failed, 2 database/client unavailable.
// Counts are measured, never invented. `--strict` is the only mode that requires seed data.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { collectReport, structuralProblems, dataProblems } from './lib/inspect.mjs';
import { maskConnectionString, parseConnectionString } from './lib/pg.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const strict = args.includes('--strict');
const outIndex = args.indexOf('--out');
const outFile = outIndex >= 0 ? args[outIndex + 1] : null;

const connectionString =
  process.env.VELORA_DB_URL ?? process.env.VELORA_DB ?? process.env.VELORA_RESTORE_URL;

if (!connectionString) {
  console.error('verify: set VELORA_DB_URL (or VELORA_DB / VELORA_RESTORE_URL).');
  process.exit(2);
}

const report = await collectReport(connectionString);

if (report.unavailable) {
  console.error(`verify: database unavailable: ${report.error}`);
  console.error(`verify: connection ${maskConnectionString(connectionString)} (runner not available)`);
  process.exit(2);
}

report.target = maskConnectionString(connectionString);
report.database ??= parseConnectionString(connectionString).database ?? null;

const problems = structuralProblems(report);
if (strict) {
  problems.push(...dataProblems(report));
}
report.problems = problems;
report.ok = problems.length === 0;

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`database=${report.database ?? '?'} runner=${report.runner ?? '?'}`);
  for (const entry of report.modules) {
    const status = entry.ok ? 'OK  ' : 'FAIL';
    console.log(
      `${status} ${entry.schema.padEnd(10)} migrations=${entry.migrations.length} tables=${Object.keys(entry.tables).length}`,
    );
  }
  console.log('counts:');
  for (const [table, value] of Object.entries(report.counts)) {
    console.log(`  ${table.padEnd(28)} ${value === null ? 'MISSING' : value}`);
  }
  for (const problem of problems) {
    console.log(`  - ${problem}`);
  }
}

if (outFile) {
  const target = resolve(outFile);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  if (!asJson) {
    console.log(`verify: wrote ${target}`);
  }
}

if (!report.ok) {
  console.error(`verify: ${problems.length} problem(s).`);
  process.exit(1);
}

console.log('verify: OK');
