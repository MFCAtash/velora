#!/usr/bin/env node
// node --test tools/search-poc/lib/evaluate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, precisionAtK, recallAtK } from '../evaluate.mjs';

test('precision@k counts relevant hits in the top k', () => {
  assert.equal(precisionAtK(['a', 'b', 'x', 'y'], ['a', 'b'], 4), 0.5);
  assert.equal(precisionAtK([], ['a'], 10), 0);
});

test('recall@k counts covered expected ids', () => {
  assert.equal(recallAtK(['a', 'b', 'c'], ['a', 'b', 'd'], 20), 2 / 3);
  assert.equal(recallAtK([], [], 20), 1);
});

test('evaluate passes when means clear the thresholds and reports misses', () => {
  const rows = [
    { query: 'BMW M5', expected: ['bmw-m5'], returned: ['bmw-m5', 'bmw-m3'] },
    { query: 'BMW', expected: ['bmw-m3', 'bmw-m5'], returned: ['bmw-m3', 'bmw-m5'] },
  ];
  const { summary, perQuery } = evaluate(rows, { k: 2, recallK: 2, thresholds: { precision: 0.7, recall: 0.9 } });
  assert.equal(summary.queries, 2);
  assert.equal(summary['precision@2'], 0.75); // (1/2 + 2/2) / 2
  assert.equal(summary['recall@2'], 1);
  assert.equal(summary.pass, true);
  assert.deepEqual(perQuery[0].extra, ['bmw-m3']);
  assert.deepEqual(perQuery[0].missing, []);
});

test('evaluate fails the gate when a query misses expected ids', () => {
  const rows = [
    { query: 'Porsche', expected: ['p1', 'p2'], returned: ['p1'] },
    { query: 'BMW', expected: ['b1', 'b2'], returned: ['b1'] },
  ];
  const { summary } = evaluate(rows, { k: 10, recallK: 20 });
  assert.equal(summary['recall@20'], 0.5);
  assert.equal(summary.pass, false);
});
