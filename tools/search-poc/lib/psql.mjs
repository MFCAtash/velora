#!/usr/bin/env node
// Thin psql wrapper for the search PoC. Output is captured through files (not the console) so
// UTF-8 Persian survives on Windows consoles, and PGCLIENTENCODING is pinned to UTF8.
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_DB = 'Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev';

export function resolveConnection() {
  const raw = process.env.VELORA_POC_DB ?? DEFAULT_DB;
  const parts = {};
  for (const pair of raw.split(';')) {
    const index = pair.indexOf('=');
    if (index > 0) parts[pair.slice(0, index).trim().toLowerCase()] = pair.slice(index + 1).trim();
  }

  return {
    host: parts.host ?? '127.0.0.1',
    port: String(parts.port ?? '5432'),
    database: parts.database ?? parts.dbname ?? 'velora',
    user: parts.username ?? parts.user ?? 'velora',
    password: parts.password ?? '',
  };
}

export function psqlBinary() {
  return process.env.VELORA_POC_PSQL ?? 'psql';
}

function baseArgs(connection) {
  return [
    '-h', connection.host,
    '-p', connection.port,
    '-U', connection.user,
    '-d', connection.database,
    '-X',          // ignore ~/.psqlrc
    '-q',
    '-v', 'ON_ERROR_STOP=1',
  ];
}

function childEnv(connection) {
  return { ...process.env, PGPASSWORD: connection.password, PGCLIENTENCODING: 'UTF8' };
}

export function run(connection, extraArgs, { timeoutMs } = {}) {
  const result = spawnSync(psqlBinary(), [...baseArgs(connection), ...extraArgs], {
    env: childEnv(connection),
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    timeout: timeoutMs && timeoutMs > 0 ? timeoutMs : undefined,
    windowsHide: true,
  });

  if (result.error) throw result.error;
  return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

let scratch = null;
function scratchFile(name, contents) {
  if (!scratch) scratch = mkdtempSync(join(tmpdir(), 'velora-search-poc-'));
  const file = join(scratch, name);
  writeFileSync(file, contents ?? '', 'utf8');
  return file;
}

export function cleanup() {
  if (scratch) {
    rmSync(scratch, { recursive: true, force: true });
    scratch = null;
  }
}

/** Runs an existing SQL file, passing -v variables. Throws on psql failure. */
export function runFile(connection, file, variables = {}, options = {}) {
  const args = ['-f', file];
  for (const [key, value] of Object.entries(variables)) args.push('-v', `${key}=${value}`);
  const result = run(connection, args, options);
  if (result.status !== 0) {
    throw new Error(`psql failed for ${file}:\n${result.stderr || result.stdout}`);
  }
  return result;
}

/** Runs inline SQL, writing the raw (unaligned) result to an output file and returning it as UTF-8. */
export function runToFile(connection, sql, name = 'query.sql', options = {}) {
  const input = scratchFile(name, sql);
  const output = scratchFile(`${name}.out`, '');
  const result = run(connection, ['-tA', '-f', input, '-o', output], options);
  if (result.status !== 0) {
    throw new Error(`psql failed for ${name}:\n${result.stderr || result.stdout}`);
  }
  return readFileSync(output, 'utf8');
}

/** Runs a single scalar/JSON query and returns the trimmed UTF-8 text. */
export function query(connection, sql, options = {}) {
  return runToFile(connection, sql, 'scalar.sql', options).trim();
}
