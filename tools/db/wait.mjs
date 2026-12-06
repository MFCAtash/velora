#!/usr/bin/env node
// Waits until PostgreSQL accepts connections (compose `db` may still be starting).
//   node tools/db/wait.mjs --seconds 90
// Exit codes: 0 reachable, 1 timed out, 2 no client available.
import { waitForDatabase, PgUnavailableError } from './lib/pg.mjs';

const args = process.argv.slice(2);
const secondsIndex = args.indexOf('--seconds');
const seconds = secondsIndex >= 0 ? Number(args[secondsIndex + 1]) : 90;
const connectionString = process.env.VELORA_DB_URL ?? process.env.VELORA_DB;

if (!connectionString) {
  console.error('wait: set VELORA_DB_URL (or VELORA_DB).');
  process.exit(2);
}

const attempts = Math.max(1, Math.ceil(seconds / 2));
try {
  const ok = await waitForDatabase({
    connectionString,
    attempts,
    delayMs: 2000,
    log: (line) => console.log(line),
  });
  if (!ok) {
    console.error(`wait: database not reachable within ${seconds}s.`);
    process.exit(1);
  }
  console.log('wait: database is accepting connections.');
} catch (error) {
  if (error instanceof PgUnavailableError) {
    console.error(`wait: ${error.message}`);
    process.exit(2);
  }
  throw error;
}
