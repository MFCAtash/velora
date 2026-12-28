import type { DecisionVehicleFacts } from './facts';

/**
 * Five-year total-cost-of-ownership engine (F6A). Mirrors the backend
 * `DecisionCalculator.ComputeTco` formula exactly: every figure is reproducible from the
 * catalogue reference price plus caller-editable assumptions, and missing inputs stay
 * `null` instead of being replaced by a guess. Amounts are rounded to two decimals.
 */

export interface TcoAssumptions {
  annualKm: number;
  years: number;
  fuelPricePerLiter: number;
  electricityPricePerKwh: number;
  insuranceRatePct: number;
  maintenancePerYear: number;
  inspectionPerYear: number;
  resaleRatePct: number;
  rangePct: number;
}

export const DEFAULT_TCO_ASSUMPTIONS: Readonly<TcoAssumptions> = Object.freeze({
  annualKm: 15_000,
  years: 5,
  fuelPricePerLiter: 1.1,
  electricityPricePerKwh: 0.35,
  insuranceRatePct: 1.2,
  maintenancePerYear: 900,
  inspectionPerYear: 250,
  resaleRatePct: 45,
  rangePct: 20
});

export type TcoBreakdownKey = 'depreciation' | 'energy' | 'insurance' | 'maintenance' | 'inspection';
export type TcoMissingKey = 'price' | 'energy';
export type TcoEnergyKind = 'electric' | 'fuel' | 'unknown';

export interface TcoBreakdownItem {
  key: TcoBreakdownKey;
  amount: number | null;
}

export interface TcoResult {
  vehicleId: string;
  currency: string;
  price: number | null;
  total: number | null;
  low: number | null;
  high: number | null;
  annual: number | null;
  perKm: number | null;
  energyKind: TcoEnergyKind;
  breakdown: TcoBreakdownItem[];
  missing: TcoMissingKey[];
  assumptions: TcoAssumptions;
  basis: string;
  asOf: string;
}

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

export function sanitizeTcoAssumptions(raw: TcoAssumptions): TcoAssumptions {
  return {
    annualKm: clamp(raw.annualKm, 0, 200_000),
    years: Math.round(clamp(raw.years, 1, 10)),
    fuelPricePerLiter: clamp(raw.fuelPricePerLiter, 0, 20),
    electricityPricePerKwh: clamp(raw.electricityPricePerKwh, 0, 5),
    insuranceRatePct: clamp(raw.insuranceRatePct, 0, 20),
    maintenancePerYear: clamp(raw.maintenancePerYear, 0, 50_000),
    inspectionPerYear: clamp(raw.inspectionPerYear, 0, 10_000),
    resaleRatePct: clamp(raw.resaleRatePct, 0, 100),
    rangePct: clamp(raw.rangePct, 0, 60)
  };
}

function roundMoney(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeTco(
  vehicle: DecisionVehicleFacts,
  rawAssumptions: TcoAssumptions = DEFAULT_TCO_ASSUMPTIONS,
  now: Date = new Date()
): TcoResult {
  const assumptions = sanitizeTcoAssumptions(rawAssumptions);
  const price = vehicle.price;
  const missing: TcoMissingKey[] = [];
  if (price == null) missing.push('price');

  const electric = vehicle.fuelType.trim().toLowerCase() === 'electric';
  const consumption = vehicle.consumption;
  const energyKind: TcoEnergyKind = consumption == null ? 'unknown' : electric ? 'electric' : 'fuel';
  if (consumption == null) missing.push('energy');

  const energyPrice = electric ? assumptions.electricityPricePerKwh : assumptions.fuelPricePerLiter;
  const energyPerYear =
    consumption == null ? null : (assumptions.annualKm / 100) * consumption * energyPrice;
  const energyTotal = energyPerYear == null ? null : energyPerYear * assumptions.years;
  const depreciation = price == null ? null : price * (1 - assumptions.resaleRatePct / 100);
  const insurance =
    price == null ? null : price * (assumptions.insuranceRatePct / 100) * assumptions.years;
  const maintenance = assumptions.maintenancePerYear * assumptions.years;
  const inspection = assumptions.inspectionPerYear * assumptions.years;

  const total =
    price == null
      ? null
      : (depreciation ?? 0) + (energyTotal ?? 0) + (insurance ?? 0) + maintenance + inspection;

  const factor = assumptions.rangePct / 100;
  const lowDepreciation =
    price == null
      ? null
      : price * (1 - Math.min(100, assumptions.resaleRatePct * (1 + factor)) / 100);
  const highDepreciation =
    price == null
      ? null
      : price * (1 - Math.max(0, assumptions.resaleRatePct * (1 - factor)) / 100);
  const lowEnergy = energyTotal == null ? null : energyTotal * (1 - factor);
  const highEnergy = energyTotal == null ? null : energyTotal * (1 + factor);
  const fixedCosts = maintenance + inspection;
  const low =
    price == null || insurance == null
      ? null
      : fixedCosts + (lowDepreciation ?? 0) + insurance + (lowEnergy ?? 0);
  const high =
    price == null || insurance == null
      ? null
      : fixedCosts + (highDepreciation ?? 0) + insurance + (highEnergy ?? 0);

  const breakdown: TcoBreakdownItem[] = [
    { key: 'depreciation', amount: roundMoney(depreciation) },
    { key: 'energy', amount: roundMoney(energyTotal) },
    { key: 'insurance', amount: roundMoney(insurance) },
    { key: 'maintenance', amount: roundMoney(maintenance) },
    { key: 'inspection', amount: roundMoney(inspection) }
  ];

  return {
    vehicleId: vehicle.id,
    currency: vehicle.currency,
    price,
    total: roundMoney(total),
    low: roundMoney(low),
    high: roundMoney(high),
    annual: total == null ? null : roundMoney(total / assumptions.years),
    perKm:
      total == null || assumptions.annualKm <= 0
        ? null
        : roundMoney(total / (assumptions.annualKm * assumptions.years)),
    energyKind,
    breakdown,
    missing,
    assumptions,
    basis: 'catalog-reference-price-and-caller-assumptions',
    asOf: now.toISOString()
  };
}
