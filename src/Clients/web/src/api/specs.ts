import type { VehicleDetail } from './catalog';

/** Reads a dotted path from a vehicle's free-form `specs` object without asserting a shape. */
export function specPath(detail: VehicleDetail, path: string): unknown {
  let current: unknown = detail.specs;
  for (const segment of path.split('.')) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

/** Numeric spec or `null` when the catalogue has no usable value (never a guess). */
export function specNumber(detail: VehicleDetail, path: string): number | null {
  const raw = specPath(detail, path);
  const parsed = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}
