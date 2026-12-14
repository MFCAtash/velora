/**
 * Vehicles whose published photos can be presented as a spin sequence today.
 *
 * The catalogue carries no turntable/rotation metadata (only per-image `angle`), so this is an
 * explicit, documented list rather than a guess. It exists so the 360° viewer can ship today and
 * be swapped for real rotation metadata the moment the content pipeline provides it.
 */
export const ROTATION_VEHICLE_IDS = new Set<string>(['porsche-911-gt3-rs-2026']);

export function hasRotationSet(vehicleId: string): boolean {
  return ROTATION_VEHICLE_IDS.has(vehicleId);
}
