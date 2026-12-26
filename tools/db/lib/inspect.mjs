// Reads real facts from PostgreSQL (schemas, tables, migration history, row counts).
// Every value is measured; nothing is assumed. A missing table is reported as `null`,
// never as zero, so a half-applied schema cannot look healthy.
import { runSql, PgUnavailableError, parseConnectionString } from './pg.mjs';
import { MODULES } from './sql-artifacts.mjs';

const HISTORY_TABLE = '__ef_migrations_history';

function scalar(sql, options) {
  try {
    const result = runSql(sql, options);
    if (!result.ok) {
      return { value: null, error: result.stderr || `exit ${result.status}` };
    }
    return { value: result.stdout, error: null };
  } catch (error) {
    if (error.code === 'PG_UNAVAILABLE') {
      throw error;
    }
    return { value: null, error: error.message };
  }
}

function count(table, options) {
  const [schema, name] = table.includes('.') ? table.split('.') : [null, table];
  const qualified = schema ? `"${schema}"."${name}"` : `"${name}"`;
  const result = scalar(`select count(*)::bigint from ${qualified}`, options);
  if (result.value === null) {
    return { count: null, error: result.error };
  }
  const value = Number(result.value);
  return { count: Number.isFinite(value) ? value : null, error: null };
}

/**
 * Collects the migration/readiness report.
 * @returns {Promise<{ok:boolean, unavailable?:boolean, error?:string, database?:string,
 *   runner?:string, modules:Array, counts:Object, errors:string[]}>}
 */
export async function collectReport(connectionString, options = {}) {
  const errors = [];
  let database = null;
  let runner = null;

  try {
    const dbResult = runSql('select current_database()', { ...options, connectionString });
    runner = dbResult.runner;
    if (!dbResult.ok) {
      return {
        ok: false,
        unavailable: true,
        error: dbResult.stderr || `psql exit ${dbResult.status}`,
        modules: [],
        counts: {},
        errors: [dbResult.stderr || 'database query failed'],
      };
    }
    database = dbResult.stdout || parseConnectionString(connectionString).database || null;
  } catch (error) {
    if (error.code === 'PG_UNAVAILABLE') {
      return { ok: false, unavailable: true, error: error.message, modules: [], counts: {}, errors: [error.message] };
    }
    throw error;
  }

  const modules = [];
  for (const entry of MODULES) {
    const schemaCheck = scalar(
      `select count(*)::int from information_schema.schemata where schema_name = '${entry.schema}'`,
      { ...options, connectionString },
    );

    const schemaExists = schemaCheck.value === '1';
    if (!schemaExists) {
      errors.push(`${entry.schema}: schema missing`);
    }

    const tables = {};
    for (const table of entry.required) {
      // `required` holds schema-local names; `count()` needs a schema-qualified target.
      // Unqualified `"vehicles"` would check `public.vehicles`, not `catalog.vehicles`.
      const qualifiedTable = table.includes('.') ? table : `${entry.schema}.${table}`;
      const result = count(qualifiedTable, { ...options, connectionString });
      tables[table] = result.count;
      if (result.count === null) {
        errors.push(`${entry.schema}: table ${table} missing or unreadable`);
      }
    }

    const history = scalar(
      `select "MigrationId" from ${entry.schema}.${HISTORY_TABLE} order by "MigrationId"`,
      { ...options, connectionString },
    );
    const migrationIds = history.value ? history.value.split(/\r?\n/).filter(Boolean) : [];
    if (migrationIds.length === 0) {
      errors.push(`${entry.schema}: no applied migrations in ${entry.schema}.${HISTORY_TABLE}`);
    }

    modules.push({
      module: entry.module,
      schema: entry.schema,
      schemaExists,
      tables,
      migrations: migrationIds,
      ok: schemaExists && migrationIds.length > 0 && Object.values(tables).every((v) => v !== null),
    });
  }

  const counts = {};
  for (const table of [
    'catalog.vehicles',
    'catalog.vehicle_media',
    'catalog.brands',
    'catalog.vehicle_models',
    'catalog.vehicle_generations',
    'catalog.vehicle_trims',
    'catalog.vehicle_trim_years',
    'catalog.specification_definitions',
    'catalog.vehicle_specifications',
    'catalog.feature_definitions',
    'catalog.feature_categories',
    'catalog.feature_definition_categories',
    'catalog.trim_year_features',
    'catalog.vehicle_model_translations',
    'catalog.vehicle_generation_translations',
    'catalog.vehicle_trim_translations',
    'catalog.vehicle_import_batches',
    'commerce.listings',
    'commerce.listing_images',
    'commerce.listing_prices',
    'commerce.price_book',
    'inventory.stock_items',
    'inventory.reservations',
    'identity.users',
    'identity.sessions',
    'identity.user_mfa_factors',
    'platform.feature_flags',
    'infra.audit_events',
    'infra.outbox_messages',
  ]) {
    const result = count(table, { ...options, connectionString });
    counts[table] = result.count;
  }

  return {
    ok: errors.length === 0,
    checkedAt: new Date().toISOString(),
    database,
    runner,
    modules,
    counts,
    errors,
  };
}

/** Structural gate: all four schemas, required tables, and at least one applied migration each. */
export function structuralProblems(report) {
  if (!report.ok && report.unavailable) {
    return [report.error ?? 'database unavailable'];
  }
  return [...report.errors];
}

/**
 * Data gate used after seeding. Prices are reported, not required: the reference price sheet is
 * human input and may legitimately be empty. Vehicles/media/listings are seeded from committed data.
 */
export function dataProblems(report, expectations = {}) {
  // Must match the committed seed/listings data; inspect.test.mjs guards this against drift.
  const expected = {
    'catalog.vehicles': 29,
    'catalog.vehicle_media': 105,
    'commerce.listings': 29,
    'commerce.listing_images': 105,
    ...expectations,
  };

  const problems = [];
  for (const [table, want] of Object.entries(expected)) {
    const got = report.counts[table];
    if (got === null || got === undefined) {
      problems.push(`${table}: missing (expected ${want})`);
    } else if (got !== want) {
      problems.push(`${table}: ${got} rows (expected ${want})`);
    }
  }
  return problems;
}
