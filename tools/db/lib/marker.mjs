// Builds and writes `artifacts/db-apply.json`.
//
// The marker is the only thing that lets Commerce publish a listing (`DatabaseApplyPolicy`).
// It must therefore be impossible to write `applied: true` unless every module was verified
// against a real database. The previous version always wrote `applied: true`, even for a
// partial or failed apply.
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const MARKER_PATH = 'artifacts/db-apply.json';
export const APPLY_ORDER = ['catalog', 'commerce', 'inventory', 'identity', 'platform', 'content'];

export class MarkerRefusedError extends Error {
  constructor(problems) {
    super(`Refusing to write the apply marker: ${problems.join('; ')}`);
    this.name = 'MarkerRefusedError';
    this.problems = problems;
  }
}

/** Problems that make an apply incomplete. Empty array means the marker may be written. */
export function markerProblems(report) {
  if (!report) {
    return ['no verification report'];
  }
  if (report.unavailable) {
    return [report.error ?? 'database unavailable'];
  }
  if (report.ok === false) {
    return [...(report.errors?.length ? report.errors : ['verification report is not ok'])];
  }
  if (!Array.isArray(report.modules) || report.modules.length === 0) {
    return ['verification report has no modules'];
  }

  const problems = [];
  const bySchema = new Map(report.modules.map((entry) => [entry.schema, entry]));

  for (const schema of APPLY_ORDER) {
    const entry = bySchema.get(schema);
    if (!entry) {
      problems.push(`${schema}: not verified`);
      continue;
    }
    if (!entry.schemaExists) {
      problems.push(`${schema}: schema missing`);
    }
    if (entry.ok === false) {
      problems.push(`${schema}: verification failed`);
    }
    if (!entry.migrations || entry.migrations.length === 0) {
      problems.push(`${schema}: no applied migrations`);
    }
    for (const [table, value] of Object.entries(entry.tables ?? {})) {
      if (value === null || value === undefined) {
        problems.push(`${schema}: table ${table} missing`);
      }
    }
  }

  return problems;
}

export function buildMarker({ report, gitSha, seed = false, environment = null }) {
  const problems = markerProblems(report);
  if (problems.length > 0) {
    throw new MarkerRefusedError(problems);
  }

  return {
    applied: true,
    appliedAt: new Date().toISOString(),
    database: report.database ?? null,
    environment,
    gitSha: gitSha ?? null,
    seed: Boolean(seed),
    order: APPLY_ORDER,
    modules: Object.fromEntries(
      report.modules.map((entry) => [
        entry.schema,
        {
          schema: entry.schema,
          migrations: entry.migrations.length,
          migrationIds: entry.migrations,
          tables: entry.tables,
        },
      ]),
    ),
    counts: report.counts ?? {},
    tool: 'tools/db/apply-migrations',
    note: 'Written only after the migration job verified all six schemas against PostgreSQL.',
  };
}

export async function writeMarker(marker, options = {}) {
  const target = resolve(options.path ?? MARKER_PATH);
  if (options.dryRun) {
    return { written: false, path: target, marker };
  }

  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${JSON.stringify(marker, null, 2)}\n`, 'utf8');
  await rename(temporary, target);
  return { written: true, path: target, marker };
}

export function readMarker(path = MARKER_PATH) {
  const target = resolve(path);
  if (!existsSync(target)) {
    return null;
  }
  return JSON.parse(readFileSync(target, 'utf8'));
}
