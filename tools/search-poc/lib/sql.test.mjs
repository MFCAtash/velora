#!/usr/bin/env node
// node --test tools/search-poc/lib/sql.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSql, pageSql, qualitySql, extractJsonBlocks, parseExplainTimes } from './sql.mjs';

const bmwM5 = {
  id: 'q01',
  raw: 'BMW M5',
  normalized: 'bmw m5',
  tsquery: "'bmw':* & 'm5':*",
};

test('predicate mirrors production: FTS OR LIKE, trigram only for single tokens', () => {
  const multi = pageSql(bmwM5, { table: 'scale', take: 24 });
  assert.ok(multi.includes("$vlr$'bmw':* & 'm5':*$vlr$"), 'tsquery is embedded as a dollar-quoted literal');
  assert.ok(multi.includes("to_tsvector('simple', d.search_text) @@ to_tsquery('simple'"));
  assert.ok(multi.includes("d.search_text LIKE $vlr$%bmw m5%$vlr$ ESCAPE '\\'"));
  assert.doesNotMatch(multi, /<% d\.search_text/, 'multi-token queries must not use word_similarity');

  const single = qualitySql({ ...bmwM5, normalized: 'porsche', tsquery: "'porsche':*" }, { table: 'curated' });
  assert.ok(single.includes("$vlr$porsche$vlr$ <% d.search_text"));
  assert.ok(single.includes('FROM poc_search.curated_documents'));
});

test('visibility clause switches on requirePublished', () => {
  assert.match(countSql(bmwM5, { table: 'scale' }), /AND d\.publication_status <> 'Archived'/);
  assert.match(countSql(bmwM5, { table: 'scale', requirePublished: true }), /AND d\.publication_status = 'Published'/);
});

test('facet filters are appended (bodyType)', () => {
  const sql = pageSql({ ...bmwM5, filters: { bodyType: 'SUV' } }, { table: 'scale' });
  assert.match(sql, /AND d\.body_type = \$vlr\$SUV\$vlr\$/);
});

test('extractJsonBlocks handles nested arrays and brackets inside strings', () => {
  const text = [
    'SET',
    '[',
    '  {',
    '    "Plan": { "Node Type": "Aggregate", "Filter": "x IN [a,b]", "Plans": [] }',
    '  }',
    ']',
    '[',
    '  { "Plan": { "Node Type": "Seq Scan" }, "Execution Time": 2.5 }',
    ']',
  ].join('\n');

  const blocks = extractJsonBlocks(text);
  assert.equal(blocks.length, 2);
  assert.equal(JSON.parse(blocks[1])[0]['Execution Time'], 2.5);
});

test('parseExplainTimes reads Execution Time from each block, in order', () => {
  const text = [
    '[',
    '  { "Plan": {}, "Planning Time": 0.1, "Execution Time": 3.2 }',
    ']',
    '[',
    '  { "Plan": {}, "Execution Time": 9.9 }',
    ']',
  ].join('\n');

  assert.deepEqual(parseExplainTimes(text), [3.2, 9.9]);
});

test('parseExplainTimes ignores non-JSON noise', () => {
  assert.deepEqual(parseExplainTimes('SET\nnot json at all'), []);
});
