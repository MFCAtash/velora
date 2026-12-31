#!/usr/bin/env node
// Zero-Downtime migration safety gate (G1). Offline: no database required.
//   node tools/db/check-migration-safety.mjs
//   node tools/db/check-migration-safety.mjs --json
// Exit codes: 0 safe, 1 violations found, 2 configuration error.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanMigrationDirectories } from './lib/migration-safety.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
// Resolve everything relative to the repository root, not the process cwd, so the gate behaves
// identically from subdirectories and CI.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const baselinePath = join(repoRoot, 'tools', 'db', 'migration-safety-baseline.json');

const modulesRoot = join(repoRoot, 'src', 'Modules');
if (!existsSync(modulesRoot)) {
  console.error('check-migration-safety: run from the repository root (src/Modules not found).');
  process.exit(2);
}

const directories = [];
for (const moduleName of readdirSync(modulesRoot).sort()) {
  const infrastructure = join(modulesRoot, moduleName, `Velora.${moduleName}.Infrastructure`, 'Migrations');
  if (existsSync(infrastructure)) directories.push(infrastructure);
}

let baseline = [];
if (existsSync(baselinePath)) {
  const parsed = JSON.parse(readFileSync(baselinePath, 'utf8'));
  baseline = Array.isArray(parsed.legacyMigrations) ? parsed.legacyMigrations : [];
}

const result = scanMigrationDirectories(directories, baseline);
const report = {
  ok: result.violations.length === 0,
  scanned: result.scanned.length,
  baselined: baseline.filter((name) => result.scanned.includes(name)).length,
  violations: result.violations,
  warnings: result.warnings,
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`check-migration-safety: scanned ${report.scanned} migrations (${report.baselined} grandfathered).`);
  for (const warning of result.warnings) {
    console.log(`  warn ${warning.file}: ${warning.message}`);
  }
  for (const violation of result.violations) {
    console.log(`  FAIL ${violation.file}: ${violation.message}`);
  }
}

if (!report.ok) {
  console.error(`check-migration-safety: ${result.violations.length} violation(s).`);
  process.exit(1);
}

console.log('check-migration-safety: OK');
