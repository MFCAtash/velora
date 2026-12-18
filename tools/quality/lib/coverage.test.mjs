import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateGate, isGenerated, mergeCoverage, normalizePath, parseCobertura, summarize } from './coverage.mjs';

const report = (classes) => `<?xml version="1.0" encoding="utf-8"?>
<coverage line-rate="0" branch-rate="0">
  <packages>
    <package name="Demo">
      <classes>
        ${classes}
      </classes>
    </package>
  </packages>
</coverage>`;

test('normalizes Windows paths and keeps the path below src/', () => {
  assert.equal(normalizePath('F:\\repo\\src\\Modules\\Catalog\\Car.cs'), 'Modules/Catalog/Car.cs');
  assert.equal(normalizePath('./src/BuildingBlocks/Api/X.cs'), 'BuildingBlocks/Api/X.cs');
  assert.equal(normalizePath('Modules/Catalog/Car.cs'), 'Modules/Catalog/Car.cs');
});

test('generated code is excluded from the gate', () => {
  assert.equal(isGenerated('Modules/Catalog/obj/Debug/X.g.cs'), true);
  assert.equal(isGenerated('Modules/Catalog/Migrations/20260101_Init.cs'), true);
  assert.equal(isGenerated('Modules/Catalog/Domain/Car.cs'), false);
});

test('parses lines and branch condition coverage, skipping generated classes', () => {
  const xml = report(`
    <class name="Car" filename="Modules\\Catalog\\Domain\\Car.cs" line-rate="0.5" branch-rate="0.5">
      <methods>
        <method name="Drive">
          <lines>
            <line number="10" hits="3" branch="false" />
            <line number="11" hits="0" branch="True" condition-coverage="50% (1/2)" />
          </lines>
        </method>
      </methods>
    </class>
    <class name="Generated" filename="Modules\\Catalog\\obj\\Debug\\X.g.cs" line-rate="1" branch-rate="1">
      <lines><line number="1" hits="9" branch="false" /></lines>
    </class>`);
  const records = parseCobertura(xml);
  assert.equal(records.length, 2);
  assert.deepEqual(records[0], { file: 'Modules/Catalog/Domain/Car.cs', line: 10, hits: 3, branchCovered: 0, branchTotal: 0 });
  assert.equal(records[1].branchCovered, 1);
  assert.equal(records[1].branchTotal, 2);
});

test('merges the same line across suites with the best hit and branch counts', () => {
  const merged = mergeCoverage([
    { file: 'A.cs', line: 1, hits: 0, branchCovered: 0, branchTotal: 2 },
    { file: 'A.cs', line: 1, hits: 4, branchCovered: 1, branchTotal: 2 },
    { file: 'A.cs', line: 2, hits: 0, branchCovered: 0, branchTotal: 0 },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].hits, 4);
  assert.equal(merged[0].branchCovered, 1);
  assert.equal(merged[1].hits, 0);
});

test('summarizes per-area and evaluates the thresholds', () => {
  const summary = summarize([
    { file: 'Modules/Catalog/Domain/Car.cs', line: 1, hits: 1, branchCovered: 1, branchTotal: 2 },
    { file: 'Modules/Catalog/Domain/Car.cs', line: 2, hits: 0, branchCovered: 0, branchTotal: 0 },
    { file: 'BuildingBlocks/Domain/Money.cs', line: 1, hits: 2, branchCovered: 0, branchTotal: 0 },
  ]);
  assert.equal(summary.lines.covered, 2);
  assert.equal(summary.lines.total, 3);
  assert.equal(summary.branches.covered, 1);
  assert.equal(summary.branches.total, 2);
  assert.equal(summary.areas.find((area) => area.area === 'Modules/Catalog').lines.covered, 1);
  assert.equal(evaluateGate(summary, { minLine: 66, minBranch: 40 }).length, 0);
  assert.equal(evaluateGate(summary, { minLine: 67, minBranch: 40 }).length, 1);
  assert.equal(evaluateGate(summary, { minLine: 0, minBranch: 51 }).length, 1);
});