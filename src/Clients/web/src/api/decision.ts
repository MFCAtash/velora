import { api, type JsonElement } from './sdk';

/**
 * F6A decision-support API client. These DTOs mirror the Catalog endpoints in
 * `DecisionEndpoints.cs` / `DecisionCalculator.cs`; the server is the source of truth
 * for formulas, sanitising and as-of timestamps. Every figure is reproduced from
 * recorded catalogue facts plus explicit caller assumptions/weights.
 */
export interface TcoAssumptionsRequest {
  annualKm?: number;
  years?: number;
  fuelPricePerLiter?: number;
  electricityPricePerKwh?: number;
  insuranceRatePct?: number;
  maintenancePerYear?: number;
  inspectionPerYear?: number;
  resaleRatePct?: number;
  rangePct?: number;
}

export interface TcoEstimateRequest {
  vehicleId: string;
  assumptions?: TcoAssumptionsRequest;
}

export interface DecisionBreakdownDto {
  key: string;
  amount: number | null;
}

export interface DecisionAssumptionDto {
  key: string;
  value: number;
  source: string;
}

export interface TcoResultDto {
  vehicleId: string;
  currency: string;
  price: number | null;
  total: number | null;
  low: number | null;
  high: number | null;
  annual: number | null;
  perKm: number | null;
  energyKind: string;
  breakdown: DecisionBreakdownDto[];
  missing: string[];
  assumptions: DecisionAssumptionDto[];
  basis: string;
  asOf: string;
}

export interface DecisionWeightsDto {
  performance: number;
  value: number;
  efficiency: number;
  practicality: number;
  trust: number;
}

export interface DecisionWeightsRequest {
  performance?: number;
  value?: number;
  efficiency?: number;
  practicality?: number;
  trust?: number;
}

export interface DecisionVehicleSummaryDto {
  id: string;
  label: string;
  price: number | null;
  currency: string;
  powerHp: number | null;
  consumption: number | null;
  fuelType: string;
  seats: number | null;
  verified: boolean;
}

export interface WeightedScoreDto {
  id: string;
  score: number | null;
  coverage: number;
  criteria: Record<string, number | null>;
}

export interface HeadToHeadResultDto {
  scores: WeightedScoreDto[];
  winnerId: string | null;
  tie: boolean;
  weights: DecisionWeightsDto;
  asOf: string;
}

export interface ScatterPointDto {
  id: string;
  label: string;
  price: number;
  powerHp: number;
}

export interface ScatterResultDto {
  points: ScatterPointDto[];
  minPrice: number | null;
  maxPrice: number | null;
  minPower: number | null;
  maxPower: number | null;
  missingIds: string[];
}

export interface CompareSummaryDto {
  vehicles: DecisionVehicleSummaryDto[];
  headToHead: HeadToHeadResultDto;
  scatter: ScatterResultDto;
  asOf: string;
  basis: string;
}

export interface CompareSummaryRequest {
  vehicleIds: string[];
  weights?: DecisionWeightsRequest;
}

export interface TrimConstraintsRequest {
  maxPrice?: number | null;
  minSeats?: number | null;
  minPowerHp?: number | null;
  maxLengthMm?: number | null;
  fuel?: string | null;
}

export interface TrimFinderRequest {
  vehicleIds: string[];
  constraints: TrimConstraintsRequest;
}

export interface TrimFailureDto {
  constraint: string;
  actual: number | string | null;
}

export interface TrimEvaluationDto {
  id: string;
  label: string;
  matches: boolean;
  failures: TrimFailureDto[];
}

export interface TrimFinderResultDto {
  matches: TrimEvaluationDto[];
  rejected: TrimEvaluationDto[];
  evaluated: boolean;
  asOf: string;
}

export interface ReverseBudgetRequest {
  monthlyPayment: number;
  downPayment?: number;
  annualRatePct?: number;
  months?: number;
}

export interface ReverseBudgetInputDto {
  monthlyPayment: number;
  downPayment: number;
  annualRatePct: number;
  months: number;
}

export interface ReverseBudgetResultDto {
  maxPrice: number | null;
  principal: number | null;
  low: number | null;
  high: number | null;
  assumptions: ReverseBudgetInputDto;
  asOf: string;
}

export interface TrustCriterionDto {
  key: string;
  status: string;
  weight: number;
}

export interface TrustExplanationDto {
  level: string;
  score: number;
  criteria: TrustCriterionDto[];
  verifiedMedia: number;
  totalMedia: number;
  sourceName: string | null;
  sourceUrl: string | null;
  asOf: string;
}

export interface EvidencePassportDto {
  vehicleId: string;
  label: string;
  verificationStatus: string;
  verified: boolean;
  sourceName: string | null;
  sourceUrl: string | null;
  provenance: JsonElement;
  verifiedMedia: number;
  totalMedia: number;
  trust: TrustExplanationDto;
  missing: string[];
  basis: string;
  asOf: string;
}

export interface MarketPulseSegmentDto {
  dimension: string;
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
  missing: string[];
}

export interface MarketPulseDto {
  asOf: string;
  basis: string;
  calculationVersion: string;
  source: string;
  minimumSample: number;
  currency: string;
  hasSufficientData: boolean;
  segments: MarketPulseSegmentDto[];
  missing: string[];
}

export function estimateTco(
  request: TcoEstimateRequest,
  signal?: AbortSignal,
): Promise<TcoResultDto> {
  return api.postComputation<TcoResultDto>('/api/v1/catalog/tco/estimate', request, signal);
}

export function getCompareSummary(
  request: CompareSummaryRequest,
  signal?: AbortSignal,
): Promise<CompareSummaryDto> {
  return api.postComputation<CompareSummaryDto>('/api/v1/catalog/compare/summary', request, signal);
}

export function evaluateTrimFinder(
  request: TrimFinderRequest,
  signal?: AbortSignal,
): Promise<TrimFinderResultDto> {
  return api.postComputation<TrimFinderResultDto>('/api/v1/catalog/compare/trim-finder', request, signal);
}

export function computeReverseBudget(
  request: ReverseBudgetRequest,
  signal?: AbortSignal,
): Promise<ReverseBudgetResultDto> {
  return api.postComputation<ReverseBudgetResultDto>('/api/v1/catalog/compare/reverse-budget', request, signal);
}

export function getTrustSignals(
  vehicleId: string,
  signal?: AbortSignal,
): Promise<TrustExplanationDto> {
  return api.get<TrustExplanationDto>(
    `/api/v1/catalog/vehicles/${encodeURIComponent(vehicleId)}/trust-signals`,
    signal,
  );
}

export function getVehiclePassport(
  vehicleId: string,
  signal?: AbortSignal,
): Promise<EvidencePassportDto> {
  return api.get<EvidencePassportDto>(
    `/api/v1/catalog/vehicles/${encodeURIComponent(vehicleId)}/passport`,
    signal,
  );
}

export function getMarketPulse(signal?: AbortSignal): Promise<MarketPulseDto> {
  return api.get<MarketPulseDto>('/api/v1/catalog/market-pulse', signal);
}

/**
 * Staff aggregate view of the market pulse (ADR-037): same k>=10 non-identifying projection,
 * gated server-side by `Catalog:read` and the `decision.market-pulse` flag; never cached.
 */
export function getStaffMarketPulse(signal?: AbortSignal): Promise<MarketPulseDto> {
  return api.get<MarketPulseDto>('/api/v1/catalog/admin/market-pulse', signal);
}
