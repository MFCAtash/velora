// Code-coverage merge + gate primitives (no external XML dependency).
//
// Coverlet emits one Cobertura file per test project. The unit, architecture and
// integration suites exercise different code paths, so a meaningful gate has to merge
// them line by line before applying thresholds. Generated code (obj/, EF migrations,
// source generators, AssemblyInfo) is excluded: it is not hand-written product code and
// would otherwise inflate the denominator with thousands of unreachable lines.

const GENERATED_PATTERNS = [
  /(^|\/)obj\//i,
  /(^|\/)bin\//i,
  /(^|\/)Migrations\//i,
  /\.g\.cs$/i,
  /\.Designer\.cs$/i,
  /ModelSnapshot\.cs$/i,
  /AssemblyInfo\.cs$/i,
  /OpenApiXmlCommentSupport\.generated\.cs$/i,
];

export function normalizePath(filename) {
  const slashed = filename.replace(/\\/g, '/').replace(/^\.\//, '');
  const srcIndex = slashed.indexOf('src/');
  if (srcIndex >= 0) return slashed.slice(srcIndex + 4);
  return slashed.replace(/^\/+/, '');
}

export function isGenerated(filename) {
  return GENERATED_PATTERNS.some((pattern) => pattern.test(filename));
}

function parseConditionCoverage(value) {
  // "50% (1/2)" -> { covered: 1, total: 2 }
  const match = /\((\d+)\s*\/\s*(\d+)\)/.exec(value ?? '');
  if (!match) return null;
  return { covered: Number(match[1]), total: Number(match[2]) };
}

function parseLineAttributes(attributes) {
  const map = {};
  for (const match of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) map[match[1]] = match[2];
  return map;
}

/**
 * Extracts per-line coverage from one Cobertura document.
 * @returns {Array<{file: string, line: number, hits: number, branchCovered: number, branchTotal: number}>}
 */
export function parseCobertura(xml) {
  const entries = [];
  for (const classMatch of xml.matchAll(/<class\b([^>]*)>([\s\S]*?)<\/class>/g)) {
    const classAttributes = parseLineAttributes(classMatch[1]);
    const rawFile = classAttributes.filename ?? '';
    const file = normalizePath(rawFile);
    if (!file || isGenerated(file)) continue;

    for (const lineMatch of classMatch[2].matchAll(/<line\b([^>]*?)\/?>/g)) {
      const attributes = parseLineAttributes(lineMatch[1]);
      const line = Number(attributes.number);
      if (!Number.isFinite(line)) continue;
      const hits = Number(attributes.hits ?? 0);
      const branch = attributes.branch?.toLowerCase() === 'true';
      const condition = branch ? parseConditionCoverage(attributes['condition-coverage']) : null;
      entries.push({
        file,
        line,
        hits: Number.isFinite(hits) ? hits : 0,
        branchCovered: condition?.covered ?? 0,
        branchTotal: condition?.total ?? 0,
      });
    }
  }
  return entries;
}

/**
 * Merges line records from several test runs. A line counts as covered if any run hit it;
 * branch counts take the best coverage seen for that line (runs are additive, not competing).
 */
export function mergeCoverage(records) {
  const lines = new Map();
  for (const record of records) {
    const key = `${record.file}:${record.line}`;
    const existing = lines.get(key);
    if (!existing) {
      lines.set(key, { ...record });
      continue;
    }
    existing.hits = Math.max(existing.hits, record.hits);
    existing.branchCovered = Math.max(existing.branchCovered, record.branchCovered);
    existing.branchTotal = Math.max(existing.branchTotal, record.branchTotal);
  }
  return [...lines.values()];
}

export function summarize(records) {
  let linesTotal = 0;
  let linesCovered = 0;
  let branchesTotal = 0;
  let branchesCovered = 0;
  const byArea = new Map();

  for (const record of records) {
    linesTotal += 1;
    if (record.hits > 0) linesCovered += 1;
    branchesTotal += record.branchTotal;
    branchesCovered += record.branchCovered;

    const area = record.file.split('/')[0] === 'Modules'
      ? `Modules/${record.file.split('/')[1] ?? 'unknown'}`
      : record.file.split('/').slice(0, 2).join('/');
    const bucket = byArea.get(area) ?? { linesTotal: 0, linesCovered: 0, branchesTotal: 0, branchesCovered: 0 };
    bucket.linesTotal += 1;
    if (record.hits > 0) bucket.linesCovered += 1;
    bucket.branchesTotal += record.branchTotal;
    bucket.branchesCovered += record.branchCovered;
    byArea.set(area, bucket);
  }

  const rate = (covered, total) => (total === 0 ? 0 : (covered / total) * 100);
  return {
    lines: { covered: linesCovered, total: linesTotal, percent: rate(linesCovered, linesTotal) },
    branches: { covered: branchesCovered, total: branchesTotal, percent: rate(branchesCovered, branchesTotal) },
    areas: [...byArea.entries()]
      .map(([area, bucket]) => ({
        area,
        lines: {
          covered: bucket.linesCovered,
          total: bucket.linesTotal,
          percent: rate(bucket.linesCovered, bucket.linesTotal),
        },
        branches: {
          covered: bucket.branchesCovered,
          total: bucket.branchesTotal,
          percent: rate(bucket.branchesCovered, bucket.branchesTotal),
        },
      }))
      .sort((a, b) => b.lines.total - a.lines.total),
  };
}

export function evaluateGate(summary, { minLine, minBranch }) {
  const failures = [];
  if (summary.lines.percent + 1e-9 < minLine) {
    failures.push(`line coverage ${summary.lines.percent.toFixed(2)}% is below the ${minLine}% gate`);
  }
  if (summary.branches.percent + 1e-9 < minBranch) {
    failures.push(`branch coverage ${summary.branches.percent.toFixed(2)}% is below the ${minBranch}% gate`);
  }
  return failures;
}