#!/usr/bin/env node
// node --test tools/search-poc/lib/percentile.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentile, summarize } from './percentile.mjs';

test('percentile uses nearest-rank on the sorted sample', () => {
  const sample = Array.from({ length: 100 }, (_, index) => index + 1);
  assert.equal(percentile(sample, 50), 50);
  assert.equal(percentile(sample, 95), 95);
  assert.equal(percentile(sample, 99), 99);
  assert.equal(percentile(sample, 100), 100);
});

test('percentile tolerates small samples and edge values', () => {
  assert.equal(percentile([], 95), 0);
  assert.equal(percentile([7], 95), 7);
  assert.equal(percentile([5, 1, 3], 50), 3);
});

test('summarize ignores non-finite values and rounds to milliseconds', () => {
  const summary = summarize([10, 20, 30, Number.NaN, Number.POSITIVE_INFINITY]);
  assert.equal(summary.count, 3);
  assert.equal(summary.min, 10);
  assert.equal(summary.max, 30);
  assert.equal(summary.p95, 30);
  assert.equal(summary.mean, 20);
});

test('summarize on empty input is all zeros (no NaN)', () => {
  assert.deepEqual(summarize([]), { count: 0, min: 0, p50: 0, p95: 0, p99: 0, max: 0, mean: 0 });
});
