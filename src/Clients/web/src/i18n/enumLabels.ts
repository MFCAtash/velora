import type { MessageKey } from './messages';

/**
 * Raw backend enum values that have a catalogue label. Values that are not listed
 * (e.g. free-form gearbox names) are shown unchanged: the UI never invents a meaning.
 */
const enumKeys: Record<string, MessageKey> = {
  InStock: 'compare.value.inStock',
  OutOfStock: 'compare.value.outOfStock',
  PreOrder: 'compare.value.preOrder',
  ComingSoon: 'compare.value.comingSoon',
  Verified: 'compare.value.verified',
  Unverified: 'compare.value.unverified',
  Sedan: 'compare.value.sedan',
  SUV: 'compare.value.suv',
  Coupe: 'compare.value.coupe',
  Hatchback: 'compare.value.hatchback',
  Convertible: 'compare.value.convertible',
  Crossover: 'compare.value.crossover',
  'Shooting Brake': 'compare.value.shootingBrake',
  Petrol: 'compare.value.petrol',
  Diesel: 'compare.value.diesel',
  Hybrid: 'compare.value.hybrid',
  Electric: 'compare.value.electric',
  EREV: 'compare.value.erev',
  'Petrol / Hybrid': 'compare.value.petrolHybrid',
  'Plug-in Hybrid': 'compare.value.plugInHybrid',
  Automatic: 'compare.value.automatic',
  Manual: 'compare.value.manual',
  AWD: 'compare.value.awd',
  RWD: 'compare.value.rwd',
  FWD: 'compare.value.fwd',
  'FWD/AWD': 'compare.value.fwdAwd',
  'RWD/AWD': 'compare.value.rwdAwd',
};

/** Translates a known enum value (Persian/English per locale); unknown values stay raw. */
export function enumLabel(value: string | null | undefined, t: (key: MessageKey) => string): string | null {
  if (value == null || value.trim() === '') return null;
  const key = enumKeys[value];
  return key ? t(key) : value;
}
