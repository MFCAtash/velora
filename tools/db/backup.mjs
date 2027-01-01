#!/usr/bin/env node
// Logical backup with a SHA-256 sidecar + manifest (G1 / restore drill).
//   VELORA_DB_URL="Host=...;Database=velora;Username=...;Password=..." node tools/db/backup.mjs --out backups
//
// Uses `pg_dump` when it is installed; otherwise falls back to `docker compose exec -T db pg_dump`
// so the job also works on a machine that only has Docker (the usual local setup).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { commandWorks, parseConnectionString, maskConnectionString, resolvePgBinary, toLibpq } from './lib/pg.mjs';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = outIndex >= 0 ? args[outIndex + 1] : 'backups';
const serviceIndex = args.indexOf('--service');
const dbUrl = process.env.VELORA_DB_URL ?? process.env.VELORA_DB;

if (!dbUrl) {
  console.error('backup: set VELORA_DB_URL (never commit it).');
  process.exit(2);
}

const parts = parseConnectionString(dbUrl);
const service = serviceIndex >= 0 ? args[serviceIndex + 1] : (process.env.VELORA_DB_SERVICE ?? 'db');
const user = parts.username ?? 'velora';
const database = parts.database ?? 'velora';

const pgDump = resolvePgBinary('pg_dump');
const local = Boolean(pgDump);
const docker = !local && commandWorks('docker', ['compose', 'version']);

if (!local && !docker) {
  console.error('backup: neither pg_dump nor `docker compose` is available.');
  console.error(`backup: target ${maskConnectionString(dbUrl)}`);
  process.exit(2);
}

mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const base = join(outDir, `velora-${stamp}`);
const dumpFile = `${base}.dump`;

let result;
if (local) {
  result = spawnSync(
    pgDump,
    ['--dbname', toLibpq(dbUrl), '--format=custom', '--compress=9', '--no-owner', '--no-privileges', '--file', dumpFile],
    { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true },
  );
} else {
  // Binary stdout -> file. maxBuffer is generous; for very large databases use pg_dump locally.
  result = spawnSync(
    'docker',
    ['compose', 'exec', '-T', service, 'pg_dump',
      '-U', user, '-d', database,
      '--format=custom', '--compress=9', '--no-owner', '--no-privileges'],
    { encoding: null, maxBuffer: 2 * 1024 * 1024 * 1024, windowsHide: true },
  );
  if (result.status === 0 && result.stdout) {
    writeFileSync(dumpFile, result.stdout);
  } else if (result.stderr) {
    process.stderr.write(result.stderr);
  }
}

if (result.error) {
  console.error(`backup: could not run pg_dump: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`backup: pg_dump exited with ${result.status}`);
  process.exit(result.status ?? 1);
}

const bytes = readFileSync(dumpFile);
const sha256 = createHash('sha256').update(bytes).digest('hex');
writeFileSync(`${dumpFile}.sha256`, `${sha256}  ${dumpFile.split(/[\\/]/).pop()}\n`);

const version = local
  ? spawnSync(pgDump, ['--version'], { encoding: 'utf8' })
  : spawnSync('docker', ['compose', 'exec', '-T', service, 'pg_dump', '--version'], { encoding: 'utf8' });

writeFileSync(
  `${base}.json`,
  JSON.stringify(
    {
      createdAt: new Date().toISOString(),
      file: dumpFile,
      bytes: statSync(dumpFile).size,
      sha256,
      database,
      method: local ? 'pg_dump' : 'docker-compose-exec',
      pgDump: (version.stdout || '').trim(),
      // The connection string is deliberately not recorded (it may contain credentials).
    },
    null,
    2,
  ),
);

console.log(
  `backup: wrote ${dumpFile} (${(statSync(dumpFile).size / 1024 / 1024).toFixed(2)} MiB, sha256 ${sha256.slice(0, 12)}...)`,
);
