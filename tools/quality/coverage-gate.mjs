#!/usr/bin/env node
// Merges every Cobertura report under the given roots and enforces line/branch gates.
//
// Usage:
//   node tools/quality/coverage-gate.mjs [--root artifacts/coverage ...]
//        [--min-line 81] [--min-branch 62] [--json artifacts/coverage/summary.json]
//
// The gate is a ratchet: raise the thresholds when coverage improves, never lower them
// silently. Current baseline and rationale live in docs/security/quality-gates.md.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { evaluateGate, mergeCoverage, parseCobertura, summarize } from './lib/coverage.mjs';

function readArguments(argv) {
  const options = {
    roots: [],
    minLine: Number(process.env.COVERAGE_MIN_LINE ?? 81),
    minBranch: Number(process.env.COVERAGE_MIN_BRANCH ?? 62),
    json: null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--root') options.roots.push(argv[++index]);
    else if (argument === '--min-line') options.minLine = Number(argv[++index]);
    else if (argument === '--min-branch') options.minBranch = Number(argv[++index]);
    else if (argument === '--json') options.json = argv[++index];
    else throw new Error(`unknown argument: ${argument}`);
  }
  if (options.roots.length === 0) options.roots.push('artifacts/coverage');
  for (const value of [options.minLine, options.minBranch]) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new Error('--min-line/--min-branch must be numbers between 0 and 100');
    }
  }
  return options;
}

function findReports(root) {
  const reports = [];
  const walk = (directory) => {
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name === 'coverage.cobertura.xml') reports.push(path);
    }
  };
  const absolute = resolve(root);
  try {
    if (statSync(absolute).isFile()) return [absolute];
  } catch {
    return [];
  }
  walk(absolute);
  return reports;
}

function main() {
  const options = readArguments(process.argv.slice(2));
  const seen = new Set();
  const reports = [];
  for (const root of options.roots) {
    for (const report of findReports(root)) {
      const key = resolve(report);
      if (seen.has(key)) continue;
      seen.add(key);
      reports.push(key);
    }
  }

  if (reports.length === 0) {
    console.error(`coverage-gate: no coverage.cobertura.xml found under ${options.roots.join(', ')}`);
    console.error('coverage-gate: run the test suites with --collect:"XPlat Code Coverage" first');
    process.exit(1);
  }

  const records = reports.flatMap((report) => parseCobertura(readFileSync(report, 'utf8')));
  const merged = mergeCoverage(records);
  const summary = summarize(merged);
  summary.reports = reports.map((report) => report.replace(/\\/g, '/'));
  summary.thresholds = { minLine: options.minLine, minBranch: options.minBranch };

  console.log(`coverage-gate: merged ${reports.length} Cobertura report(s), ${merged.length} executable lines`);
  console.log(`coverage-gate: line ${summary.lines.covered}/${summary.lines.total} = ${summary.lines.percent.toFixed(2)}% (gate ${options.minLine}%)`);
  console.log(`coverage-gate: branch ${summary.branches.covered}/${summary.branches.total} = ${summary.branches.percent.toFixed(2)}% (gate ${options.minBranch}%)`);

  const topAreas = summary.areas.filter((area) => area.lines.total >= 100).slice(0, 12);
  if (topAreas.length > 0) {
    console.log('coverage-gate: largest areas');
    for (const area of topAreas) {
      console.log(
        `  ${area.area.padEnd(34)} line ${area.lines.percent.toFixed(1).padStart(5)}%  branch ${area.branches.percent.toFixed(1).padStart(5)}%  (${area.lines.total} lines)`,
      );
    }
  }

  if (options.json) {
    mkdirSync(dirname(resolve(options.json)), { recursive: true });
    writeFileSync(resolve(options.json), `${JSON.stringify(summary, null, 2)}\n`);
  }

  const failures = evaluateGate(summary, options);
  if (failures.length > 0) {
    for (const failure of failures) console.error(`coverage-gate: FAIL — ${failure}`);
    process.exit(1);
  }
  console.log('coverage-gate: OK');
}

main();