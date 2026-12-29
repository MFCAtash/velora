import {
  DECISION_CRITERIA,
  DEFAULT_DECISION_WEIGHTS,
  EMPTY_TRIM_CONSTRAINTS,
  type DecisionCriterion,
  type DecisionWeights,
  type TrimConstraints,
  type TrimFuel
} from './compareDecision';

/**
 * URL state for F6A decision tools (`dw` = weighted comparison sliders, `dt` = trim
 * finder constraints). Values are plain text (no Web Storage, no server persistence);
 * malformed or out-of-range input falls back to the documented defaults without
 * throwing so shared links stay safe.
 */
export const DECISION_WEIGHTS_PARAM = 'dw';
export const DECISION_TRIM_PARAM = 'dt';

const TRIM_NUMBER_KEYS = ['maxPrice', 'minSeats', 'minPowerHp', 'maxLengthMm'] as const;
const TRIM_FUELS: readonly TrimFuel[] = ['any', 'electric', 'hybrid', 'petrol'];

function parseClampedNumber(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

/** Parses `dw=3,4,3,2,2` in DECISION_CRITERIA order. Missing/invalid tokens stay default. */
export function parseWeightsParam(raw: string | null | undefined): DecisionWeights | null {
  if (!raw) return null;
  const parts = raw.split(',');
  if (parts.length !== DECISION_CRITERIA.length) return null;
  const weights: DecisionWeights = { ...DEFAULT_DECISION_WEIGHTS };
  let valid = false;
  DECISION_CRITERIA.forEach((criterion, index) => {
    const value = parseClampedNumber(parts[index] ?? '', 0, 5);
    if (value != null) {
      weights[criterion] = value;
      valid = true;
    }
  });
  return valid ? weights : null;
}

/** Returns null when every weight equals the default so the URL stays clean. */
export function serializeWeightsParam(weights: DecisionWeights): string | null {
  const isDefault = DECISION_CRITERIA.every(
    (criterion) => weights[criterion] === DEFAULT_DECISION_WEIGHTS[criterion]
  );
  if (isDefault) return null;
  return DECISION_CRITERIA.map((criterion) => String(weights[criterion])).join(',');
}

/** Parses `dt=maxPrice:100000,minSeats:5,fuel:petrol`. Unknown pairs are ignored. */
export function parseTrimParam(raw: string | null | undefined): TrimConstraints | null {
  if (!raw) return null;
  const constraints: TrimConstraints = { ...EMPTY_TRIM_CONSTRAINTS };
  let valid = false;
  for (const pair of raw.split(',')) {
    const separator = pair.indexOf(':');
    if (separator <= 0) continue;
    const key = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (key === 'fuel') {
      if ((TRIM_FUELS as readonly string[]).includes(value)) {
        constraints.fuel = value as TrimFuel;
        valid = valid || value !== 'any';
      }
      continue;
    }
    const parsed = parseClampedNumber(value, 0, 100_000_000);
    if (parsed == null) continue;
    if (key === 'minSeats' || key === 'maxLengthMm') {
      constraints[key] = Math.round(parsed);
    } else if (key === 'maxPrice' || key === 'minPowerHp') {
      constraints[key] = parsed;
    } else {
      continue;
    }
    valid = true;
  }
  return valid ? constraints : null;
}

/** Returns null when no constraint is active. */
export function serializeTrimParam(constraints: TrimConstraints): string | null {
  const parts: string[] = [];
  for (const key of TRIM_NUMBER_KEYS) {
    const value = constraints[key];
    if (value != null && Number.isFinite(value)) parts.push(`${key}:${value}`);
  }
  if (constraints.fuel !== 'any') parts.push(`fuel:${constraints.fuel}`);
  return parts.length > 0 ? parts.join(',') : null;
}

export function weightsEqual(left: DecisionWeights, right: DecisionWeights): boolean {
  return DECISION_CRITERIA.every((criterion: DecisionCriterion) => left[criterion] === right[criterion]);
}
