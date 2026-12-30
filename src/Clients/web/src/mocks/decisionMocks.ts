import type { VehicleDetail } from '../api/catalog';
import type {
  CompareSummaryDto,
  EvidencePassportDto,
  HeadToHeadResultDto,
  MarketPulseDto,
  MarketPulseSegmentDto,
  ReverseBudgetInputDto,
  ReverseBudgetResultDto,
  ScatterResultDto,
  TcoResultDto,
  TrimFinderResultDto,
  TrustExplanationDto
} from '../api/decision';
import type { DecisionVehicleFacts } from '../decision/facts';
import {
  buildScatter,
  computeHeadToHead,
  computeReverseBudget,
  evaluateTrimConstraints,
  evidenceMissing,
  explainTrust,
  sanitizeWeights,
  type DecisionWeights,
  type ReverseBudgetInput,
  type TrimConstraints
} from '../decision/compareDecision';
import {
  computeTco,
  sanitizeTcoAssumptions,
  type TcoAssumptions,
  type TcoResult
} from '../decision/tco';

/**
 * MSW-side DTO builders for the F6A decision endpoints. They call the same pure engines that
 * mirror `DecisionCalculator` and emit the exact server JSON shapes (camelCase, assumptions
 * as a key/value list, explicit basis/as-of/missing fields), so the UI talks to realistic
 * contracts in local/dev/test mode without duplicating formulas in the handlers.
 */

function toIso(now: Date): string {
  return now.toISOString();
}

export function tcoDtoResponse(facts: DecisionVehicleFacts, assumptions: TcoAssumptions, now = new Date()): TcoResultDto {
  const result: TcoResult = computeTco(facts, sanitizeTcoAssumptions(assumptions), now);
  return {
    vehicleId: result.vehicleId,
    currency: result.currency,
    price: result.price,
    total: result.total,
    low: result.low,
    high: result.high,
    annual: result.annual,
    perKm: result.perKm,
    energyKind: result.energyKind,
    breakdown: result.breakdown.map((item) => ({ key: item.key, amount: item.amount })),
    missing: [...result.missing],
    assumptions: [
      { key: 'annualKm', value: result.assumptions.annualKm, source: 'platform-default' },
      { key: 'years', value: result.assumptions.years, source: 'platform-default' },
      { key: 'fuelPricePerLiter', value: result.assumptions.fuelPricePerLiter, source: 'platform-default' },
      { key: 'electricityPricePerKwh', value: result.assumptions.electricityPricePerKwh, source: 'platform-default' },
      { key: 'insuranceRatePct', value: result.assumptions.insuranceRatePct, source: 'platform-default' },
      { key: 'maintenancePerYear', value: result.assumptions.maintenancePerYear, source: 'platform-default' },
      { key: 'inspectionPerYear', value: result.assumptions.inspectionPerYear, source: 'platform-default' },
      { key: 'resaleRatePct', value: result.assumptions.resaleRatePct, source: 'platform-default' },
      { key: 'rangePct', value: result.assumptions.rangePct, source: 'platform-default' }
    ],
    basis: result.basis,
    asOf: result.asOf
  };
}

function weightsDto(weights: DecisionWeights): DecisionWeightsDtoShape {
  const sanitized = sanitizeWeights(weights);
  return {
    performance: sanitized.performance,
    value: sanitized.value,
    efficiency: sanitized.efficiency,
    practicality: sanitized.practicality,
    trust: sanitized.trust
  };
}

// Same field names as the server DTO; defined locally to keep the mapping explicit.
interface DecisionWeightsDtoShape {
  performance: number;
  value: number;
  efficiency: number;
  practicality: number;
  trust: number;
}

export function compareSummaryResponse(
  facts: readonly DecisionVehicleFacts[],
  weights: DecisionWeights | undefined,
  now = new Date()
): CompareSummaryDto {
  const sanitizedWeights = weights ? sanitizeWeights(weights) : undefined;
  const headToHead = computeHeadToHead(facts, sanitizedWeights, now);
  const scatter = buildScatter(facts);
  const headToHeadDto: HeadToHeadResultDto = {
    scores: headToHead.scores.map((score) => ({
      id: score.id,
      score: score.score,
      coverage: score.coverage,
      criteria: {
        performance: score.criteria.performance,
        value: score.criteria.value,
        efficiency: score.criteria.efficiency,
        practicality: score.criteria.practicality,
        trust: score.criteria.trust
      }
    })),
    winnerId: headToHead.winnerId,
    tie: headToHead.tie,
    weights: weightsDto(headToHead.weights),
    asOf: headToHead.asOf
  };
  const scatterDto: ScatterResultDto = {
    points: scatter.points.map((point) => ({
      id: point.id,
      label: point.label,
      price: point.price,
      powerHp: point.powerHp
    })),
    minPrice: scatter.minPrice,
    maxPrice: scatter.maxPrice,
    minPower: scatter.minPower,
    maxPower: scatter.maxPower,
    missingIds: [...scatter.missingIds]
  };
  return {
    vehicles: facts.map((fact) => ({
      id: fact.id,
      label: fact.label,
      price: fact.price,
      currency: fact.currency,
      powerHp: fact.powerHp,
      consumption: fact.consumption,
      fuelType: fact.fuelType,
      seats: fact.seats,
      verified: fact.verified
    })),
    headToHead: headToHeadDto,
    scatter: scatterDto,
    asOf: toIso(now),
    basis: 'catalog-reference-data-and-caller-weights'
  };
}

