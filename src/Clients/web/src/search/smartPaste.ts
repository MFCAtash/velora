import {
  BRAND_KEYWORDS,
  EXPLICIT_SPECS_PATTERN,
  FUEL_PATTERNS,
  MILEAGE_PATTERNS,
  MODEL_KEYWORDS,
  POWER_PATTERNS,
  YEAR_PATTERNS,
  type BrandKeywords
} from '../i18n/searchKeywords';
import { normalizeSearchText } from './searchText';

/**
 * Explicit Smart Paste detection for the command palette (D2). It runs only on
 * a user-triggered paste event (never reads the clipboard in the background)
 * and never calls an external service. VIN structure/checksum validation and
 * lightweight spec extraction are purely local.
 */

export interface VinCheck {
  kind: 'vin';
  /** Cleaned uppercase candidate (spaces/hyphens removed). */
  vin: string;
  lengthOk: boolean;
  charsOk: boolean;
  /** Structure is valid (length + allowed characters). */
  valid: boolean;
  checksum: 'ok' | 'warn' | 'unknown';
}

export interface DetectedSpecs {
  kind: 'specs';
  brand?: string;
  brandSlug?: string;
  model?: string;
  year?: number;
  powerHp?: number;
  mileageKm?: number;
  fuel?: string;
  /** True when the text explicitly looked like specs but nothing reliable was found. */
  none: boolean;
}

export type SmartPasteResult = VinCheck | DetectedSpecs;

const VIN_LENGTH = 17;
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

const VIN_VALUES: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
  J: 1,
  K: 2,
  L: 3,
  M: 4,
  N: 5,
  P: 7,
  R: 9,
  S: 2,
  T: 3,
  U: 4,
  V: 5,
  W: 6,
  X: 7,
  Y: 8,
  Z: 9
};

/** North American VIN check digit (position 9); returns true when it matches. */
export function vinChecksumMatches(vin: string): boolean {
  if (vin.length !== VIN_LENGTH) return false;
  let sum = 0;
  for (let index = 0; index < VIN_LENGTH; index += 1) {
    const char = vin[index] ?? '';
    const value = /[0-9]/.test(char) ? Number(char) : VIN_VALUES[char];
    if (value == null) return false;
    sum += value * (VIN_WEIGHTS[index] ?? 0);
  }
  const remainder = sum % 11;
  const expected = remainder === 10 ? 'X' : String(remainder);
  return vin[8] === expected;
}

