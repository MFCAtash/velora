import type { DecisionVehicleFacts } from './facts';

/**
 * Decision-support calculators (F6A) mirroring the backend `DecisionCalculator`:
 * weighted head-to-head scoring with explicit coverage, market scatter coordinates,
 * constraint-based trim finder with per-constraint reasons, reverse budget with a
 * rate sensitivity band, and the trust explanation. No value is invented when the
 * catalogue has no data.
 */

export type DecisionCriterion = 'performance' | 'value' | 'efficiency' | 'practicality' | 'trust';

export const DECISION_CRITERIA: readonly DecisionCriterion[] = [
  'performance',
  'value',
  'efficiency',
  'practicality',
  'trust'
];

export interface DecisionWeights {
  performance: number;
  value: number;
  efficiency: number;
  practicality: number;
  trust: number;
}

export const DEFAULT_DECISION_WEIGHTS: Readonly<DecisionWeights> = Object.freeze({
  performance: 3,
  value: 4,
  efficiency: 3,
  practicality: 2,
  trust: 2
});

export interface WeightedScore {
  id: string;
  score: number | null;
  coverage: number;
  criteria: Record<DecisionCriterion, number | null>;
}

export interface HeadToHeadResult {
  scores: WeightedScore[];
  winnerId: string | null;
  tie: boolean;
  weights: DecisionWeights;
  asOf: string;
}

function clampWeight(value: number): number {
  return Number.isFinite(value) ? Math.min(5, Math.max(0, value)) : 0;
}

export function sanitizeWeights(raw: DecisionWeights): DecisionWeights {
  return {
    performance: clampWeight(raw.performance),
    value: clampWeight(raw.value),
    efficiency: clampWeight(raw.efficiency),
    practicality: clampWeight(raw.practicality),
    trust: clampWeight(raw.trust)
  };
}

function rawCriterion(vehicle: DecisionVehicleFacts, criterion: DecisionCriterion): number | null {
  switch (criterion) {
    case 'performance':
      return vehicle.powerHp;
    case 'value':
      return vehicle.price;
    case 'efficiency':
      return vehicle.consumption;
    case 'practicality':
      return vehicle.seats;
    case 'trust':
      return vehicle.verified ? 1 : 0;
  }
}

export function computeHeadToHead(
  vehicles: readonly DecisionVehicleFacts[],
  rawWeights: DecisionWeights = DEFAULT_DECISION_WEIGHTS,
  now: Date = new Date()
): HeadToHeadResult {
  const weights = sanitizeWeights(rawWeights);
  const weightMap: Record<DecisionCriterion, number> = weights;
  const normalised = {} as Record<DecisionCriterion, (number | null)[]>;

  for (const criterion of DECISION_CRITERIA) {
    const values = vehicles.map((vehicle) => rawCriterion(vehicle, criterion));
    const present = values.filter((value): value is number => value != null);
    const distinct = new Set(present).size;
    normalised[criterion] = values.map((value) => {
      if (value == null) return null;
      if (distinct < 2) return 50;
      if (criterion === 'trust') return value >= 1 ? 100 : 0;
      const min = Math.min(...present);
      const max = Math.max(...present);
      const ratio = (value - min) / (max - min);
      const lowerIsBetter = criterion === 'value' || criterion === 'efficiency';
      return Math.round((lowerIsBetter ? 1 - ratio : ratio) * 1000) / 10;
    });
  }

  const totalWeight = DECISION_CRITERIA.reduce((sum, criterion) => sum + weightMap[criterion], 0);
  const scores: WeightedScore[] = vehicles.map((vehicle, index) => {
    const criteria = {} as Record<DecisionCriterion, number | null>;
    let weighted = 0;
    let availableWeight = 0;
    for (const criterion of DECISION_CRITERIA) {
      const value = normalised[criterion][index] ?? null;
      criteria[criterion] = value;
      if (value != null && weightMap[criterion] > 0) {
        weighted += value * weightMap[criterion];
        availableWeight += weightMap[criterion];
      }
    }
    const coverage = totalWeight > 0 ? availableWeight / totalWeight : 0;
    const score =
      availableWeight > 0 && coverage >= 0.4
        ? Math.round((weighted / availableWeight) * 10) / 10
        : null;
    return {
      id: vehicle.id,
      score,
      coverage: Math.round(coverage * 1000) / 1000,
      criteria
    };
  });

  const ranked = scores
    .filter((item): item is WeightedScore & { score: number } => item.score != null)
    .sort((left, right) => right.score - left.score);
  let winnerId: string | null = null;
  let tie = false;
  const top = ranked[0];
  const second = ranked[1];
  if (top) {
    if (second && Math.abs(top.score - second.score) < 0.05) {
      tie = true;
    } else {
      winnerId = top.id;
    }
  }

  return { scores, winnerId, tie, weights, asOf: now.toISOString() };
}

export interface ScatterPoint {
  id: string;
  label: string;
  price: number;
  powerHp: number;
}

export interface ScatterResult {
  points: ScatterPoint[];
  minPrice: number | null;
  maxPrice: number | null;
  minPower: number | null;
  maxPower: number | null;
  missingIds: string[];
}

