#!/usr/bin/env node
// Offline gate: artifacts/sql/*.sql must match the EF migrations (ids + history schema + tables).
//   node tools/db/check-sql.mjs [--json]
// Runs without PostgreSQL/Docker, so it is safe in CI before any database exists.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { checkSqlArtifacts } from './lib/sql-artifacts.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const report = checkSqlArtifacts(repoRoot);

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const entry of report.modules) {
    const status = entry.ok ? 'OK  ' : 'FAIL';
    console.log(`${status} ${entry.schema.padEnd(10)} migrations=${(entry.migrations ?? []).length}`);
    for (const problem of entry.problems ?? []) {
      console.log(`     - ${problem}`);
    }
  }
}

if (!report.ok) {
  console.error(`check-sql: ${report.errors.length} problem(s).`);
  process.exit(1);
}

console.log('check-sql: OK (SQL artifacts match EF migrations; history tables are schema-qualified).');
