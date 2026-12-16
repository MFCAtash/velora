#!/usr/bin/env node
// node --test tools/search-poc/lib/acceptance.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceptance, aliasIdentical, typoRecovery } from './acceptance.mjs';

const bmw = ['bmw-m3', 'bmw-m4', 'bmw-m5', 'bmw-x5-m', 'bmw-x7', 'bmw-xm'];

const rows = [
  { id: 'q02', query: 'BMW', expected: bmw, returned: bmw },
  { id: 'q03', query: 'بی ام و', expected: bmw, returned: bmw },
  { id: 'q04', query: 'ب ام و', expected: bmw, returned: bmw },
  { id: 'q07', query: 'بیع ام و', expected: bmw, returned: bmw },
  { id: 'q08', query: 'BNW M5', expected: ['bmw-m5'], returned: ['bmw-m5'] },
];

test('alias group passes when the three spellings return the same set', () => {
  assert.equal(aliasIdentical(rows).pass, true);
});

test('alias group fails when one spelling drifts', () => {
  const drifted = rows.map((row) => (row.id === 'q04' ? { ...row, returned: ['bmw-m5'] } : row));
  assert.equal(aliasIdentical(drifted).pass, false);
});

test('typo recovery tolerates a broad brand typo but requires a clean top-5', () => {
  const result = typoRecovery(rows);
  assert.equal(result.pass, true);
  assert.equal(result.queries.find((row) => row.id === 'q07').allExpectedInTop5, false); // 6 expected > 5 slots
  assert.equal(result.queries.find((row) => row.id === 'q07').precision5, 1);
});

test('typo recovery fails when an irrelevant document enters the top-5', () => {
  const dirty = rows.map((row) => (row.id === 'q08' ? { ...row, returned: ['tesla-model-3', 'bmw-m5'] } : row));
  assert.equal(typoRecovery(dirty).pass, false);
});

test('overall acceptance is the conjunction of both criteria', () => {
  assert.equal(acceptance(rows).pass, true);
});
