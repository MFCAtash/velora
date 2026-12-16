#!/usr/bin/env node
/**
 * Precision@K / Recall@K for the Search PoC.
 *
 * Input rows: [{ "query": "BMW M5", "expected": ["id"], "returned": ["id", ...] }, ...]
 *
 * As a module: import { evaluate } from './evaluate.mjs';
 * As a CLI:    node evaluate.mjs --results docs/poc/results/search-quality-raw.json [--k 10] [--recall-k 20]
 */
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function precisionAtK(returned, expected, k) {
  const exp = new Set(expected);
  const top = returned.slice(0, k);
  if (top.length === 0) return 0;
  const hits = top.filter((id) => exp.has(id)).length;
  return hits / top.length;
}

export function recallAtK(returned, expected, k) {
  const exp = new Set(expected);
  if (exp.size === 0) return 1;
  const top = new Set(returned.slice(0, k));
  let hits = 0;
  for (const id of exp) if (top.has(id)) hits += 1;
  return hits / exp.size;
}

export function evaluate(rows, { k = 10, recallK = 20, thresholds = {} } = {}) {
  const perQuery = rows.map((row) => {
    const expected = (row.expected ?? []).map(String);
    const returned = (row.returned ?? []).map(String);
    const precision = round(precisionAtK(returned, expected, k));
    const recall = round(recallAtK(returned, expected, recallK));
    const missing = expected.filter((id) => !returned.slice(0, recallK).includes(id));
    return {
      query: row.query ?? row.id,
      [`precision@${k}`]: precision,
      [`recall@${recallK}`]: recall,
      missing,
      extra: returned.slice(0, k).filter((id) => !expected.includes(id)),
    };
  });

  const mean = (key) => (perQuery.length === 0 ? 0 : round(perQuery.reduce((sum, row) => sum + row[key], 0) / perQuery.length));
  const precisionMean = mean(`precision@${k}`);
  const recallMean = mean(`recall@${recallK}`);

  const summary = {
    queries: perQuery.length,
    k,
    recallK,
    [`precision@${k}`]: precisionMean,
    [`recall@${recallK}`]: recallMean,
    thresholds: { [`precision@${k}`]: thresholds.precision ?? 0.8, [`recall@${recallK}`]: thresholds.recall ?? 0.9 },
    pass: precisionMean >= (thresholds.precision ?? 0.8) && recallMean >= (thresholds.recall ?? 0.9),
  };

  return { summary, perQuery };
}

function round(value) {
  return Math.round(value * 10000) / 10000;
}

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

  console.log(JSON.stringify(evaluate(rows, { k, recallK }), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