export function buildScatter(vehicles: readonly DecisionVehicleFacts[]): ScatterResult {
  const points: ScatterPoint[] = [];
  const missingIds: string[] = [];
  for (const vehicle of vehicles) {
    if (vehicle.price == null || vehicle.powerHp == null) {
      missingIds.push(vehicle.id);
      continue;
    }
    points.push({
      id: vehicle.id,
      label: vehicle.label,
      price: vehicle.price,
      powerHp: vehicle.powerHp
    });
  }
  const prices = points.map((point) => point.price);
  const powers = points.map((point) => point.powerHp);
  return {
    points,
    minPrice: prices.length > 0 ? Math.min(...prices) : null,
    maxPrice: prices.length > 0 ? Math.max(...prices) : null,
    minPower: powers.length > 0 ? Math.min(...powers) : null,
    maxPower: powers.length > 0 ? Math.max(...powers) : null,
    missingIds
  };
}

/** Maps free-form fuel labels to the four constraint buckets without guessing. */
export function fuelCategory(fuelType: string): string {
  const lower = fuelType.trim().toLowerCase();
  if (lower.length === 0) return 'unknown';
  if (lower === 'electric' || lower === 'bev') return 'electric';
  if (lower.includes('hybrid') || lower === 'phev' || lower === 'erev') return 'hybrid';
  if (lower === 'petrol' || lower === 'gasoline' || lower === 'benzine') return 'petrol';
  if (lower === 'diesel') return 'diesel';
  return lower;
}

export type TrimFuel = 'any' | 'electric' | 'hybrid' | 'petrol';
export type TrimConstraintKey = 'maxPrice' | 'minSeats' | 'minPowerHp' | 'maxLengthMm' | 'fuel';

export interface TrimConstraints {
  maxPrice: number | null;
  minSeats: number | null;
  minPowerHp: number | null;
  maxLengthMm: number | null;
  fuel: TrimFuel;
}

export const EMPTY_TRIM_CONSTRAINTS: Readonly<TrimConstraints> = Object.freeze({
  maxPrice: null,
  minSeats: null,
  minPowerHp: null,
  maxLengthMm: null,
  fuel: 'any'
});

export interface TrimFailure {
  constraint: TrimConstraintKey;
  actual: number | string | null;
}

export interface TrimEvaluation {
  id: string;
  label: string;
  matches: boolean;
  failures: TrimFailure[];
}

export interface TrimFinderResult {
  matches: TrimEvaluation[];
  rejected: TrimEvaluation[];
  evaluated: boolean;
  asOf: string;
}

function sanitizeFuel(fuel: string | null | undefined): TrimFuel {
  const lower = (fuel ?? 'any').trim().toLowerCase();
  return lower === 'electric' || lower === 'hybrid' || lower === 'petrol' ? lower : 'any';
}

export function evaluateTrimConstraints(
  vehicles: readonly DecisionVehicleFacts[],
  rawConstraints: TrimConstraints,
  now: Date = new Date()
): TrimFinderResult {
  const constraints: TrimConstraints = {
    maxPrice: rawConstraints.maxPrice,
    minSeats: rawConstraints.minSeats,
    minPowerHp: rawConstraints.minPowerHp,
    maxLengthMm: rawConstraints.maxLengthMm,
    fuel: sanitizeFuel(rawConstraints.fuel)
  };
  const fuel = constraints.fuel;
  const evaluated =
    constraints.maxPrice != null ||
    constraints.minSeats != null ||
    constraints.minPowerHp != null ||
    constraints.maxLengthMm != null ||
    fuel !== 'any';

  const results = vehicles.map((vehicle): TrimEvaluation => {
    const failures: TrimFailure[] = [];
    if (
      constraints.maxPrice != null &&
      (vehicle.price == null || vehicle.price > constraints.maxPrice)
    ) {
      failures.push({ constraint: 'maxPrice', actual: vehicle.price });
    }
    if (
      constraints.minSeats != null &&
      (vehicle.seats == null || vehicle.seats < constraints.minSeats)
    ) {
      failures.push({ constraint: 'minSeats', actual: vehicle.seats });
    }
    if (
      constraints.minPowerHp != null &&
      (vehicle.powerHp == null || vehicle.powerHp < constraints.minPowerHp)
    ) {
      failures.push({ constraint: 'minPowerHp', actual: vehicle.powerHp });
    }
    if (
      constraints.maxLengthMm != null &&
      (vehicle.lengthMm == null || vehicle.lengthMm > constraints.maxLengthMm)
    ) {
      failures.push({ constraint: 'maxLengthMm', actual: vehicle.lengthMm });
    }
    if (fuel !== 'any') {
      const actual = fuelCategory(vehicle.fuelType);
      if (actual !== fuel) failures.push({ constraint: 'fuel', actual });
    }
    return {
      id: vehicle.id,
      label: vehicle.label,
      matches: evaluated && failures.length === 0,
      failures
    };
  });

  return {
    matches: results.filter((item) => item.matches),
    rejected: results.filter((item) => !item.matches),
    evaluated,
    asOf: now.toISOString()
  };
}

