#!/usr/bin/env node
// Restore a logical backup into an explicit target database (G1 / §34.2.6).
//   VELORA_RESTORE_URL="host=... dbname=velora_restore_check" node tools/db/restore.mjs --file backups/x.dump --yes
// Guards: requires --yes and a non-production-looking database name; verifies the SHA-256 sidecar.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const file = fileIndex >= 0 ? args[fileIndex + 1] : undefined;
const dbUrl = process.env.VELORA_RESTORE_URL;
const confirmed = args.includes('--yes');

if (!file || !existsSync(file)) {
  console.error('restore: pass --file <backup.dump>.');
  process.exit(1);
}
if (!dbUrl) {
  console.error('restore: set VELORA_RESTORE_URL for the TARGET database.');
  process.exit(1);
}
if (!confirmed) {
  console.error('restore: refusing to overwrite without --yes.');
  process.exit(1);
}
if (/(^|[^a-z])prod([^a-z]|$)/i.test(dbUrl)) {
  console.error('restore: target looks like production; restore to a scratch database and promote deliberately.');
  process.exit(1);
}

const sidecar = `${file}.sha256`;
if (existsSync(sidecar)) {
  const expected = readFileSync(sidecar, 'utf8').trim().split(/\s+/)[0];
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (expected !== actual) {
    console.error('restore: checksum mismatch; the backup is corrupt or was modified.');
    process.exit(1);
  }
  console.log('restore: checksum OK.');
} else {
  console.warn('restore: no .sha256 sidecar found; continuing without integrity verification.');
}

const result = spawnSync(
  'pg_restore',
  ['--dbname', dbUrl, '--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction', file],
  { stdio: 'inherit' },
);

if (result.error) {
  console.error(`restore: could not run pg_restore: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`restore: pg_restore exited with ${result.status}`);
  process.exit(result.status ?? 1);
}

console.log('restore: completed. Run tools/db/verify.mjs (or your smoke suite) against the target.');
