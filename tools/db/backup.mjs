#!/usr/bin/env node
// Logical backup with a SHA-256 sidecar + manifest (G1 / §34.2.6).
//   VELORA_DB_URL="host=... dbname=..." node tools/db/backup.mjs --out backups
// Requires pg_dump on PATH (or run inside the postgres container).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = outIndex >= 0 ? args[outIndex + 1] : 'backups';
const dbUrl = process.env.VELORA_DB_URL;
if (!dbUrl) {
  console.error('backup: set VELORA_DB_URL (never commit it).');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const base = join(outDir, `velora-${stamp}`);
const dumpFile = `${base}.dump`;

const result = spawnSync(
  'pg_dump',
  ['--dbname', dbUrl, '--format=custom', '--compress=9', '--no-owner', '--no-privileges', '--file', dumpFile],
  { stdio: 'inherit' },
);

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

const version = spawnSync('pg_dump', ['--version'], { encoding: 'utf8' });
writeFileSync(
  `${base}.json`,
  JSON.stringify(
    {
      createdAt: new Date().toISOString(),
      file: dumpFile,
      bytes: statSync(dumpFile).size,
      sha256,
      pgDump: (version.stdout || '').trim(),
      // The connection string is deliberately not recorded (it may contain credentials).
    },
    null,
    2,
  ),
);

console.log(`backup: wrote ${dumpFile} (${(statSync(dumpFile).size / 1024 / 1024).toFixed(2)} MiB, sha256 ${sha256.slice(0, 12)}…)`);
