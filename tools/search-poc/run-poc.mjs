#!/usr/bin/env node
/**
 * VELORA search PoC runner (ADR-005).
 *
 * Measured:
 *   1. Quality  — Precision@10 / Recall@20 for the 30-query set on the *curated* read model.
 *   2. Latency  — p50/p95/p99 of the exact endpoint query pair (COUNT + page) on the synthetic
 *                 scale table, read from `EXPLAIN (ANALYZE) Execution Time`.
 *   3. Sync     — read-model upsert + immediate search visibility (the write path is synchronous,
 *                 so this is the worst-case event → visible latency).
 *
 * Usage:
 *   node tools/search-poc/run-poc.mjs [--scale 1000000] [--runs 10] [--sync-runs 10]
 *                                     [--take 24] [--only q01,q02] [--gate]
 *                                     [--skip-seed] [--require-published]
 *                                     [--candidate-cap 500|none] [--count-cap 1000|none]
 *
 * The candidate/count caps model the proposed production bounds (defaults 500 / 1000). Pass
 * `none` to measure the pre-cap unbounded form.
 *
 * Env: VELORA_POC_DB (libpq-style), VELORA_POC_PSQL (psql path).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { resolveConnection, runFile, runToFile, cleanup } from './lib/psql.mjs';
import { countSql, pageSql, qualitySql, explain, parseExplainTimes, DEFAULT_CANDIDATE_CAP, DEFAULT_COUNT_CAP } from './lib/sql.mjs';
import { summarize } from './lib/percentile.mjs';
import { evaluate } from './evaluate.mjs';
import { acceptance } from './lib/acceptance.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const sqlDir = join(here, 'sql');
const resultsDir = join(repoRoot, 'docs', 'poc', 'results');

function parseArgs(argv) {
  const args = {
    scale: 1_000_000,
    runs: 10,
    syncRuns: 10,
    take: 24,
    only: null,
    gate: false,
    skipSeed: false,
    requirePublished: false,
    candidateCap: undefined,
    countCap: undefined,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const raw = argv[i];
    const [flag, inline] = raw.includes('=') ? raw.split('=', 2) : [raw, undefined];
    const next = () => (inline !== undefined ? inline : argv[++i]);
    switch (flag) {
      case '--scale': args.scale = Number(next()); break;
      case '--runs': args.runs = Number(next()); break;
      case '--sync-runs': args.syncRuns = Number(next()); break;
      case '--take': args.take = Number(next()); break;
      case '--only': args.only = new Set(String(next()).split(',').map((id) => id.trim()).filter(Boolean)); break;
      case '--gate': args.gate = true; break;
      case '--skip-seed': args.skipSeed = true; break;
      case '--require-published': args.requirePublished = true; break;
      case '--candidate-cap': { const value = next(); args.candidateCap = value === 'none' ? null : Number(value); break; }
      case '--count-cap': { const value = next(); args.countCap = value === 'none' ? null : Number(value); break; }
      default: break;
    }
  }

  return args;
}

function countRows(connection, table) {
  const text = runToFile(connection, `SELECT count(*) FROM poc_search.${table}_documents;`).trim();
  return Number(text);
}

function assertTrigramWorks(connection) {
  const text = runToFile(
    connection,
    "SELECT json_build_object('same', similarity('بی ام و','بی ام و'), 'typo', similarity('بی ام و','بیع ام و'))::text;",
  ).trim();
  const values = JSON.parse(text);
  if (!(values.same > 0.99) || !(values.typo > 0.3)) {
    throw new Error(
      `pg_trgm cannot rank Persian text in this database (same=${values.same}, typo=${values.typo}). ` +
      'The database locale must be non-C (UTF-8 with a real LC_CTYPE); see docs/poc/search-poc.md.',
    );
  }
  return values;
}

function main() {
  const args = parseArgs(process.argv);
  const connection = resolveConnection();
  const querySet = JSON.parse(readFileSync(join(here, 'queries.json'), 'utf8'));
  const thresholds = {
    precision: querySet.thresholds['precision@10'] ?? 0.8,
    recall: querySet.thresholds['recall@20'] ?? 0.9,
    p95ms: querySet.thresholds.p95ms ?? 150,
    syncP95ms: querySet.thresholds.syncP95ms ?? 5000,
  };

  const entries = querySet.queries.filter((entry) => !args.only || args.only.has(entry.id));
  if (entries.length === 0) throw new Error('No queries selected.');

  const database = runToFile(
    connection,
    `SELECT json_build_object(
        'version', version(),
        'datname', current_database(),
        'datctype', (SELECT datctype FROM pg_database WHERE datname = current_database()),
        'encoding', (SELECT pg_encoding_to_char(encoding) FROM pg_database WHERE datname = current_database())
     )::text;`,
  ).trim();
  const server = JSON.parse(database);
  console.log(`search-poc: ${server.version.split(',')[0]} · db=${server.datname} · ctype=${server.datctype}`);
  if (/^(C|POSIX)$/i.test(server.datctype)) {
    throw new Error('LC_CTYPE=C breaks Persian pg_trgm. Use a UTF-8 database with a non-C LC_CTYPE.');
  }
  const trigram = assertTrigramWorks(connection);
  console.log(`search-poc: pg_trgm Persian check ok (same=${trigram.same}, typo=${trigram.typo})`);

  mkdirSync(resultsDir, { recursive: true });

  let bulkSeconds = 0;
  let curatedCount = 0;
  if (!args.skipSeed) {
    console.log('search-poc: creating schema…');
    runFile(connection, join(sqlDir, '00-schema.sql'));

    console.log('search-poc: copying curated read model from catalog…');
    runFile(connection, join(sqlDir, '10-curated.sql'));
    curatedCount = countRows(connection, 'curated');
    if (curatedCount === 0) {
      throw new Error('The curated set is empty: seed the catalog schema first (dotnet run / db:test-reset).');
    }

    console.log(`search-poc: generating ${args.scale.toLocaleString('en-US')} synthetic documents…`);
    const started = Date.now();
    runFile(connection, join(sqlDir, '20-scale.sql'), { scale: args.scale });
    bulkSeconds = Math.round((Date.now() - started) / 100) / 10;
    const scaleCount = countRows(connection, 'scale');
    if (scaleCount !== args.scale) {
      throw new Error(`Expected ${args.scale} scale documents, found ${scaleCount}.`);
    }
    console.log(`search-poc: scale ready (${scaleCount.toLocaleString('en-US')} docs, bulk build ${bulkSeconds}s).`);
  } else {
    curatedCount = countRows(connection, 'curated');
  }

  // ---------- 1. Quality on the curated set ----------
  console.log('search-poc: measuring quality (Precision@10 / Recall@20)…');
  const qualityRows = [];
  for (const entry of entries) {
    const sql = `SET pg_trgm.word_similarity_threshold = 0.42;\n${qualitySql(entry, { table: 'curated', requirePublished: args.requirePublished })};`;
    const raw = runToFile(connection, sql, `${entry.id}-quality.sql`);
    const returned = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    qualityRows.push({ id: entry.id, query: entry.raw, expected: entry.expected, returned });
  }
  const quality = evaluate(qualityRows, { k: 10, recallK: 20, thresholds });
  writeFileSync(join(resultsDir, 'search-quality-raw.json'), `${JSON.stringify(qualityRows, null, 2)}\n`, 'utf8');

  // ADR-005 explicit criteria that Precision/Recall alone do not capture.
  const criteria = acceptance(qualityRows);

  // ---------- 2. Latency on the scale set ----------
  console.log(`search-poc: benchmarking ${entries.length} queries × ${args.runs} runs…`);
  const latency = [];
  const allResponseSamples = [];
  for (const entry of entries) {
    const script = ['SET pg_trgm.word_similarity_threshold = 0.42;'];
    for (let run = 0; run < args.runs; run += 1) {
      script.push(explain(countSql(entry, { table: 'scale', requirePublished: args.requirePublished, countCap: args.countCap })));
      script.push(explain(pageSql(entry, { table: 'scale', requirePublished: args.requirePublished, take: args.take, candidateCap: args.candidateCap })));
    }
    const raw = runToFile(connection, script.join('\n'), `${entry.id}-bench.sql`);
    const times = parseExplainTimes(raw);
    if (times.length !== args.runs * 2) {
      throw new Error(`Could not parse ${entry.id}: expected ${args.runs * 2} EXPLAIN blocks, got ${times.length}.`);
    }

    const countTimes = [];
    const pageTimes = [];
    const responseTimes = [];
    for (let run = 0; run < args.runs; run += 1) {
      countTimes.push(times[run * 2]);
      pageTimes.push(times[run * 2 + 1]);
      const response = times[run * 2] + times[run * 2 + 1];
      responseTimes.push(response);
      allResponseSamples.push(response);
    }

    latency.push({
      id: entry.id,
      query: entry.raw,
      kind: entry.kind,
      countMs: summarize(countTimes),
      pageMs: summarize(pageTimes),
      responseMs: summarize(responseTimes),
    });
  }

  // Overall figures pool every count+page sample across queries and runs (not the per-query p95s).
  const overall = summarize(allResponseSamples);

  // ---------- 3. Sync latency ----------
  console.log(`search-poc: measuring read-model sync visibility × ${args.syncRuns}…`);
  runToFile(connection, "DELETE FROM poc_search.scale_vehicles WHERE vehicle_id LIKE 'syn-sync-%';");
  const syncSamples = [];
  for (let index = 1; index <= args.syncRuns; index += 1) {
    const vehicleId = `syn-sync-${index}`;
    const token = `zqsentinel${index}`;
    const insert = [
      explain(`INSERT INTO poc_search.scale_vehicles
               (vehicle_id, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
               VALUES ($vlr$${vehicleId}$vlr$, 'bmw', 'BMW', 'm5', 'M5', 'Sedan', 'Petrol', 2026, 717, 'Published')`),
      explain(`INSERT INTO poc_search.scale_documents
               (vehicle_id, search_text, updated_at, brand_slug, brand_name, model_slug, model_name, body_type, fuel_type, model_year, power_hp, publication_status)
               VALUES ($vlr$${vehicleId}$vlr$, $vlr$bmw m5 2026 ${token}$vlr$, now(), 'bmw', 'BMW', 'm5', 'M5', 'Sedan', 'Petrol', 2026, 717, 'Published')`),
    ].join('\n');
    const insertTimes = parseExplainTimes(runToFile(connection, insert, `${vehicleId}-insert.sql`));
    if (insertTimes.length !== 2) throw new Error(`Sync insert ${index}: expected 2 timings, got ${insertTimes.length}.`);

    const probe = {
      id: `sync-${index}`,
      raw: token,
      normalized: token,
      tsquery: `'${token}':*`,
    };
    const probeTimes = parseExplainTimes(runToFile(connection, explain(pageSql(probe, { table: 'scale', take: 1 })), `${vehicleId}-probe.sql`));
    const visible = runToFile(connection, `${pageSql(probe, { table: 'scale', take: 1 })};`, `${vehicleId}-visible.sql`).trim();
    if (visible !== vehicleId) throw new Error(`Sync visibility failed for ${vehicleId} (got "${visible}").`);

    syncSamples.push(insertTimes[0] + insertTimes[1] + (probeTimes[0] ?? 0));
  }
  const sync = summarize(syncSamples);

  // ---------- Summary ----------
  const gatePassed = quality.summary.pass
    && criteria.pass
    && overall.p95 <= thresholds.p95ms
    && sync.p95 <= thresholds.syncP95ms;

  const result = {
    generatedAt: new Date().toISOString(),
    server,
    scale: args.scale,
    curated: curatedCount,
    runs: args.runs,
    take: args.take,
    caps: {
      candidateCap: args.candidateCap === undefined ? DEFAULT_CANDIDATE_CAP : args.candidateCap,
      countCap: args.countCap === undefined ? DEFAULT_COUNT_CAP : args.countCap,
    },
    requirePublished: args.requirePublished,
    thresholds,
    quality: quality.summary,
    acceptance: criteria,
    qualityFailures: quality.perQuery.filter((row) => row['recall@20'] < 1 || row['precision@10'] < 1),
    latency: { overall, queries: latency },
    sync: { ...sync, samples: syncSamples },
    bulkSeconds,
    gatePassed,
  };
  writeFileSync(join(resultsDir, 'search-scale-raw.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8');

  console.log('');
  console.log(`quality     precision@10=${quality.summary['precision@10']} (≥${thresholds.precision}) · recall@20=${quality.summary['recall@20']} (≥${thresholds.recall})`);
  console.log(`aliases     «BMW»/«بی ام و»/«ب ام و» identical=${criteria.aliasIdentical.pass}`);
  console.log(`typo        recovery in top-5=${criteria.typoRecovery.pass}`);
  console.log(`latency     p50=${overall.p50}ms · p95=${overall.p95}ms · p99=${overall.p99}ms (p95 ≤ ${thresholds.p95ms}ms)`);
  console.log(`sync        p95=${sync.p95}ms (≤ ${thresholds.syncP95ms}ms) · samples=${sync.count}`);
  console.log(`bulk build  ${bulkSeconds}s for ${args.scale.toLocaleString('en-US')} docs`);
  console.log(`gate        ${gatePassed ? 'PASS' : 'FAIL'}`);

  const weak = quality.perQuery.filter((row) => row['recall@20'] < 1 || row['precision@10'] < 1);
  if (weak.length > 0) {
    console.log('');
    console.log('quality gaps:');
    for (const row of weak) {
      console.log(`  ${row.query}: precision@10=${row['precision@10']} recall@20=${row['recall@20']} missing=${row.missing.join(',') || '-'} extra=${row.extra.join(',') || '-'}`);
    }
  }

  if (args.gate && !gatePassed) {
    process.exitCode = 1;
    console.error('search-poc: gate failed.');
  }
}

try {
  main();
} finally {
  cleanup();
}