import test from 'node:test';
import assert from 'node:assert/strict';
import { markerProblems, buildMarker, MarkerRefusedError, APPLY_ORDER } from './marker.mjs';

function moduleEntry(schema, overrides = {}) {
  return {
    module: schema[0].toUpperCase() + schema.slice(1),
    schema,
    schemaExists: true,
    tables: { [`${schema}.table`]: 1 },
    migrations: ['20260101000000_Initial'],
    ok: true,
    ...overrides,
  };
}

function completeReport() {
  return {
    ok: true,
    database: 'velora',
    modules: APPLY_ORDER.map((schema) => moduleEntry(schema)),
    counts: { 'catalog.vehicles': 30 },
  };
}

test('a fully verified report has no problems', () => {
  assert.deepEqual(markerProblems(completeReport()), []);
});

test('refuses when a module is missing', () => {
  const report = completeReport();
  report.modules = report.modules.filter((entry) => entry.schema !== 'inventory');
  const problems = markerProblems(report);
  assert.ok(problems.some((p) => p.startsWith('inventory:')), problems.join('; '));
});

test('refuses when a table is missing', () => {
  const report = completeReport();
  report.modules[1].tables['commerce.listings'] = null;
  const problems = markerProblems(report);
  assert.ok(problems.some((p) => p.includes('commerce.listings')), problems.join('; '));
});

test('refuses when a schema has no applied migrations', () => {
  const report = completeReport();
  report.modules[3].migrations = [];
  const problems = markerProblems(report);
  assert.ok(problems.some((p) => p.includes('identity: no applied migrations')), problems.join('; '));
});

test('refuses when Platform or Content verification failed', () => {
  const report = completeReport();
  report.modules.find((entry) => entry.schema === 'platform').ok = false;
  report.modules.find((entry) => entry.schema === 'content').tables['content.articles'] = null;
  const problems = markerProblems(report);
  assert.ok(problems.some((p) => p.includes('platform: verification failed')), problems.join('; '));
  assert.ok(problems.some((p) => p.includes('content.articles')), problems.join('; '));
});

test('refuses an overall failed verification report', () => {
  const report = completeReport();
  report.ok = false;
  report.errors = ['catalog: broken'];
  assert.deepEqual(markerProblems(report), ['catalog: broken']);
});

test('refuses when the database was unavailable', () => {
  const problems = markerProblems({ unavailable: true, error: 'connect ECONNREFUSED' });
  assert.deepEqual(problems, ['connect ECONNREFUSED']);
});

test('buildMarker throws instead of writing a false positive', () => {
  const report = completeReport();
  report.modules = [];
  assert.throws(() => buildMarker({ report }), MarkerRefusedError);
});

test('buildMarker records the verified facts', () => {
  const marker = buildMarker({ report: completeReport(), gitSha: 'abc123', seed: true });
  assert.equal(marker.applied, true);
  assert.equal(marker.gitSha, 'abc123');
  assert.equal(marker.seed, true);
  assert.deepEqual(marker.order, APPLY_ORDER);
  assert.equal(marker.modules.catalog.migrations, 1);
  assert.equal(marker.counts['catalog.vehicles'], 30);
});
