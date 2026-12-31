// Pure load-test metrics helpers shared by the local probe, tooling tests and docs.

/** Nearest-rank percentile (p in 0..100) over an unsorted numeric array. */
export function percentile(values, p) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const index = Math.min(Math.max(rank - 1, 0), sorted.length - 1);
  return sorted[index];
}

function round(value) {
  return Math.round(value * 100) / 100;
}

/** Summarises latency samples (milliseconds) with the percentiles required for load gates. */
export function summarizeLatencies(values) {
  const clean = (values ?? []).filter((value) => Number.isFinite(value));
  if (clean.length === 0) {
    return { count: 0, min: 0, p50: 0, p75: 0, p95: 0, p99: 0, max: 0, mean: 0 };
  }
  const sum = clean.reduce((total, value) => total + value, 0);
  return {
    count: clean.length,
    min: round(Math.min(...clean)),
    p50: round(percentile(clean, 50)),
    p75: round(percentile(clean, 75)),
    p95: round(percentile(clean, 95)),
    p99: round(percentile(clean, 99)),
    max: round(Math.max(...clean)),
    mean: round(sum / clean.length)
  };
}

export const defaultThresholds = Object.freeze({
  p95: 800,
  p99: 1500,
  errorRate: 0.01
});

/**
 * Evaluates a measured summary against latency/error thresholds.
 * Returns one entry per rule so callers can print and persist the exact failures.
 */
export function evaluateThresholds(summary, errorRate, thresholds = defaultThresholds) {
  const checks = [
    { metric: 'p95', limit: thresholds.p95, actual: summary.p95, ok: summary.p95 <= thresholds.p95 },
    { metric: 'p99', limit: thresholds.p99, actual: summary.p99, ok: summary.p99 <= thresholds.p99 },
    {
      metric: 'errorRate',
      limit: thresholds.errorRate,
      actual: round(errorRate),
      ok: errorRate <= thresholds.errorRate
    }
  ];
  return checks;
}
