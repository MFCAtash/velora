#!/usr/bin/env node
// Local/deployable read-load probe (no k6 binary or extra dependency required).
// It walks the same public read mix as tools/perf/k6/load.js, records p50/p75/p95/p99,
// error rate and RPS, evaluates the same conservative thresholds, and can write a JSON
// artifact for the baseline table in docs/operations/load-testing.md.
//
//   node tools/perf/load-probe.mjs --base http://127.0.0.1:5080 --duration 15 --concurrency 8
//   node tools/perf/load-probe.mjs --base https://staging.example --rps-threshold 50 --out artifacts/perf/staging.json
// Exit codes: 0 thresholds pass, 1 thresholds fail, 2 configuration/connection error.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  defaultThresholds,
  evaluateThresholds,
  summarizeLatencies
} from './lib/load-metrics.mjs';

function parseArgs(argv) {
  const options = {
    base: process.env.VELORA_BASE_URL || 'http://127.0.0.1:5080',
    duration: Number(process.env.VELORA_PROBE_DURATION || 10),
    concurrency: Number(process.env.VELORA_PROBE_CONCURRENCY || 8),
    p95: defaultThresholds.p95,
    p99: defaultThresholds.p99,
    errorRate: defaultThresholds.errorRate,
    out: null
  };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (key === '--base') options.base = value;
    else if (key === '--duration') options.duration = Number(value);
    else if (key === '--concurrency') options.concurrency = Number(value);
    else if (key === '--p95') options.p95 = Number(value);
    else if (key === '--p99') options.p99 = Number(value);
    else if (key === '--error-rate') options.errorRate = Number(value);
    else if (key === '--out') options.out = value;
    if (value !== undefined) index += 1;
  }
  options.base = options.base.replace(/\/$/, '');
  return options;
}

const options = parseArgs(process.argv.slice(2));
if (!Number.isFinite(options.duration) || options.duration <= 0) {
  console.error('load-probe: --duration must be a positive number of seconds.');
  process.exit(2);
}
if (!Number.isInteger(options.concurrency) || options.concurrency < 1 || options.concurrency > 200) {
  console.error('load-probe: --concurrency must be an integer between 1 and 200.');
  process.exit(2);
}

const endpoints = {
  health: `${options.base}/health/live`,
  brands: `${options.base}/api/v1/catalog/brands?page=1&pageSize=20`,
  list: `${options.base}/api/v1/catalog/vehicles?page=1&pageSize=12`,
  search: `${options.base}/api/v1/catalog/vehicles?page=1&pageSize=12&search=bmw`,
  suggest: `${options.base}/api/v1/catalog/vehicles/search/suggestions?q=bmw&limit=8`
};

let detailUrl = null;

async function timedFetch(url, method = 'GET') {
  const started = performance.now();
  try {
    const response = await fetch(url, { method, signal: AbortSignal.timeout(10_000) });
    const elapsed = performance.now() - started;
    // Drain the body so the connection can be reused and JSON/headers are materialised.
    await response.arrayBuffer();
    return { ok: response.ok, status: response.status, duration: elapsed };
  } catch {
    return { ok: false, status: 0, duration: performance.now() - started };
  }
}

async function warmUp() {
  const probe = await timedFetch(endpoints.list);
  if (!probe.ok) {
    console.error(`load-probe: could not reach ${endpoints.list} (status ${probe.status}).`);
    process.exit(2);
  }
  try {
    const response = await fetch(endpoints.list);
    const body = await response.json();
    const first = body && Array.isArray(body.items) ? body.items[0] : null;
    if (first && typeof first.id === 'string') {
      detailUrl = `${options.base}/api/v1/catalog/vehicles/${first.id}`;
    }
  } catch {
    detailUrl = null;
  }
  await timedFetch(endpoints.health);
  await timedFetch(endpoints.brands);
  await timedFetch(endpoints.suggest);
  if (detailUrl) await timedFetch(detailUrl);
}

await warmUp();

const samples = { health: [], brands: [], list: [], search: [], suggest: [], detail: [] };
const counters = { total: 0, errors: 0 };
const deadline = performance.now() + options.duration * 1000;
const startedAt = performance.now();

async function worker() {
  while (performance.now() < deadline) {
    const roll = Math.random();
    let endpoint;
    if (roll < 0.3) endpoint = 'list';
    else if (roll < 0.6) endpoint = 'search';
    else if (roll < 0.8) endpoint = 'suggest';
    else if (roll < 0.9) endpoint = 'brands';
    else endpoint = 'health';

    const url = endpoint === 'list' && detailUrl && Math.random() < 0.35 ? detailUrl : endpoints[endpoint];
    const measuredEndpoint = url === detailUrl ? 'detail' : endpoint;
    const result = await timedFetch(url);
    counters.total += 1;
    if (!result.ok) counters.errors += 1;
    samples[measuredEndpoint].push(result.duration);
  }
}

await Promise.all(Array.from({ length: options.concurrency }, () => worker()));

const elapsedSeconds = Math.max(0.001, (performance.now() - startedAt) / 1000);
const all = Object.values(samples).flat();
const overall = summarizeLatencies(all);
const errorRate = counters.total === 0 ? 1 : counters.errors / counters.total;
const thresholds = evaluateThresholds(overall, errorRate, {
  p95: options.p95,
  p99: options.p99,
  errorRate: options.errorRate
});
const endpointsReport = Object.fromEntries(
  Object.entries(samples)
    .filter(([, values]) => values.length > 0)
    .map(([name, values]) => [name, summarizeLatencies(values)])
);

const report = {
  generatedAt: new Date().toISOString(),
  base: options.base,
  durationSeconds: options.duration,
  concurrency: options.concurrency,
  requests: counters.total,
  errors: counters.errors,
  rps: Math.round((counters.total / elapsedSeconds) * 100) / 100,
  errorRate: Math.round(errorRate * 10_000) / 10_000,
  overall,
  endpoints: endpointsReport,
  thresholds,
  ok: thresholds.every((rule) => rule.ok)
};

console.log(`load-probe: ${report.requests} requests in ${options.duration}s, ${report.rps} req/s, errorRate=${report.errorRate}`);
console.log(
  `load-probe: latency ms p50=${overall.p50} p75=${overall.p75} p95=${overall.p95} p99=${overall.p99} max=${overall.max}`
);
for (const [name, summary] of Object.entries(endpointsReport)) {
  console.log(`  ${name.padEnd(8)} n=${summary.count} p95=${summary.p95} p99=${summary.p99}`);
}
for (const rule of thresholds) {
  console.log(`  ${rule.ok ? 'PASS' : 'FAIL'} ${rule.metric}: ${rule.actual} (limit ${rule.limit})`);
}

if (options.out) {
  const outputPath = resolve(options.out);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`load-probe: wrote ${outputPath}`);
}

process.exit(report.ok ? 0 : 1);
