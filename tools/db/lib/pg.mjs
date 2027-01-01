// Shared PostgreSQL helpers for the migration/verify tooling.
//
// Two real problems this solves:
//  1. `psql --dbname` does NOT understand the ADO.NET connection string the .NET services use
//     ("Host=...;Port=...;Database=..."), so the old verify script could never connect.
//  2. The database may only be reachable from the compose network. When `psql` is not installed
//     we can still run SQL through `docker compose exec -T db psql`.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export class PgUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PgUnavailableError';
    this.code = 'PG_UNAVAILABLE';
  }
}

const ADO_ALIASES = {
  host: ['host', 'server', 'data source', 'datasource'],
  port: ['port'],
  database: ['database', 'initial catalog', 'dbname'],
  username: ['username', 'user id', 'userid', 'user', 'uid'],
  password: ['password', 'pwd'],
  sslmode: ['ssl mode', 'sslmode'],
};

const SSL_MODES = {
  disable: 'disable',
  allow: 'allow',
  prefer: 'prefer',
  require: 'require',
  verifyca: 'verify-ca',
  'verify-ca': 'verify-ca',
  verifyfull: 'verify-full',
  'verify-full': 'verify-full',
};

function normalizeSslMode(value) {
  if (!value) {
    return undefined;
  }
  return SSL_MODES[value.trim().toLowerCase().replace(/\s+/g, '')] ?? undefined;
}

/**
 * Parses either a libpq URI (`postgresql://...`) or an ADO.NET key/value string.
 * Returns `undefined` fields for anything not supplied; never throws on unknown keys.
 */
