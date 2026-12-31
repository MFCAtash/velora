import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  evaluateThresholds,
  percentile,
  summarizeLatencies
} from '../../perf/lib/load-metrics.mjs';

test('percentiles use nearest rank and summary reports p50/p75/p95/p99', () => {
  const values = Array.from({ length: 100 }, (_, index) => index + 1);
  assert.equal(percentile(values, 50), 50);
  assert.equal(percentile(values, 95), 95);
  assert.equal(percentile(values, 99), 99);
  const summary = summarizeLatencies(values);
  assert.equal(summary.count, 100);
  assert.equal(summary.p50, 50);
  assert.equal(summary.p75, 75);
  assert.equal(summary.p95, 95);
  assert.equal(summary.p99, 99);
  assert.deepEqual(summarizeLatencies([]), {
    count: 0,
    min: 0,
    p50: 0,
    p75: 0,
    p95: 0,
    p99: 0,
    max: 0,
    mean: 0
  });
});

test('threshold evaluation reports each rule with actual and limit', () => {
  const passing = evaluateThresholds({ p95: 400, p99: 900 }, 0.004, {
    p95: 800,
    p99: 1500,
    errorRate: 0.01
  });
  assert.ok(passing.every((rule) => rule.ok));

  const failing = evaluateThresholds({ p95: 1200, p99: 900 }, 0.02, {
    p95: 800,
    p99: 1500,
    errorRate: 0.01
  });
  assert.deepEqual(
    failing.filter((rule) => !rule.ok).map((rule) => rule.metric),
    ['p95', 'errorRate']
  );
});

test('k6 load profile is arrival-rate calibrated with explicit latency/error thresholds', () => {
  const source = readFileSync('tools/perf/k6/load.js', 'utf8');
  for (const marker of [
    'ramping-arrival-rate',
    'VELORA_LOAD_RPS',
    'http_req_failed',
    'p(95)<800',
    'p(99)<1500',
    'catalog_search_duration',
    'catalog_detail_duration',
    'catalog_suggest_duration'
  ]) {
    assert.ok(source.includes(marker), `k6 load profile is missing ${marker}`);
  }
});

test('local load probe mirrors the read mix and can write a JSON artifact', () => {
  const source = readFileSync('tools/perf/load-probe.mjs', 'utf8');
  for (const marker of [
    '/api/v1/catalog/vehicles?page=1&pageSize=12',
    'search=bmw',
    'search/suggestions',
    '--out',
    'evaluateThresholds',
    'rps'
  ]) {
    assert.ok(source.includes(marker), `load probe is missing ${marker}`);
  }
});
