#!/usr/bin/env node
// Restore a logical backup into an explicit target database (G1 restore drill).
//   VELORA_RESTORE_URL="Host=...;Database=velora_restore_check" node tools/db/restore.mjs --file backups/x.dump --yes
//
// Guards: requires --yes, refuses a production-looking target, verifies the SHA-256 sidecar.
// Falls back to `docker compose exec -T db pg_restore` when pg_restore is not installed.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { commandWorks, parseConnectionString, maskConnectionString, resolvePgBinary, toLibpq } from './lib/pg.mjs';

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const file = fileIndex >= 0 ? args[fileIndex + 1] : undefined;
const serviceIndex = args.indexOf('--service');
const dbUrl = process.env.VELORA_RESTORE_URL;
const confirmed = args.includes('--yes');

if (!file || !existsSync(file)) {
  console.error('restore: pass --file <backup.dump>.');
  process.exit(2);
}
if (!dbUrl) {
  console.error('restore: set VELORA_RESTORE_URL for the TARGET database.');
  process.exit(2);
}
if (!confirmed) {
  console.error('restore: refusing to overwrite without --yes.');
  process.exit(2);
}
if (/(^|[^a-z])prod([^a-z]|$)/i.test(dbUrl)) {
  console.error('restore: target looks like production; restore to a scratch database and promote deliberately.');
  process.exit(2);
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

const parts = parseConnectionString(dbUrl);
const service = serviceIndex >= 0 ? args[serviceIndex + 1] : (process.env.VELORA_DB_SERVICE ?? 'db');
const user = parts.username ?? 'velora';
const database = parts.database ?? 'velora';

const pgRestore = resolvePgBinary('pg_restore');
const local = Boolean(pgRestore);
const docker = !local && commandWorks('docker', ['compose', 'version']);

if (!local && !docker) {
  console.error('restore: neither pg_restore nor `docker compose` is available.');
  console.error(`restore: target ${maskConnectionString(dbUrl)}`);
  process.exit(2);
}

const result = local
  ? spawnSync(
      pgRestore,
      ['--dbname', toLibpq(dbUrl), '--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction', file],
      { stdio: 'inherit', windowsHide: true },
    )
  : spawnSync(
      'docker',
      ['compose', 'exec', '-T', service, 'pg_restore',
        '-U', user, '-d', database,
        '--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction'],
      { input: readFileSync(file), encoding: 'buffer', maxBuffer: 256 * 1024 * 1024, windowsHide: true },
    );

if (result.error) {
  console.error(`restore: could not run pg_restore: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
  console.error(`restore: pg_restore exited with ${result.status}`);
  process.exit(result.status ?? 1);
}

console.log('restore: completed. Run tools/db/verify.mjs against the target.');