function extractVinCandidate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const prefixed = /^vin(?:\s*[:#-])?\s*(.+)$/i.exec(trimmed);
  if (prefixed) {
    const value = (prefixed[1] ?? '').replace(/[\s-]+/g, '');
    return value && /^[A-Za-z0-9]+$/.test(value) ? value.toUpperCase() : null;
  }

  // VINs are pasted as a single token; whitespace text is handled as specs instead.
  if (/\s/.test(trimmed)) return null;
  const cleaned = trimmed.replace(/-/g, '');
  if (!/^[A-Za-z0-9]+$/.test(cleaned)) return null;
  if (cleaned.length === VIN_LENGTH) return cleaned.toUpperCase();

  // Conservative VIN-shaped candidate for clear length errors: mixed uppercase letters
  // and digits, 11–20 characters. Ordinary words and model-year text do not qualify.
  if (
    cleaned.length >= 11 &&
    cleaned.length <= 20 &&
    /\d/.test(cleaned) &&
    /[A-Z]/.test(cleaned) &&
    /[A-Za-z]/.test(cleaned)
  ) {
    return cleaned.toUpperCase();
  }
  return null;
}

export function validateVin(candidate: string): VinCheck {
  const vin = candidate.toUpperCase();
  const lengthOk = vin.length === VIN_LENGTH;
  const charsOk = /^[A-Z0-9]+$/.test(vin) && !/[IOQ]/.test(vin);
  const valid = lengthOk && charsOk;
  return {
    kind: 'vin',
    vin,
    lengthOk,
    charsOk,
    valid,
    checksum: valid ? (vinChecksumMatches(vin) ? 'ok' : 'warn') : 'unknown'
  };
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const needle = normalizeSearchText(phrase);
  if (!needle) return false;
  const padded = ` ${haystack} `;
  return padded.includes(` ${needle} `) || (needle.length >= 4 && haystack.includes(needle));
}

function detectBrand(normalized: string): BrandKeywords | undefined {
  let best: { entry: BrandKeywords; length: number } | undefined;
  for (const entry of BRAND_KEYWORDS) {
    for (const alias of entry.aliases) {
      if (!containsPhrase(normalized, alias)) continue;
      const length = normalizeSearchText(alias).length;
      if (!best || length > best.length) best = { entry, length };
    }
  }
  return best?.entry;
}

function detectModel(normalized: string, brandSlug: string | undefined): string | undefined {
  let best: { model: string; length: number } | undefined;
  for (const entry of MODEL_KEYWORDS) {
    if (brandSlug && entry.brandSlug !== brandSlug) continue;
    if (!containsPhrase(normalized, entry.model)) continue;
    const length = normalizeSearchText(entry.model).length;
    if (!best || length > best.length) best = { model: entry.model, length };
  }
  return best?.model;
}

function parseNumber(value: string): number | undefined {
  const digits = value.replace(/[,\s.]/g, '');
  if (!/^\d+$/.test(digits)) return undefined;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function detectYear(normalized: string): number | undefined {
  for (const pattern of YEAR_PATTERNS) {
    const match = pattern.exec(normalized);
    if (match?.[1]) return Number(match[1]);
  }
  return undefined;
}

function detectPower(normalized: string): number | undefined {
  for (const pattern of POWER_PATTERNS) {
    const match = pattern.exec(normalized);
    if (!match?.[1]) continue;
    const value = Number(match[1]);
    if (value >= 20 && value <= 2000) return value;
  }
  return undefined;
}

function detectMileage(normalized: string): number | undefined {
  for (const pattern of MILEAGE_PATTERNS) {
    const match = pattern.exec(normalized);
    if (!match?.[1]) continue;
    const value = parseNumber(match[1]);
    if (value != null && value >= 0 && value <= 2_000_000) return value;
  }
  return undefined;
}

function detectFuel(normalized: string): string | undefined {
  if (FUEL_PATTERNS.plugInHybrid.test(normalized)) return 'Plug-in Hybrid';
  if (FUEL_PATTERNS.hybrid.test(normalized)) return 'Hybrid';
  if (FUEL_PATTERNS.electric.test(normalized)) return 'Electric';
  if (FUEL_PATTERNS.diesel.test(normalized)) return 'Diesel';
  if (FUEL_PATTERNS.petrol.test(normalized)) return 'Petrol';
  return undefined;
}

function detectSpecs(raw: string): DetectedSpecs | null {
  const normalized = normalizeSearchText(raw);
  if (!normalized) return null;

  const brand = detectBrand(normalized);
  const model = detectModel(normalized, brand?.slug);
  const year = detectYear(normalized);
  const powerHp = detectPower(normalized);
  const mileageKm = detectMileage(normalized);
  const fuel = detectFuel(normalized);
  const hasAnyField = Boolean(brand || model || year || powerHp != null || mileageKm != null || fuel);

  if (!hasAnyField) {
    return EXPLICIT_SPECS_PATTERN.test(normalized) ? { kind: 'specs', none: true } : null;
  }

  const result: DetectedSpecs = { kind: 'specs', none: false };
  if (brand) {
    result.brand = brand.name;
    result.brandSlug = brand.slug;
  }
  if (model) result.model = model;
  if (year != null) result.year = year;
  if (powerHp != null) result.powerHp = powerHp;
  if (mileageKm != null) result.mileageKm = mileageKm;
  if (fuel) result.fuel = fuel;
  return result;
}

/** Detects VIN or specs only from explicit pasted text; returns null for ordinary queries. */
export function detectSmartPaste(raw: string): SmartPasteResult | null {
  if (!raw.trim()) return null;
  const vinCandidate = extractVinCandidate(raw);
  if (vinCandidate) return validateVin(vinCandidate);
  return detectSpecs(raw);
}

/** Builds the localized-filter URL query for applying detected specs in catalog search. */
export function specsSearchParams(specs: DetectedSpecs, raw: string): string {
  const params = new URLSearchParams();
  if (specs.brandSlug) params.set('brand', specs.brandSlug);
  // Fuel is part of the catalog search document (brand/model/year/fuel/body), so it is
  // applied as a search token instead of an exact `fuelType` facet that may use a
  // different display casing ("Petrol / Hybrid" versus a visitor's "hybrid").
  const searchParts = [
    specs.model,
    specs.year != null ? String(specs.year) : '',
    specs.fuel
  ].filter(Boolean);
  if (searchParts.length > 0) params.set('search', searchParts.join(' '));
  else if (!specs.brandSlug) params.set('search', raw.trim());
  return params.toString();
}
