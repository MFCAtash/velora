import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const nightly = readFileSync('.github/workflows/nightly.yml', 'utf8');
const cd = readFileSync('.github/workflows/cd.yml', 'utf8');

test('PR CI keeps the required fast gates', () => {
  for (const required of [
    'dotnet test tests/Velora.UnitTests',
    'dotnet test tests/Velora.Architecture.Tests',
    'dotnet test tests/Velora.IntegrationTests',
    'pnpm run quality:test',
    'pnpm --dir src/Clients/web run test:cross-browser',
    'pnpm --dir src/Clients/web run test:e2e',
    'tools/security/dast-lite.mjs',
    'tools/security/check-headers.mjs',
    'tools/openapi/export.mjs --check',
    'tools/db/check-migration-safety.mjs',
    'gitleaks/gitleaks-action@v2',
    'anchore/sbom-action@v0',
  ]) {
    assert.ok(ci.includes(required), `ci.yml is missing required gate: ${required}`);
  }
});

test('nightly workflow schedules deep checks and exposes manual dispatch', () => {
  assert.match(nightly, /schedule:\s*\n\s*- cron:/);
  assert.match(nightly, /workflow_dispatch:/);
  for (const required of [
    'test:e2e',
    'build:ssg',
    'verify-ssr.mjs',
    'dast-lite.mjs',
    'check-headers.mjs',
    'tools/perf/k6/smoke.js',
    'summary-export artifacts/k6/summary.json',
    'test:cross-browser',
    'gitleaks/gitleaks-action@v2',
    'anchore/sbom-action@v0',
  ]) {
    assert.ok(nightly.includes(required), `nightly.yml is missing: ${required}`);
  }
});

test('deploy pipeline runs migration safety gate before deploy', () => {
  assert.ok(cd.includes('check-migration-safety.mjs'), 'cd.yml must run the migration safety gate');
  assert.ok(cd.includes('check-sql.mjs'), 'cd.yml must verify SQL artifacts');
});