export function parseConnectionString(connectionString) {
  if (!connectionString || typeof connectionString !== 'string') {
    return {};
  }

  const trimmed = connectionString.trim();
  if (/^postgres(ql)?:\/\//i.test(trimmed)) {
    const url = new URL(trimmed);
    return {
      host: url.hostname || undefined,
      port: url.port || undefined,
      database: decodeURIComponent(url.pathname.replace(/^\//, '')) || undefined,
      username: url.username ? decodeURIComponent(url.username) : undefined,
      password: url.password ? decodeURIComponent(url.password) : undefined,
      sslmode: normalizeSslMode(url.searchParams.get('sslmode') ?? undefined),
    };
  }

  const values = new Map();
  for (const part of trimmed.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) {
      continue;
    }
    const key = part.slice(0, index).trim().toLowerCase();
    const value = part.slice(index + 1).trim();
    values.set(key, value);
  }

  const pick = (aliases) => {
    for (const alias of aliases) {
      if (values.has(alias) && values.get(alias) !== '') {
        return values.get(alias);
      }
    }
    return undefined;
  };

  return {
    host: pick(ADO_ALIASES.host),
    port: pick(ADO_ALIASES.port),
    database: pick(ADO_ALIASES.database),
    username: pick(ADO_ALIASES.username),
    password: pick(ADO_ALIASES.password),
    sslmode: normalizeSslMode(pick(ADO_ALIASES.sslmode)),
  };
}

function quoteLibpqValue(value) {
  if (/^[A-Za-z0-9_./:@+-]+$/.test(value)) {
    return value;
  }
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/** Converts an ADO.NET/URI connection string into libpq keyword syntax for `psql`. */
export function toLibpq(connectionString) {
  if (/^postgres(ql)?:\/\//i.test(connectionString.trim())) {
    return connectionString.trim();
  }

  const parts = parseConnectionString(connectionString);
  const pairs = [
    ['host', parts.host],
    ['port', parts.port],
    ['dbname', parts.database],
    ['user', parts.username],
    ['password', parts.password],
    ['sslmode', parts.sslmode],
  ];

  return pairs
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${quoteLibpqValue(String(value))}`)
    .join(' ');
}

/** Safe for logs: never prints the password. */
export function maskConnectionString(connectionString) {
  if (!connectionString) {
    return '';
  }
  return connectionString.replace(/(password|pwd)\s*=\s*[^;]*/gi, '$1=***');
}

export function commandWorks(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true });
  return !result.error && result.status === 0;
}

/**
 * Ordered directories for the repo/portable PostgreSQL client binaries. Mirrors the
 * lookup in tools/db/reset-test-db.ps1 so the Node tooling works without psql on PATH.
 */
export function portablePgDirs() {
  const dirs = [];
  if (process.env.VELORA_PG_BIN) {
    dirs.push(process.env.VELORA_PG_BIN);
  }
  dirs.push(join(repoRoot, '.tools', 'pgsql', 'bin'));
  if (process.platform === 'win32') {
    dirs.push('F:\\pg\\pgsql\\bin');
  }
  return dirs;
}

/**
 * Resolves a PostgreSQL client binary (`psql`, `pg_dump`, `pg_restore`) from PATH or
 * the portable install directories. Returns the working executable path, or `null`.
 */
export function resolvePgBinary(binary) {
  if (commandWorks(binary, ['--version'])) {
    return binary;
  }
  const names = process.platform === 'win32' ? [`${binary}.exe`, binary] : [binary];
  for (const dir of portablePgDirs()) {
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate) && commandWorks(candidate, ['--version'])) {
        return candidate;
      }
    }
  }
  return null;
}

/**
 * Chooses how to reach PostgreSQL: `psql` on PATH or a portable install, or the compose
 * container. `VELORA_DB_RUNNER=psql|docker` overrides auto-detection.
 */
export function detectRunner(explicit) {
  const requested = explicit ?? process.env.VELORA_DB_RUNNER;
  if (requested === 'psql' || requested === 'docker') {
    return requested;
  }
  if (resolvePgBinary('psql')) {
    return 'psql';
  }
  if (commandWorks('docker', ['compose', 'version'])) {
    return 'docker';
  }
  return null;
}

/**
 * Runs one SQL statement and returns `{ ok, status, stdout, stderr, runner }`.
 * Never logs the connection string.
 */
export function runSql(sql, options = {}) {
  const connectionString = options.connectionString ?? process.env.VELORA_DB_URL ?? process.env.VELORA_DB;
  const runner = detectRunner(options.runner);

  if (!runner) {
    throw new PgUnavailableError(
      'No PostgreSQL client available. Install psql, use the portable PostgreSQL tools, start Docker Desktop, or set VELORA_DB_RUNNER.',
    );
  }

  const parts = parseConnectionString(connectionString ?? '');
  const separator = options.fieldSeparator ?? '|';
  const common = [
    '--no-psqlrc',
    '--quiet',
    '--no-align',
    '--tuples-only',
    '--field-separator',
    separator,
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    sql,
  ];

  let command;
  let args;
  if (runner === 'docker') {
    const service = options.service ?? process.env.VELORA_DB_SERVICE ?? 'db';
    const user = parts.username ?? process.env.VELORA_DB_USER ?? 'velora';
    const database = parts.database ?? process.env.VELORA_DB_NAME ?? 'velora';
    command = 'docker';
    args = ['compose', 'exec', '-T', service, 'psql', '-U', user, '-d', database, ...common];
  } else {
    if (!connectionString) {
      throw new PgUnavailableError('Set VELORA_DB_URL (or VELORA_DB) before running SQL.');
    }
    command = resolvePgBinary('psql') ?? 'psql';
    args = ['--dbname', toLibpq(connectionString), ...common];
  }

  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repoRoot,
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, PGPASSWORD: parts.password ?? process.env.PGPASSWORD ?? '' },
  });

  if (result.error) {
    throw new PgUnavailableError(`Could not run ${command}: ${result.error.message}`);
  }

  return {
    ok: result.status === 0,
    status: result.status ?? 1,
    stdout: (result.stdout ?? '').trim(),
    stderr: (result.stderr ?? '').trim(),
    runner,
  };
}

/** Polls `select 1` until the database accepts connections or the attempt budget runs out. */
export async function waitForDatabase(options = {}) {
  const attempts = options.attempts ?? 30;
  const delayMs = options.delayMs ?? 2000;
  const log = options.log ?? (() => {});

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = runSql('select 1', { ...options, fieldSeparator: '|' });
      if (result.ok) {
        log(`db: reachable after ${attempt} attempt(s)`);
        return true;
      }
    } catch (error) {
      if (error.code !== 'PG_UNAVAILABLE') {
        throw error;
      }
      log(`db: ${error.message}`);
    }

    if (attempt < attempts) {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
    }
  }

  return false;
}
