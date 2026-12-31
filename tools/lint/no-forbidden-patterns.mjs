#!/usr/bin/env node
// Guards against forbidden client-side practices (G1 / §6.2.6, security baseline):
// no web-storage access, no script evaluation, no raw HTML injection.
// Scans src for TS/TSX sources.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join('src', 'Clients', 'web', 'src');
const excludedSegments = new Set(['i18n', 'mocks', 'node_modules', 'dist', 'bin', 'obj']);
const skipDirectories = new Set(['node_modules', 'dist', 'bin', 'obj', '.git']);
const patterns = [
  { regex: /localStorage|sessionStorage|indexedDB/, label: 'web-storage access (use memory/in-memory state or cookies)' },
  { regex: /\beval\s*\(/, label: "eval() usage" },
  { regex: /new\s+Function\s*\(/, label: 'new Function() usage (dynamic script evaluation)' },
  { regex: /dangerouslySetInnerHTML|innerHTML\s*=/, label: 'raw HTML injection' }
];

const violations = [];

function walk(directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory)) {
    if (skipDirectories.has(entry)) continue;
    const full = join(directory, entry);
    let stats;
    try {
      stats = statSync(full);
    } catch {
      continue;
    }
    if (stats.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry)) continue;
    const segments = relative(process.cwd(), full).split(/[\\/]/);
    if (segments.some((segment) => excludedSegments.has(segment))) continue;

    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, index) => {
      for (const pattern of patterns) {
        if (pattern.regex.test(line)) {
          violations.push(`${relative(process.cwd(), full)}:${index + 1}: ${line.trim()}`);
        }
      }
    });
  }
}

walk(root);

if (violations.length > 0) {
  console.error('lint:forbidden — forbidden pattern detected (see docs/security):');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('lint:forbidden — OK (no web-storage / eval / innerHTML usage outside fixtures).');
