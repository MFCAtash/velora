#!/usr/bin/env node
/**
 * Runs the focused Lighthouse phase: 7 public routes x 2 languages (fa/en) x 2 devices
 * (mobile/desktop) = 28 runs against the SSG preview server at http://127.0.0.1:4173.
 *
 * Prerequisites:
 *   - API reachable at http://127.0.0.1:5080 (real PostgreSQL/migrated+seeded data)
 *   - `pnpm --dir src/Clients/web run build:ssg` with SITE_ORIGIN and Seo__BaseUrl matching
 *   - `pnpm --dir src/Clients/web run preview:ssg`
 *
 * Each device config enforces the same non-negotiable thresholds:
 *   Performance >= 0.90, Accessibility >= 0.95, Best Practices >= 0.95, SEO >= 0.95
 *   LCP <= 2500 ms, CLS <= 0.10, TBT <= 200 ms
 *
 * Raw JSON/HTML reports are written to `.lighthouseci/reports/<device>/` and a compact
 * consolidated summary to `.lighthouseci/reports/summary.json`. Both directories are ignored
 * by git (raw artifacts stay local; the report records the measured table).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..', '..');
const lhciCli = resolve(repoRoot, 'node_modules', '@lhci', 'cli', 'src', 'cli.js');
const reportsRoot = resolve(repoRoot, '.lighthouseci', 'reports');
const baseUrl = 'http://127.0.0.1:4173';

export const THRESHOLDS = {
  performance: 0.9,
  accessibility: 0.95,
  'best-practices': 0.95,
  seo: 0.95,
  lcpMs: 2500,
  cls: 0.1,
  tbtMs: 200
};

const devices = [
  { id: 'mobile', config: resolve(here, 'lighthouserc.mobile.json') },
  { id: 'desktop', config: resolve(here, 'lighthouserc.desktop.json') }
];

function logicalRoute(pathname) {
  if (pathname === '/en') return '/';
  return pathname.startsWith('/en/') ? pathname.slice(3) : pathname;
}

function localeOf(url) {
  const { pathname } = new URL(url);
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'fa';
}

function readDeviceReports(deviceId) {
  const manifestPath = resolve(reportsRoot, deviceId, 'manifest.json');
  if (!existsSync(manifestPath)) return [];
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  return manifest.map((entry) => {
    const lhr = JSON.parse(readFileSync(entry.jsonPath, 'utf8'));
    const score = (category) => lhr.categories[category]?.score ?? null;
    const metric = (audit) => lhr.audits[audit]?.numericValue ?? null;
    const scores = {
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      seo: score('seo')
    };
    const metrics = {
      lcpMs: metric('largest-contentful-paint'),
      cls: metric('cumulative-layout-shift'),
      tbtMs: metric('total-blocking-time'),
      fcpMs: metric('first-contentful-paint'),
      speedIndexMs: metric('speed-index')
    };
    const failures = [];
    if (scores.performance === null || scores.performance < THRESHOLDS.performance) failures.push(`performance<${THRESHOLDS.performance}`);
    if (scores.accessibility === null || scores.accessibility < THRESHOLDS.accessibility) failures.push(`accessibility<${THRESHOLDS.accessibility}`);
    if (scores.bestPractices === null || scores.bestPractices < THRESHOLDS['best-practices']) failures.push(`best-practices<${THRESHOLDS['best-practices']}`);
    if (scores.seo === null || scores.seo < THRESHOLDS.seo) failures.push(`seo<${THRESHOLDS.seo}`);
    if (metrics.lcpMs === null || metrics.lcpMs > THRESHOLDS.lcpMs) failures.push(`lcp>${THRESHOLDS.lcpMs}`);
    if (metrics.cls === null || metrics.cls > THRESHOLDS.cls) failures.push(`cls>${THRESHOLDS.cls}`);
    if (metrics.tbtMs === null || metrics.tbtMs > THRESHOLDS.tbtMs) failures.push(`tbt>${THRESHOLDS.tbtMs}`);
    const url = new URL(entry.url);
    return {
      device: deviceId,
      locale: localeOf(entry.url),
      route: logicalRoute(url.pathname),
      url: entry.url,
      fetchTime: lhr.fetchTime,
      lighthouseVersion: lhr.lighthouseVersion,
      formFactor: lhr.configSettings.formFactor,
      scores,
      metrics,
      passed: failures.length === 0,
      failures,
      jsonPath: entry.jsonPath,
      htmlPath: entry.htmlPath
    };
  });
}

function summarize() {
  const runs = devices.flatMap((device) => readDeviceReports(device.id));
  runs.sort((a, b) => a.device.localeCompare(b.device) || a.route.localeCompare(b.route) || a.locale.localeCompare(b.locale));
  const summary = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    expectedRuns: 28,
    actualRuns: runs.length,
    thresholds: THRESHOLDS,
    passed: runs.length === 28 && runs.every((run) => run.passed),
    failures: runs.filter((run) => !run.passed).map((run) => ({ device: run.device, locale: run.locale, route: run.route, failures: run.failures })),
    runs
  };
  const summaryPath = resolve(reportsRoot, 'summary.json');
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
  return { summary, summaryPath };
}

export function formatSummary(summary) {
  const lines = [];
  lines.push('device  locale  route                               perf  a11y  bp    seo   LCP(ms)  CLS    TBT(ms)  result');
  for (const run of summary.runs) {
    const pct = (value) => (value === null ? ' n/a ' : `${Math.round(value * 100)}`.padStart(4));
    const ms = (value) => (value === null ? '  n/a ' : `${Math.round(value)}`.padStart(6));
    const cls = (value) => (value === null ? ' n/a ' : value.toFixed(3).padStart(6));
    lines.push(
      `${run.device.padEnd(7)} ${run.locale.padEnd(6)}  ${run.route.padEnd(35)} ${pct(run.scores.performance)}  ${pct(run.scores.accessibility)}  ${pct(run.scores.bestPractices)}  ${pct(run.scores.seo)}  ${ms(run.metrics.lcpMs)}   ${cls(run.metrics.cls)}  ${ms(run.metrics.tbtMs)}  ${run.passed ? 'PASS' : `FAIL(${run.failures.join(',')})`}`
    );
  }
  lines.push(`total runs: ${summary.actualRuns}/${summary.expectedRuns} — ${summary.passed ? 'ALL PASS' : 'FAILURES PRESENT'}`);
  return lines.join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (!existsSync(lhciCli)) {
    console.error(`lhci CLI was not found at ${lhciCli}. Run pnpm install first.`);
    process.exit(2);
  }

  // Fail fast with a clear message if the preview server is not already running.
  try {
    const response = await fetch(`${baseUrl}/`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (cause) {
    console.error(`Lighthouse preview server is not reachable at ${baseUrl}. Start the API and preview:ssg first. (${cause instanceof Error ? cause.message : cause})`);
    process.exit(2);
  }

  console.log('Lighthouse scope: 7 routes x fa/en x mobile/desktop = 28 runs');
  const statuses = [];
  for (const device of devices) {
    console.log(`\n=== ${device.id} ===`);
    const result = spawnSync(process.execPath, [lhciCli, 'autorun', '--config', device.config], {
      cwd: repoRoot,
      stdio: 'inherit',
      env: process.env
    });
    statuses.push({ device: device.id, status: result.status ?? 1 });
  }

  const { summary, summaryPath } = summarize();
  console.log(`\n${formatSummary(summary)}`);
  console.log(`summary: ${summaryPath}`);
  console.log(`raw HTML/JSON reports: ${resolve(reportsRoot, 'mobile')} and ${resolve(reportsRoot, 'desktop')}`);

  const failedDevices = statuses.filter((entry) => entry.status !== 0).map((entry) => entry.device);
  if (failedDevices.length > 0 || !summary.passed) {
    console.error(`Lighthouse phase failed: device failures=[${failedDevices.join(', ')}], summary passed=${summary.passed}`);
    process.exit(1);
  }
}
