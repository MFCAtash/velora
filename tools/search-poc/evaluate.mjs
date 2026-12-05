#!/usr/bin/env node
/**
 * Compute Precision@K / Recall@K for the Search PoC from raw results.
 *
 * Input JSON shape (docs/poc/results/search-raw.json):
 *   [
 *     { "query": "BMW M5", "expected": ["1", "2", "3", "4"], "returned": ["1", "2", "5", ...] },
 *     ...
 *   ]
 *
 * Usage: node evaluate.mjs --results <file> [--k 10] [--recall-k 20]
 */
import { readFile } from 'node:fs/promises';

function parseArgs(argv) {
  const args = { k: 10, recallK: 20, results: null };
  for (let i = 2; i < argv.length; i += 1) {
    const value = argv[i + 1];
    switch (argv[i]) {
      case '--results': args.results = value; i += 1; break;
      case '--k': args.k = Number(value); i += 1; break;
      case '--recall-k': args.recallK = Number(value); i += 1; break;
      default: break;
    }
  }
  return args;
}

function precisionAtK(returned, expected, k) {
  const exp = new Set(expected);
  const top = returned.slice(0, k);
  if (top.length === 0) return 0;
  const hits = top.filter((id) => exp.has(id)).length;
  return hits / top.length;
}

function recallAtK(returned, expected, k) {
  const exp = new Set(expected);
  if (exp.size === 0) return 1;
  const top = new Set(returned.slice(0, k));
  let hits = 0;
  for (const id of exp) if (top.has(id)) hits += 1;
  return hits / exp.size;
}

async function main() {
  const { results, k, recallK } = parseArgs(process.argv);
  if (!results) {
    console.error('Usage: node evaluate.mjs --results <file.json> [--k 10] [--recall-k 20]');
    process.exitCode = 1;
    return;
  }

  const rows = JSON.parse(await readFile(results, 'utf8'));
  if (!Array.isArray(rows) || rows.length === 0) {
    console.error('No results to evaluate.');
    process.exitCode = 1;
    return;
  }

  const perQuery = rows.map((row) => {
    const expected = (row.expected ?? []).map(String);
    const returned = (row.returned ?? []).map(String);
    return {
      query: row.query,
      [`precision@${k}`]: round(precisionAtK(returned, expected, k)),
      [`recall@${recallK}`]: round(recallAtK(returned, expected, recallK))
    };
  });

  const mean = (key) => round(perQuery.reduce((sum, row) => sum + row[key], 0) / perQuery.length);

  const summary = {
    queries: perQuery.length,
    k,
    recallK,
    [`precision@${k}`]: mean(`precision@${k}`),
    [`recall@${recallK}`]: mean(`recall@${recallK}`),
    thresholds: { [`precision@${k}`]: 0.8, [`recall@${recallK}`]: 0.9 },
    pass:
      mean(`precision@${k}`) >= 0.8 && mean(`recall@${recallK}`) >= 0.9
  };

  console.log(JSON.stringify({ summary, perQuery }, null, 2));
}

function round(value) {
  return Math.round(value * 10000) / 10000;
}

await main();
