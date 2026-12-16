#!/usr/bin/env node
// Small statistics helpers for the search PoC. Pure + unit-tested.

/** Nearest-rank percentile (p in 0..100) over an unsorted numeric array. */
export function percentile(values, p) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const index = Math.min(Math.max(rank - 1, 0), sorted.length - 1);
  return sorted[index];
}

export function summarize(values) {
  const clean = (values ?? []).filter((value) => Number.isFinite(value));
  if (clean.length === 0) {
    return { count: 0, min: 0, p50: 0, p95: 0, p99: 0, max: 0, mean: 0 };
  }

  const sum = clean.reduce((total, value) => total + value, 0);
  return {
    count: clean.length,
    min: round(Math.min(...clean)),
    p50: round(percentile(clean, 50)),
    p95: round(percentile(clean, 95)),
    p99: round(percentile(clean, 99)),
    max: round(Math.max(...clean)),
    mean: round(sum / clean.length),
  };
}

export function round(value) {
  return Math.round(value * 1000) / 1000;
}
