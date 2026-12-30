import type { MarketPulseDto, MarketPulseSegmentDto } from '../api/decision';

/**
 * Pure mapper for the public market pulse contract (ADR-037). The UI never derives
 * aggregates locally: it validates the server projection, enforces the k>=10 threshold as
 * defence in depth, and turns malformed or insufficient responses into the explicit
 * insufficient-data state instead of displaying partial figures or zeros.
 */
export const MARKET_PULSE_MIN_SAMPLE = 10;

export const MARKET_PULSE_DIMENSIONS = ['bodyType', 'fuelType'] as const;
export type MarketPulseDimension = (typeof MARKET_PULSE_DIMENSIONS)[number];

export const MARKET_PULSE_MISSING_KEYS = [
  'insufficient_data',
  'verified_price',
  'suppressed_small_samples',
  'weekly_change_history'
] as const;
export type MarketPulseMissingKey = (typeof MARKET_PULSE_MISSING_KEYS)[number];

export interface MarketPulseSegmentView {
  dimension: MarketPulseDimension;
  key: string;
  sampleSize: number;
  verifiedPriceSample: number | null;
  medianPrice: number | null;
  currency: string;
  medianListingAgeDays: number | null;
  listingAgeBasis: string;
  weeklyChangePct: number | null;
  sparkline: number[];
  priceBasis: string;
  missing: MarketPulseMissingKey[];
}

export interface MarketPulseView {
  asOf: string;
  basis: string;
  calculationVersion: string;
  source: string;
  minimumSample: number;
  currency: string;
  hasSufficientData: boolean;
  segments: MarketPulseSegmentView[];
  missing: MarketPulseMissingKey[];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nonNegativeNumber(value: unknown): number | null {
  const numeric = finiteNumber(value);
  return numeric == null || numeric < 0 ? null : numeric;
}

function missingKeys(raw: unknown): MarketPulseMissingKey[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<MarketPulseMissingKey>();
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      (MARKET_PULSE_MISSING_KEYS as readonly string[]).includes(item)
    ) {
      seen.add(item as MarketPulseMissingKey);
    }
  }
  return [...seen];
}

function sparklineFromDto(
  segment: MarketPulseSegmentDto,
  weeklyChangePct: number | null
): number[] {
  // Without a recorded weekly history no sparkline series is accepted, so the UI can
  // never draw a trend shape that implies history the server reported as missing.
  if (weeklyChangePct == null || !Array.isArray(segment.sparkline)) return [];
  return segment.sparkline.filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value)
  );
}

function segmentFromDto(
  raw: MarketPulseSegmentDto,
  minimumSample: number
): MarketPulseSegmentView | null {
  if (!raw || typeof raw !== 'object') return null;
  const dimension = text(raw.dimension);
  if (!(MARKET_PULSE_DIMENSIONS as readonly string[]).includes(dimension)) return null;
  const key = text(raw.key);
  if (!key) return null;
  const sampleSize = finiteNumber(raw.sampleSize);
  if (sampleSize == null || !Number.isInteger(sampleSize) || sampleSize < minimumSample) {
    return null;
  }
  const verifiedPriceSample = nonNegativeNumber(raw.verifiedPriceSample);
  const medianPrice = nonNegativeNumber(raw.medianPrice);
  if (
    medianPrice != null &&
    (verifiedPriceSample == null || verifiedPriceSample < minimumSample)
  ) {
    return null;
  }
  const medianListingAgeDays = nonNegativeNumber(raw.medianListingAgeDays);
  const weeklyChangePct = finiteNumber(raw.weeklyChangePct);
  const missing = missingKeys(raw.missing);
  if (medianPrice == null && !missing.includes('verified_price')) {
    missing.push('verified_price');
  }
  if (weeklyChangePct == null && !missing.includes('weekly_change_history')) {
    missing.push('weekly_change_history');
  }
  return {
    dimension: dimension as MarketPulseDimension,
    key,
    sampleSize,
    verifiedPriceSample:
      verifiedPriceSample == null ? null : Math.trunc(verifiedPriceSample),
    medianPrice,
    currency: text(raw.currency),
    medianListingAgeDays,
    listingAgeBasis: text(raw.listingAgeBasis),
    weeklyChangePct,
    sparkline: sparklineFromDto(raw, weeklyChangePct),
    priceBasis: text(raw.priceBasis),
    missing
  };
}

export function marketPulseFromDto(dto: MarketPulseDto): MarketPulseView {
  const rawMinimum = finiteNumber(dto?.minimumSample);
  const minimumSample =
    rawMinimum != null && Number.isInteger(rawMinimum) && rawMinimum >= MARKET_PULSE_MIN_SAMPLE
      ? rawMinimum
      : MARKET_PULSE_MIN_SAMPLE;
  const rawSegments = Array.isArray(dto?.segments) ? dto.segments : [];
  const segments = rawSegments
    .map((segment) => segmentFromDto(segment, minimumSample))
    .filter((segment): segment is MarketPulseSegmentView => segment != null);
  const hasSufficientData = dto?.hasSufficientData === true && segments.length > 0;
  const missing = missingKeys(dto?.missing);
  if (!hasSufficientData && !missing.includes('insufficient_data')) {
    missing.push('insufficient_data');
  }
  if (!segments.some((segment) => segment.medianPrice != null)) {
    if (!missing.includes('verified_price')) missing.push('verified_price');
  }
  return {
    asOf: text(dto?.asOf),
    basis: text(dto?.basis),
    calculationVersion: text(dto?.calculationVersion),
    source: text(dto?.source),
    minimumSample,
    currency: text(dto?.currency),
    hasSufficientData,
    segments: hasSufficientData ? segments : [],
    missing
  };
}
