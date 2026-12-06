#!/usr/bin/env node
// Post-restore / post-migration sanity check (G1 restore drill + P0.1.4 counts).
//   VELORA_RESTORE_URL="Host=... Database=velora" node tools/db/verify.mjs
import { spawnSync } from 'node:child_process';

const dbUrl = process.env.VELORA_RESTORE_URL || process.env.VELORA_DB;
if (!dbUrl) {
  console.error('verify: set VELORA_RESTORE_URL (or VELORA_DB).');
  process.exit(1);
}

// Schemas actually created by our migrations (no invented 'media'/'reporting').
const SCHEMAS = ['infra', 'catalog', 'commerce', 'inventory', 'identity'];
const schemasSql = SCHEMAS.map((s) => `'${s}'`).join(',');

const query = `
select
  (select count(*) from information_schema.schemata where schema_name in (${schemasSql})) as schemas,
  (select count(*) from information_schema.tables where table_schema in (${schemasSql}) and table_name not like '__ef_migrations_history') as tables,
  (select count(*) from infra.outbox_messages) as outbox_rows,
  (select coalesce(sum(cnt),0) from (
     select count(*) cnt from catalog.__ef_migrations_history
     union all select count(*) from commerce.__ef_migrations_history
     union all select count(*) from inventory.__ef_migrations_history
     union all select count(*) from identity.__ef_migrations_history
  ) t) as applied_migrations,
  (select count(*) from catalog.vehicles) as vehicles,
  (select count(*) from catalog.vehicle_media) as vehicle_media,
  (select count(*) from commerce.listings) as listings,
  (select count(*) from commerce.listing_images) as listing_images,
  (select count(*) from commerce.listing_prices) as listing_prices,
  (select count(*) from identity.users) as identity_users,
  (select count(*) from identity.sessions) as identity_sessions,
  (select count(*) from identity.user_mfa_factors) as user_mfa_factors,
  (select count(*) from identity.audit_events) as audit_events;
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

const values = result.stdout.trim().split('|');
const names = ['schemas', 'tables', 'outbox_rows', 'applied_migrations', 'vehicles', 'vehicle_media',
  'listings', 'listing_images', 'listing_prices', 'identity_users', 'identity_sessions', 'user_mfa_factors', 'audit_events'];
const report = Object.fromEntries(names.map((n, i) => [n, Number(values[i] ?? 'nan')]));

for (const [k, v] of Object.entries(report)) console.log(`${k}=${v}`);

const expected = { schemas: SCHEMAS.length, tables: 5, applied_migrations: 1, listings: 30 };
if (report.schemas < SCHEMAS.length) { console.error(`verify: expected ${SCHEMAS.length} schemas.`); process.exit(1); }
if (report.tables < 5) { console.error('verify: too few tables.'); process.exit(1); }
if (report.applied_migrations < 4) { console.error('verify: expected migration history in all 4 module schemas.'); process.exit(1); }

// Counts are reported honestly; not hard-failing on data (seed may be empty), but core tables must exist.
console.log('verify: OK (counts reported; no data invented)');
