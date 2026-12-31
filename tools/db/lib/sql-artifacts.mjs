// Offline consistency check between EF migration classes and the idempotent SQL artifacts.
//
// Why: the SQL path (`artifacts/sql/*.sql`) and the EF path (`dotnet ef database update`) must
// agree on (a) which migrations exist and (b) which schema owns the history table. A mismatch
// means the migration job either re-applies a migration or reports "nothing to do" while the
// runtime sees zero applied migrations. This check runs without PostgreSQL/Docker.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const MODULES = [
  {
    module: 'Catalog',
    schema: 'catalog',
    required: [
      'vehicles',
      'vehicle_media',
      'vehicle_models',
      'vehicle_generations',
      'vehicle_trims',
      'vehicle_trim_years',
      'specification_definitions',
      'vehicle_specifications',
      'feature_definitions',
      'feature_categories',
      'feature_definition_categories',
      'trim_year_features',
      'vehicle_model_translations',
      'vehicle_generation_translations',
      'vehicle_trim_translations',
      'vehicle_import_batches',
      'vehicle_search_documents',
      'search_no_result_aggregates',
      'infra.outbox_messages',
      'infra.inbox_messages',
      'infra.audit_events',
      'infra.idempotency_keys',
    ],
  },
  {
    module: 'Commerce',
    schema: 'commerce',
    required: [
      'listings',
      'price_book',
      'listing_images',
      'listing_prices',
      'listing_price_changes',
      'purchase_requests',
      'quotations',
      'orders',
      'payment_intents',
      'payment_webhook_receipts',
    ],
  },
  {
    module: 'Inventory',
    schema: 'inventory',
    required: [
      'stock_items',
      'stock_movements',
      'reservations',
      'vehicle_inspections',
      'vehicle_inspection_items',
    ],
  },
  {
    module: 'Identity',
    schema: 'identity',
    required: ['users', 'sessions', 'one_time_tokens', 'user_mfa_factors'],
  },
  {
    module: 'Platform',
    schema: 'platform',
    required: ['feature_flags'],
  },
  {
    module: 'Content',
    schema: 'content',
    required: ['articles', 'article_translations', 'article_revisions', 'article_publications'],
  },
];

const HISTORY_TABLE = '__ef_migrations_history';

export function migrationIdsFromClasses(repoRoot, module) {
  const dir = join(repoRoot, 'src', 'Modules', module, `Velora.${module}.Infrastructure`, 'Migrations');
  if (!existsSync(dir)) {
    return { ids: [], error: `missing migrations directory: ${dir}` };
  }

  // EF writes the [Migration("...")] attribute into the generated `.Designer.cs` file.
  const ids = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.Designer.cs') || file.endsWith('ModelSnapshot.cs')) {
      continue;
    }
    const text = readFileSync(join(dir, file), 'utf8');
    const match = text.match(/\[Migration\("([^"]+)"\)\]/);
    if (!match) {
      return { ids: [], error: `${file} has no [Migration("...")] attribute` };
    }
    ids.push(match[1]);
  }

  return { ids: ids.sort(), error: null };
}

export function migrationIdsFromSql(sql) {
  const ids = new Set();
  for (const match of sql.matchAll(/MigrationId"\s*=\s*'([^']+)'/g)) {
    ids.add(match[1]);
  }
  return [...ids].sort();
}

export function checkSqlArtifacts(repoRoot) {
  const errors = [];
  const modules = [];

  for (const entry of MODULES) {
    const sqlPath = join(repoRoot, 'artifacts', 'sql', `${entry.schema}.sql`);
    if (!existsSync(sqlPath)) {
      errors.push(`${entry.schema}: missing ${sqlPath}`);
      modules.push({ ...entry, ok: false });
      continue;
    }

    const sql = readFileSync(sqlPath, 'utf8');
    const expectedHistory = `CREATE TABLE IF NOT EXISTS ${entry.schema}.${HISTORY_TABLE}`;
    const problems = [];

    if (!sql.includes(expectedHistory)) {
      problems.push(`history table must be ${entry.schema}.${HISTORY_TABLE}`);
    }

    // The legacy default-schema table (what a design-time factory without MigrationsHistoryTable
    // produces) must never appear: EF would then look in the wrong schema at runtime.
    if (/CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory"/i.test(sql) ||
        /FROM "__EFMigrationsHistory"/i.test(sql)) {
      problems.push('uses the default-schema "__EFMigrationsHistory" table');
    }

    for (const table of entry.required) {
      const qualified = table.includes('.') ? table : `${entry.schema}.${table}`;
      if (!new RegExp(`CREATE TABLE (IF NOT EXISTS )?"?${qualified.replace('.', '\\.')}"?`).test(sql)) {
        problems.push(`missing table ${qualified}`);
      }
    }

    const fromClasses = migrationIdsFromClasses(repoRoot, entry.module);
    if (fromClasses.error) {
      problems.push(fromClasses.error);
    } else {
      const fromSql = migrationIdsFromSql(sql);
      const missing = fromClasses.ids.filter((id) => !fromSql.includes(id));
      const extra = fromSql.filter((id) => !fromClasses.ids.includes(id));
      if (missing.length > 0) {
        problems.push(`SQL is missing migrations: ${missing.join(', ')}`);
      }
      if (extra.length > 0) {
        problems.push(`SQL has unknown migrations: ${extra.join(', ')}`);
      }
    }

    if (problems.length > 0) {
      errors.push(...problems.map((p) => `${entry.schema}: ${p}`));
    }

    modules.push({
      ...entry,
      ok: problems.length === 0,
      migrations: fromClasses.ids,
      problems,
    });
  }

  return { ok: errors.length === 0, modules, errors };
}
