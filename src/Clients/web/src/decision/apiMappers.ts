import { ApiError } from '../api/sdk';
import type {
  CompareSummaryDto,
  EvidencePassportDto,
  HeadToHeadResultDto,
  ReverseBudgetResultDto,
  ScatterResultDto,
  TcoResultDto,
  TrimFinderResultDto,
  TrustExplanationDto
} from '../api/decision';
import type {
  DecisionCriterion,
  HeadToHeadResult,
  ReverseBudgetInput,
  ReverseBudgetResult,
  ScatterResult,
  TrimConstraintKey,
  TrimFailure,
  TrimFinderResult,
  TrustCriterion,
  TrustCriterionKey,
  TrustCriterionStatus,
  TrustExplanation,
  TrustLevel,
  WeightedScore
} from './compareDecision';
import {
  DEFAULT_TCO_ASSUMPTIONS,
  type TcoAssumptions,
  type TcoBreakdownKey,
  type TcoBreakdownItem,
  type TcoEnergyKind,
  type TcoMissingKey,
  type TcoResult
} from './tco';

const ASSUMPTION_KEYS: readonly (keyof TcoAssumptions)[] = [
  'annualKm',
  'years',
  'fuelPricePerLiter',
  'electricityPricePerKwh',
  'insuranceRatePct',
  'maintenancePerYear',
  'inspectionPerYear',
  'resaleRatePct',
  'rangePct'
];

const BREAKDOWN_KEYS: readonly TcoBreakdownKey[] = [
  'depreciation',
  'energy',
  'insurance',
  'maintenance',
  'inspection'
];

const ENERGY_KINDS: readonly TcoEnergyKind[] = ['electric', 'fuel', 'unknown'];
const MISSING_KEYS: readonly TcoMissingKey[] = ['price', 'energy'];
const CRITERIA_KEYS: readonly DecisionCriterion[] = [
  'performance',
  'value',
  'efficiency',
  'practicality',
  'trust'
];
const TRIM_CONSTRAINT_KEYS: readonly TrimConstraintKey[] = [
  'maxPrice',
  'minSeats',
  'minPowerHp',
  'maxLengthMm',
  'fuel'
];
const TRUST_LEVELS: readonly TrustLevel[] = ['verified', 'partial', 'unverified'];
const TRUST_CRITERION_KEYS: readonly TrustCriterionKey[] = ['verification', 'source', 'media'];
const TRUST_STATUSES: readonly TrustCriterionStatus[] = ['pass', 'fail', 'unknown'];
const PASSPORT_MISSING = ['verification', 'source', 'media', 'media_verification'] as const;

export function assumptionsFromTcoDto(dto: TcoResultDto): TcoAssumptions {
  const assumptions: TcoAssumptions = { ...DEFAULT_TCO_ASSUMPTIONS };
  for (const entry of dto.assumptions ?? []) {
    if (
      (ASSUMPTION_KEYS as readonly string[]).includes(entry.key) &&
      typeof entry.value === 'number' &&
      Number.isFinite(entry.value)
    ) {
      assumptions[entry.key as keyof TcoAssumptions] = entry.value;
    }
  }
  return assumptions;
}

export function tcoResultFromDto(dto: TcoResultDto): TcoResult {
  const breakdown: TcoBreakdownItem[] = (dto.breakdown ?? []).flatMap((item) =>
    (BREAKDOWN_KEYS as readonly string[]).includes(item.key)
      ? [{ key: item.key as TcoBreakdownKey, amount: item.amount }]
      : []
  );
  const missing = (dto.missing ?? []).filter((key): key is TcoMissingKey =>
    (MISSING_KEYS as readonly string[]).includes(key)
  );
  const energyKind = (ENERGY_KINDS as readonly string[]).includes(dto.energyKind)
    ? (dto.energyKind as TcoEnergyKind)
    : 'unknown';
  return {
    vehicleId: dto.vehicleId,
    currency: dto.currency,
    price: dto.price,
    total: dto.total,
    low: dto.low,
    high: dto.high,
    annual: dto.annual,
    perKm: dto.perKm,
    energyKind,
    breakdown,
    missing,
    assumptions: assumptionsFromTcoDto(dto),
    basis: dto.basis,
    asOf: dto.asOf
  };
}

export function weightsRequestFromLocal(weights: Record<DecisionCriterion, number>) {
  return {
    performance: weights.performance,
    value: weights.value,
    efficiency: weights.efficiency,
    practicality: weights.practicality,
    trust: weights.trust
  };
}

