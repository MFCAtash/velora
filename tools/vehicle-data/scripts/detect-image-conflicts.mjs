#!/usr/bin/env node
/**
 * Detects ambiguous image assignments and writes a human review report.
 * Exits non-zero with --strict while any conflict is unresolved (CI gate).
 */
import { detectConflicts } from './lib/media.mjs';

const result = await detectConflicts();
console.log(
  `image-conflicts: ${result.conflicts.length} tracked, ${result.unresolvedCount} unresolved, ${result.duplicateMappings.length} duplicate mapping(s)`
);

if (process.argv.includes('--strict') && (result.unresolvedCount > 0 || result.duplicateMappings.length > 0)) {
  console.error('image-conflicts: unresolved conflicts block readiness (see docs/data/image-conflicts.md).');
  process.exitCode = 1;
}
