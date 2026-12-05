#!/usr/bin/env node
// Post-restore sanity check: schemas, tables and migration history (G1 restore drill).
//   VELORA_RESTORE_URL="host=... dbname=velora_restore_check" node tools/db/verify.mjs
import { spawnSync } from 'node:child_process';

const dbUrl = process.env.VELORA_RESTORE_URL;
if (!dbUrl) {
  console.error('verify: set VELORA_RESTORE_URL.');
  process.exit(1);
}

const query = `
select
  (select count(*) from information_schema.schemata where schema_name in ('infra','catalog','identity','media','commerce','reporting')) as schemas,
  (select count(*) from information_schema.tables where table_schema in ('infra','catalog','identity','media','commerce','reporting')) as tables,
  (select count(*) from infra.outbox_messages) as outbox_rows,
  (select count(*) from catalog.__ef_migrations_history) as applied_migrations;
`;

const result = spawnSync(
  'psql',
  ['--dbname', dbUrl, '--no-psqlrc', '--tuples-only', '--no-align', '--field-separator', '|', '--command', query],
  { encoding: 'utf8' },
);

if (result.error) {
  console.error(`verify: could not run psql: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(result.stderr || `verify: psql exited with ${result.status}`);
  process.exit(result.status ?? 1);
}

const [header, ...rows] = result.stdout.trim().split('\n');
const [schemas, tables, outbox, migrations] = rows.join('').split('|');
console.log(`${header}`);
console.log(`schemas=${schemas} tables=${tables} outbox_rows=${outbox} applied_migrations=${migrations}`);

if (Number(schemas) < 6) {
  console.error('verify: expected at least 6 module/platform schemas.');
  process.exit(1);
}
if (Number(tables) < 5) {
  console.error('verify: too few tables; restore looks incomplete.');
  process.exit(1);
}
console.log('verify: OK');