export function headToHeadFromDto(dto: HeadToHeadResultDto): HeadToHeadResult {
  const scores: WeightedScore[] = (dto.scores ?? []).map((score) => {
    const criteria = {} as Record<DecisionCriterion, number | null>;
    for (const criterion of CRITERIA_KEYS) {
      criteria[criterion] = score.criteria?.[criterion] ?? null;
    }
    return {
      id: score.id,
      score: score.score,
      coverage: score.coverage,
      criteria
    };
  });
  return {
    scores,
    winnerId: dto.winnerId,
    tie: dto.tie,
    weights: {
      performance: dto.weights?.performance ?? 0,
      value: dto.weights?.value ?? 0,
      efficiency: dto.weights?.efficiency ?? 0,
      practicality: dto.weights?.practicality ?? 0,
      trust: dto.weights?.trust ?? 0
    },
    asOf: dto.asOf
  };
}

export function scatterFromDto(dto: ScatterResultDto): ScatterResult {
  return {
    points: (dto.points ?? []).map((point) => ({
      id: point.id,
      label: point.label,
      price: point.price,
      powerHp: point.powerHp
    })),
    minPrice: dto.minPrice,
    maxPrice: dto.maxPrice,
    minPower: dto.minPower,
    maxPower: dto.maxPower,
    missingIds: [...(dto.missingIds ?? [])]
  };
}

export interface CompareSummaryView {
  vehicles: CompareSummaryDto['vehicles'];
  headToHead: HeadToHeadResult;
  scatter: ScatterResult;
  asOf: string;
  basis: string;
}

export function compareSummaryFromDto(dto: CompareSummaryDto): CompareSummaryView {
  return {
    vehicles: dto.vehicles ?? [],
    headToHead: headToHeadFromDto(dto.headToHead),
    scatter: scatterFromDto(dto.scatter),
    asOf: dto.asOf,
    basis: dto.basis
  };
}

export function trimConstraintsRequestFromLocal(constraints: {
  maxPrice: number | null;
  minSeats: number | null;
  minPowerHp: number | null;
  maxLengthMm: number | null;
  fuel: string;
}) {
  return {
    maxPrice: constraints.maxPrice,
    minSeats: constraints.minSeats,
    minPowerHp: constraints.minPowerHp,
    maxLengthMm: constraints.maxLengthMm,
    fuel: constraints.fuel
  };
}

export function trimResultFromDto(dto: TrimFinderResultDto): TrimFinderResult {
  const mapEvaluation = (item: TrimFinderResultDto['matches'][number]) => ({
    id: item.id,
    label: item.label,
    matches: item.matches,
    failures: (item.failures ?? []).flatMap((failure): TrimFailure[] =>
      (TRIM_CONSTRAINT_KEYS as readonly string[]).includes(failure.constraint)
        ? [{ constraint: failure.constraint as TrimConstraintKey, actual: failure.actual }]
        : []
    )
  });
  return {
    matches: (dto.matches ?? []).map(mapEvaluation),
    rejected: (dto.rejected ?? []).map(mapEvaluation),
    evaluated: dto.evaluated === true,
    asOf: dto.asOf
  };
}

export function reverseBudgetFromDto(dto: ReverseBudgetResultDto): ReverseBudgetResult {
  const assumptions: ReverseBudgetInput = {
    monthlyPayment: dto.assumptions?.monthlyPayment ?? 0,
    downPayment: dto.assumptions?.downPayment ?? 0,
    annualRatePct: dto.assumptions?.annualRatePct ?? 0,
    months: dto.assumptions?.months ?? 0
  };
  return {
    maxPrice: dto.maxPrice,
    principal: dto.principal,
    low: dto.low,
    high: dto.high,
    assumptions,
    asOf: dto.asOf
  };
}

export function trustFromDto(dto: TrustExplanationDto): TrustExplanation {
  const criteria: TrustCriterion[] = (dto.criteria ?? []).flatMap((criterion) => {
    if (
      !(TRUST_CRITERION_KEYS as readonly string[]).includes(criterion.key) ||
      !(TRUST_STATUSES as readonly string[]).includes(criterion.status)
    ) {
      return [];
    }
    return [
      {
        key: criterion.key as TrustCriterionKey,
        status: criterion.status as TrustCriterionStatus,
        weight: criterion.weight
      }
    ];
  });
  const level: TrustLevel = (TRUST_LEVELS as readonly string[]).includes(dto.level)
    ? (dto.level as TrustLevel)
    : 'unverified';
  return {
    level,
    score: dto.score,
    criteria,
    verifiedMedia: dto.verifiedMedia,
    totalMedia: dto.totalMedia,
    sourceName: dto.sourceName,
    sourceUrl: dto.sourceUrl,
    asOf: dto.asOf
  };
}

export function passportMissingFromDto(dto: EvidencePassportDto) {
  return (dto.missing ?? []).filter(
    (item): item is (typeof PASSPORT_MISSING)[number] =>
      (PASSPORT_MISSING as readonly string[]).includes(item)
  );
}

export function isDecisionFeatureDisabled(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 404 &&
    (error.problem.code === 'decision.feature_disabled' || error.problem.title === 'decision.feature_disabled')
  );
}

export function isReverseBudgetValidation(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 400 &&
    typeof error.problem.code === 'string' &&
    error.problem.code.startsWith('decision.reverse_budget.')
  );
}
