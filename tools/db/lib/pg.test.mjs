import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { parseConnectionString, portablePgDirs, repoRoot, resolvePgBinary, toLibpq, maskConnectionString } from './pg.mjs';

test('parses an ADO.NET connection string', () => {
  const parts = parseConnectionString('Host=db;Port=5433;Database=velora;Username=app;Password=s3cret');
  assert.equal(parts.host, 'db');
  assert.equal(parts.port, '5433');
  assert.equal(parts.database, 'velora');
  assert.equal(parts.username, 'app');
  assert.equal(parts.password, 's3cret');
});

test('accepts aliases used by different .NET clients', () => {
  const parts = parseConnectionString('Server=localhost;Initial Catalog=velora;User Id=app;Pwd=pass');
  assert.equal(parts.host, 'localhost');
  assert.equal(parts.database, 'velora');
  assert.equal(parts.username, 'app');
  assert.equal(parts.password, 'pass');
});

test('maps ADO.NET SSL mode names to libpq names', () => {
  assert.equal(parseConnectionString('Host=x;SSL Mode=VerifyFull').sslmode, 'verify-full');
  assert.equal(parseConnectionString('Host=x;SslMode=Require').sslmode, 'require');
  assert.equal(parseConnectionString('Host=x;SSL Mode=Nonsense').sslmode, undefined);
});

test('converts to libpq keyword syntax', () => {
  const libpq = toLibpq('Host=db;Port=5432;Database=velora;Username=app;Password=pass');
  assert.equal(libpq, 'host=db port=5432 dbname=velora user=app password=pass');
});

test('quotes values that libpq cannot take bare', () => {
  const libpq = toLibpq("Host=db;Database=velora;Username=app;Password=a b'c\\d");
  assert.match(libpq, /password='a b\\'c\\\\d'/);
});

test('passes a libpq URI through unchanged', () => {
  const uri = 'postgresql://app:pass@db:5432/velora?sslmode=require';
  assert.equal(toLibpq(uri), uri);
});

test('parses a libpq URI', () => {
  const parts = parseConnectionString('postgresql://app:p%40ss@db:5432/velora?sslmode=require');
  assert.equal(parts.host, 'db');
  assert.equal(parts.database, 'velora');
  assert.equal(parts.username, 'app');
  assert.equal(parts.password, 'p@ss');
  assert.equal(parts.sslmode, 'require');
});

test('never prints the password', () => {
  const masked = maskConnectionString('Host=db;Database=velora;Username=app;Password=s3cret');
  assert.equal(masked, 'Host=db;Database=velora;Username=app;Password=***');
  assert.ok(!masked.includes('s3cret'));
});

test('searches portable PostgreSQL client directories', () => {
  const previous = process.env.VELORA_PG_BIN;
  process.env.VELORA_PG_BIN = 'C:\\custom\\pg\\bin';
  try {
    const dirs = portablePgDirs();
    assert.equal(dirs[0], 'C:\\custom\\pg\\bin');
    assert.ok(dirs.includes(join(repoRoot, '.tools', 'pgsql', 'bin')));
  } finally {
    if (previous === undefined) {
      delete process.env.VELORA_PG_BIN;
    } else {
      process.env.VELORA_PG_BIN = previous;
    }
  }
});

test('resolvePgBinary returns null for a missing binary', () => {
  assert.equal(resolvePgBinary('velora-definitely-missing-pg-binary'), null);
});