export function trimFinderResponse(
  facts: readonly DecisionVehicleFacts[],
  constraints: TrimConstraints,
  now = new Date()
): TrimFinderResultDto {
  const result = evaluateTrimConstraints(facts, constraints, now);
  const mapEvaluation = (item: TrimFinderResult['matches'][number]) => ({
    id: item.id,
    label: item.label,
    matches: item.matches,
    failures: item.failures.map((failure) => ({
      constraint: failure.constraint,
      actual: failure.actual
    }))
  });
  return {
    matches: result.matches.map(mapEvaluation),
    rejected: result.rejected.map(mapEvaluation),
    evaluated: result.evaluated,
    asOf: result.asOf
  };
}

export function reverseBudgetResponse(input: ReverseBudgetInput, now = new Date()): ReverseBudgetResultDto {
  const result = computeReverseBudget(input, now);
  const assumptions: ReverseBudgetInputDto = {
    monthlyPayment: result.assumptions.monthlyPayment,
    downPayment: result.assumptions.downPayment,
    annualRatePct: result.assumptions.annualRatePct,
    months: result.assumptions.months
  };
  return {
    maxPrice: result.maxPrice,
    principal: result.principal,
    low: result.low,
    high: result.high,
    assumptions,
    asOf: result.asOf
  };
}

export function trustDtoResponse(facts: DecisionVehicleFacts, now = new Date()): TrustExplanationDto {
  const trust = explainTrust(facts, now);
  return {
    level: trust.level,
    score: trust.score,
    criteria: trust.criteria.map((criterion) => ({
      key: criterion.key,
      status: criterion.status,
      weight: criterion.weight
    })),
    verifiedMedia: trust.verifiedMedia,
    totalMedia: trust.totalMedia,
    sourceName: trust.sourceName,
    sourceUrl: trust.sourceUrl,
    asOf: trust.asOf
  };
}

export function passportResponse(detail: VehicleDetail, facts: DecisionVehicleFacts, now = new Date()): EvidencePassportDto {
  const trust = explainTrust(facts, now);
  return {
    vehicleId: facts.id,
    label: facts.label,
    verificationStatus: detail.card.verificationStatus,
    verified: facts.verified,
    sourceName: facts.sourceName,
    sourceUrl: facts.sourceUrl,
    provenance: detail.provenance,
    verifiedMedia: facts.verifiedMedia,
    totalMedia: facts.totalMedia,
    trust: trustDtoResponse(facts, now),
    missing: evidenceMissing(trust),
    basis: 'catalog-provenance-and-media',
    asOf: trust.asOf
  };
}

function marketPulseMetadata(now: Date) {
  return {
    asOf: toIso(now),
    basis:
      'public-non-concept-listings-active-or-reference; price=verified-amount; listing-age=created-at',
    calculationVersion: 'market-pulse@1',
    source: 'commerce.listings+commerce.listing_prices+catalog.vehicles',
    minimumSample: 10,
    currency: 'USD'
  };
}

/** Default MSW fixture: every public listing group is below k=10, so no figure is shown. */
export function marketPulseInsufficientResponse(now = new Date()): MarketPulseDto {
  return {
    ...marketPulseMetadata(now),
    hasSufficientData: false,
    segments: [],
    missing: [
      'insufficient_data',
      'verified_price',
      'suppressed_small_samples',
      'weekly_change_history'
    ]
  };
}

/** Explicit sufficient fixture for tests; one segment keeps verified price missing. */
export function marketPulseSufficientResponse(now = new Date()): MarketPulseDto {
  const segments: MarketPulseSegmentDto[] = [
    {
      dimension: 'bodyType',
      key: 'SUV',
      sampleSize: 12,
      verifiedPriceSample: 12,
      medianPrice: 52_000,
      currency: 'USD',
      medianListingAgeDays: 14.5,
      listingAgeBasis: 'listing_created_at',
      weeklyChangePct: null,
      sparkline: [],
      priceBasis: 'verified_listing_price',
      missing: ['weekly_change_history']
    },
    {
      dimension: 'bodyType',
      key: 'Sedan',
      sampleSize: 11,
      verifiedPriceSample: 11,
      medianPrice: 38_500,
      currency: 'USD',
      medianListingAgeDays: 21.2,
      listingAgeBasis: 'listing_created_at',
      weeklyChangePct: null,
      sparkline: [],
      priceBasis: 'verified_listing_price',
      missing: ['weekly_change_history']
    },
    {
      dimension: 'fuelType',
      key: 'Petrol',
      sampleSize: 16,
      verifiedPriceSample: 16,
      medianPrice: 45_000,
      currency: 'USD',
      medianListingAgeDays: 17.3,
      listingAgeBasis: 'listing_created_at',
      weeklyChangePct: null,
      sparkline: [],
      priceBasis: 'verified_listing_price',
      missing: ['weekly_change_history']
    },
    {
      dimension: 'fuelType',
      key: 'Electric',
      sampleSize: 10,
      verifiedPriceSample: null,
      medianPrice: null,
      currency: 'USD',
      medianListingAgeDays: 9,
      listingAgeBasis: 'listing_created_at',
      weeklyChangePct: null,
      sparkline: [],
      priceBasis: 'verified_listing_price',
      missing: ['verified_price', 'weekly_change_history']
    }
  ];
  return {
    ...marketPulseMetadata(now),
    hasSufficientData: true,
    segments,
    missing: ['suppressed_small_samples', 'weekly_change_history']
  };
}

// Local alias kept for readability of the evaluator result type.
type TrimFinderResult = ReturnType<typeof evaluateTrimConstraints>;