export interface ReverseBudgetInput {
  monthlyPayment: number;
  downPayment: number;
  annualRatePct: number;
  months: number;
}

export const DEFAULT_REVERSE_BUDGET: Readonly<ReverseBudgetInput> = Object.freeze({
  monthlyPayment: 500,
  downPayment: 0,
  annualRatePct: 6,
  months: 60
});

export interface ReverseBudgetResult {
  maxPrice: number | null;
  principal: number | null;
  low: number | null;
  high: number | null;
  assumptions: ReverseBudgetInput;
  asOf: string;
}

function roundMoney(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function loanPrincipal(monthlyPayment: number, annualRatePct: number, months: number): number {
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate <= 0) return monthlyPayment * months;
  const factor = 1 - (1 + monthlyRate) ** -months;
  return (monthlyPayment * factor) / monthlyRate;
}

export function computeReverseBudget(
  input: ReverseBudgetInput,
  now: Date = new Date()
): ReverseBudgetResult {
  const downPayment = input.downPayment < 0 ? 0 : input.downPayment;
  const months = input.months;
  const rate = Math.max(0, Number.isFinite(input.annualRatePct) ? input.annualRatePct : 0);
  const assumptions: ReverseBudgetInput = {
    monthlyPayment: input.monthlyPayment,
    downPayment,
    annualRatePct: rate,
    months
  };
  const valid = input.monthlyPayment > 0 && months >= 1 && months <= 120 && rate <= 60;
  if (!valid) {
    return { maxPrice: null, principal: null, low: null, high: null, assumptions, asOf: now.toISOString() };
  }
  const principal = loanPrincipal(input.monthlyPayment, rate, months);
  const low = loanPrincipal(input.monthlyPayment, Math.min(60, rate + 2), months) + downPayment;
  const high = loanPrincipal(input.monthlyPayment, Math.max(0, rate - 2), months) + downPayment;
  return {
    maxPrice: roundMoney(principal + downPayment),
    principal: roundMoney(principal),
    low: roundMoney(low),
    high: roundMoney(high),
    assumptions,
    asOf: now.toISOString()
  };
}

export type TrustLevel = 'verified' | 'partial' | 'unverified';
export type TrustCriterionKey = 'verification' | 'source' | 'media';
export type TrustCriterionStatus = 'pass' | 'fail' | 'unknown';

export interface TrustCriterion {
  key: TrustCriterionKey;
  status: TrustCriterionStatus;
  weight: number;
}

export interface TrustExplanation {
  level: TrustLevel;
  score: number;
  criteria: TrustCriterion[];
  verifiedMedia: number;
  totalMedia: number;
  sourceName: string | null;
  sourceUrl: string | null;
  asOf: string;
}

export function explainTrust(vehicle: DecisionVehicleFacts, now: Date = new Date()): TrustExplanation {
  const source =
    (vehicle.sourceName != null && vehicle.sourceName.trim().length > 0) ||
    (vehicle.sourceUrl != null && vehicle.sourceUrl.trim().length > 0);
  const ratio =
    vehicle.totalMedia > 0
      ? Math.min(1, Math.max(0, vehicle.verifiedMedia / vehicle.totalMedia))
      : null;
  const criteria: TrustCriterion[] = [
    { key: 'verification', status: vehicle.verified ? 'pass' : 'fail', weight: 50 },
    { key: 'source', status: source ? 'pass' : 'unknown', weight: 25 },
    {
      key: 'media',
      status: ratio == null ? 'unknown' : ratio === 1 ? 'pass' : ratio === 0 ? 'fail' : 'unknown',
      weight: 25
    }
  ];
  const score =
    (vehicle.verified ? 50 : 0) +
    (source ? 25 : 0) +
    (ratio == null ? 0 : Math.round(ratio * 25));
  const level: TrustLevel =
    vehicle.verified && score >= 75 ? 'verified' : score >= 40 ? 'partial' : 'unverified';
  return {
    level,
    score,
    criteria,
    verifiedMedia: vehicle.verifiedMedia,
    totalMedia: vehicle.totalMedia,
    sourceName: vehicle.sourceName,
    sourceUrl: vehicle.sourceUrl,
    asOf: now.toISOString()
  };
}

export interface EvidencePassport {
  missing: ('verification' | 'source' | 'media' | 'media_verification')[];
}

/** Mirrors the backend evidence passport's missing list. */
export function evidenceMissing(trust: TrustExplanation): EvidencePassport['missing'] {
  const missing: EvidencePassport['missing'] = [];
  const status = (key: TrustCriterionKey): TrustCriterionStatus =>
    trust.criteria.find((item) => item.key === key)?.status ?? 'unknown';
  if (status('verification') !== 'pass') missing.push('verification');
  if (status('source') !== 'pass') missing.push('source');
  if (trust.totalMedia === 0) missing.push('media');
  else if (trust.verifiedMedia < trust.totalMedia) missing.push('media_verification');
  return missing;
}
