import type { VehicleDetail } from '../api/catalog';
import { specNumber } from '../api/specs';

/**
 * The catalogue facts the decision tools are allowed to read. Mirrors the backend
 * `DecisionVehicleFacts` projection so a locally computed result matches the API:
 * nothing is guessed, missing values stay `null` and are reported by the calculators.
 */
export interface DecisionVehicleFacts {
  id: string;
  label: string;
  price: number | null;
  currency: string;
  powerHp: number | null;
  acceleration: number | null;
  weightKg: number | null;
  lengthMm: number | null;
  seats: number | null;
  consumption: number | null;
  fuelType: string;
  verified: boolean;
  sourceName: string | null;
  sourceUrl: string | null;
  verifiedMedia: number;
  totalMedia: number;
}

function positive(value: number | null): number | null {
  return value != null && value > 0 ? value : null;
}

function readString(record: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = record?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/** Projects a vehicle detail into decision facts using only recorded catalogue values. */
export function factsFromDetail(detail: VehicleDetail): DecisionVehicleFacts {
  const { card, provenance } = detail;
  const fuelType = card.fuelType ?? '';
  const electric = fuelType.trim().toLowerCase() === 'electric';
  const consumption = electric
    ? specNumber(detail, 'efficiency.consumption_kwh_100km')
    : specNumber(detail, 'efficiency.consumption_l_100km');
  const power = typeof card.powerHp === 'number' && card.powerHp > 0
    ? card.powerHp
    : specNumber(detail, 'performance.power_hp');
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const raw of [card.brandName, card.modelName, card.trimName]) {
    const part = raw?.trim();
    if (!part) continue;
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(part);
  }
  const media = detail.media ?? [];
  const price = typeof card.price?.amount === 'number' && card.price.amount > 0 ? card.price.amount : null;
  const currency = card.price?.currency?.trim() ? card.price.currency.trim() : 'USD';

  return {
    id: card.id,
    label: parts.join(' '),
    price,
    currency,
    powerHp: positive(power ?? null),
    acceleration: positive(specNumber(detail, 'performance.acceleration_0_100_s')),
    weightKg: positive(specNumber(detail, 'dimensions.weight_kg')),
    lengthMm: positive(specNumber(detail, 'dimensions.length_mm')),
    seats: positive(specNumber(detail, 'capacity.seats')),
    consumption: positive(consumption),
    fuelType,
    verified: (card.verificationStatus ?? '').toLowerCase() === 'verified',
    sourceName: readString(provenance, 'source_name'),
    sourceUrl: readString(provenance, 'source_url'),
    verifiedMedia: media.filter((item) => item.verified === true).length,
    totalMedia: media.length
  };
}
