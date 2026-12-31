import assert from 'node:assert/strict';
import test from 'node:test';
import { extractUpBody, scanMigrationSource } from './migration-safety.mjs';

function migration(upBody, downBody = 'migrationBuilder.Sql("SELECT 1");') {
  return `public partial class M : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
${upBody}
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
${downBody}
    }
}`;
}

test('extractUpBody ignores Down operations', () => {
  const source = migration('migrationBuilder.AddColumn<string>(nullable: true);', 'migrationBuilder.DropTable(name: "x");');
  const body = extractUpBody(source);
  assert.match(body, /AddColumn/);
  assert.doesNotMatch(body, /DropTable/);
});

test('additive nullable column and table creation pass', () => {
  const source = migration(`
    migrationBuilder.CreateTable(name: "t", columns: table => new { id = table.Column<Guid>(nullable: false) });
    migrationBuilder.AddColumn<string>(name: "c", table: "t", nullable: true);
    migrationBuilder.AddColumn<string>(name: "d", table: "t", nullable: false, defaultValue: "x");
  `);
  const result = scanMigrationSource(source, 'safe.cs');
  assert.deepEqual(result.violations, []);
});

test('destructive operations in Up fail', () => {
  const cases = [
    'migrationBuilder.DropColumn(name: "c", table: "t");',
    'migrationBuilder.DropTable(name: "t");',
    'migrationBuilder.RenameColumn(name: "a", newName: "b", table: "t");',
    'migrationBuilder.AlterColumn<string>(name: "c", table: "t", nullable: false);',
    'migrationBuilder.DropIndex(name: "ix", table: "t");',
  ];
  for (const operation of cases) {
    const result = scanMigrationSource(migration(operation), 'bad.cs');
    assert.equal(result.violations.length, 1, operation);
  }
});

test('non-null AddColumn without default fails; defaultValueSql counts as default', () => {
  const bad = scanMigrationSource(
    migration('migrationBuilder.AddColumn<string>(name: "c", table: "t", nullable: false);'),
    'bad.cs',
  );
  assert.equal(bad.violations[0].rule, 'add-column-not-null-without-default');

  const good = scanMigrationSource(
    migration('migrationBuilder.AddColumn<DateTimeOffset>(name: "c", table: "t", nullable: false, defaultValueSql: "now()");'),
    'good.cs',
  );
  assert.deepEqual(good.violations, []);
});

test('raw destructive SQL fails, non-concurrent index is a warning', () => {
  const destructive = scanMigrationSource(
    migration('migrationBuilder.Sql("DROP TABLE old_thing");'),
    'sql.cs',
  );
  assert.equal(destructive.violations[0].rule, 'destructive-raw-sql');

  const warning = scanMigrationSource(
    migration('migrationBuilder.Sql("CREATE INDEX ix_t ON t (c)");'),
    'idx.cs',
  );
  assert.deepEqual(warning.violations, []);
  assert.equal(warning.warnings[0].rule, 'create-index-not-concurrent');

  const concurrent = scanMigrationSource(
    migration('migrationBuilder.Sql("CREATE INDEX CONCURRENTLY ix_t ON t (c)");'),
    'idx2.cs',
  );
  assert.deepEqual(concurrent.warnings, []);
});

test('explicit allow annotation with a reason suppresses the violation', () => {
  const source = migration(`
    // migration-safety: allow table is empty in every deployed environment (verified 2026-12-31)
    migrationBuilder.DropTable(name: "obsolete");
  `);
  const result = scanMigrationSource(source, 'allowed.cs');
  assert.deepEqual(result.violations, []);
});

test('a short/empty allow annotation does not suppress the violation', () => {
  const source = migration(`
    // migration-safety: allow x
    migrationBuilder.DropTable(name: "obsolete");
  `);
  const result = scanMigrationSource(source, 'allowed.cs');
  assert.equal(result.violations.length, 1);
});

test('constraint/sequence drops are treated as destructive', () => {
  const cases = [
    'migrationBuilder.DropPrimaryKey(name: "pk", table: "t");',
    'migrationBuilder.DropForeignKey(name: "fk", table: "t");',
    'migrationBuilder.DropUniqueConstraint(name: "uq", table: "t");',
    'migrationBuilder.DropCheckConstraint(name: "ck", table: "t");',
    'migrationBuilder.DropSchema(name: "s");',
    'migrationBuilder.DropSequence(name: "seq");',
  ];
  for (const operation of cases) {
    const result = scanMigrationSource(migration(operation), 'bad.cs');
    assert.equal(result.violations.length, 1, operation);
  }
});

test('raw SQL DDL variants are detected', () => {
  for (const sql of [
    'DROP SCHEMA old_schema CASCADE',
    'ALTER TABLE t DROP CONSTRAINT ck',
    'ALTER TABLE t DROP COLUMN c',
    'ALTER COLUMN c TYPE int',
    'DELETE FROM t',
  ]) {
    const result = scanMigrationSource(migration(`migrationBuilder.Sql("${sql}");`), 'sql.cs');
    assert.equal(result.violations[0]?.rule, 'destructive-raw-sql', sql);
  }
});

test('braces and parentheses inside strings/comments do not confuse Up extraction', () => {
  const source = migration(`
    migrationBuilder.Sql(@"SELECT '{' || '}' AS braces");
    // } this brace is a comment
    migrationBuilder.Sql("SELECT ')' AS paren");
    migrationBuilder.DropColumn(name: "c", table: "t");
  `);
  const body = extractUpBody(source);
  assert.match(body, /DropColumn/);
  const result = scanMigrationSource(source, 'braces.cs');
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0].rule, 'destructive-DropColumn');
});

test('verbatim and raw SQL strings are scanned correctly', () => {
  const verbatim = scanMigrationSource(
    migration('migrationBuilder.Sql(@"DROP TABLE ""legacy""");'),
    'verbatim.cs',
  );
  assert.equal(verbatim.violations[0]?.rule, 'destructive-raw-sql');

  const raw = scanMigrationSource(
    migration('migrationBuilder.Sql("""DROP INDEX ix_old;""");'),
    'raw.cs',
  );
  assert.equal(raw.violations[0]?.rule, 'destructive-raw-sql');
});
