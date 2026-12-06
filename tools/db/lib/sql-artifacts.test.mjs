import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { checkSqlArtifacts, migrationIdsFromSql } from './sql-artifacts.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('migration ids are de-duplicated and sorted', () => {
  const sql = `
    WHERE "MigrationId" = '20260101000000_Initial'
    WHERE "MigrationId" = '20260101000000_Initial'
    WHERE "MigrationId" = '20260202000000_Second'
  `;
  assert.deepEqual(migrationIdsFromSql(sql), ['20260101000000_Initial', '20260202000000_Second']);
});

test('the committed SQL artifacts match the committed migrations', () => {
  const report = checkSqlArtifacts(repoRoot);
  assert.deepEqual(report.errors, []);
  assert.equal(report.ok, true);
  assert.equal(report.modules.length, 4);
});

test('detects the default-schema history table regression', () => {
  const root = mkdtempSync(join(tmpdir(), 'velora-sql-'));
  try {
    const migrations = join(root, 'src', 'Modules', 'Catalog', 'Velora.Catalog.Infrastructure', 'Migrations');
    mkdirSync(migrations, { recursive: true });
    writeFileSync(
      join(migrations, '20260101000000_InitialCreate.Designer.cs'),
      '[Migration("20260101000000_InitialCreate")]\npartial class InitialCreate { }',
    );

    const sqlDir = join(root, 'artifacts', 'sql');
    mkdirSync(sqlDir, { recursive: true });
    writeFileSync(
      join(sqlDir, 'catalog.sql'),
      [
        'CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" ("MigrationId" text);',
        'CREATE TABLE IF NOT EXISTS catalog.vehicles (id uuid);',
        'CREATE TABLE IF NOT EXISTS catalog.vehicle_media (id uuid);',
        'CREATE TABLE IF NOT EXISTS infra.outbox_messages (id uuid);',
        'CREATE TABLE IF NOT EXISTS infra.inbox_messages (id uuid);',
        `DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260101000000_InitialCreate') THEN NULL; END IF; END $$;`,
      ].join('\n'),
    );

    const report = checkSqlArtifacts(root);
    const catalog = report.modules.find((entry) => entry.schema === 'catalog');
    assert.equal(catalog.ok, false);
    assert.ok(
      catalog.problems.some((problem) => problem.includes('default-schema')),
      catalog.problems.join('; '),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('detects a SQL artifact that is missing a migration', () => {
  const root = mkdtempSync(join(tmpdir(), 'velora-sql-'));
  try {
    const migrations = join(root, 'src', 'Modules', 'Catalog', 'Velora.Catalog.Infrastructure', 'Migrations');
    mkdirSync(migrations, { recursive: true });
    writeFileSync(
      join(migrations, '20260101000000_InitialCreate.Designer.cs'),
      '[Migration("20260101000000_InitialCreate")]\npartial class InitialCreate { }',
    );
    writeFileSync(
      join(migrations, '20260202000000_Second.Designer.cs'),
      '[Migration("20260202000000_Second")]\npartial class Second { }',
    );

    const sqlDir = join(root, 'artifacts', 'sql');
    mkdirSync(sqlDir, { recursive: true });
    writeFileSync(
      join(sqlDir, 'catalog.sql'),
      [
        'CREATE TABLE IF NOT EXISTS catalog.__ef_migrations_history ("MigrationId" text);',
        'CREATE TABLE IF NOT EXISTS catalog.vehicles (id uuid);',
        'CREATE TABLE IF NOT EXISTS catalog.vehicle_media (id uuid);',
        'CREATE TABLE IF NOT EXISTS infra.outbox_messages (id uuid);',
        'CREATE TABLE IF NOT EXISTS infra.inbox_messages (id uuid);',
        `SELECT 1 WHERE "MigrationId" = '20260101000000_InitialCreate';`,
      ].join('\n'),
    );

    const report = checkSqlArtifacts(root);
    const catalog = report.modules.find((entry) => entry.schema === 'catalog');
    assert.ok(
      catalog.problems.some((problem) => problem.includes('20260202000000_Second')),
      catalog.problems.join('; '),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
