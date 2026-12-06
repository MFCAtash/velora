#!/usr/bin/env node
/**
 * Builds the price collection sheet.
 *
 * - `price-input.template.csv` is regenerated on every run (safe to share).
 * - `price-input.csv` is the working file and is only created when missing, so
 *   a human never loses typed prices by re-running the generator.
 *
 * Multi-variant vehicles (S 500/S 580, RWD/xDrive, Base/Premium/Performance,
 * Petrol/Hybrid, …) get one row per variant. Reference prices are never
 * invented: `referenceBaseUsd` comes from data/listings/variants.json and stays
 * blank when the source document only gave a combined figure.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { paths, readJson, writeJson } from './lib/files.mjs';
import { serializeCsv } from './lib/csv.mjs';

export const PRICE_HEADER = [
  'vehicle_id',
  'brand',
  'model',
  'trim',
  'model_year',
  'variant',
  'reference_base_usd',
  'currency',
  'base_usd',
  'market_usd',
  'estimated_landed_usd',
  'destination_country',
  'tax_usd',
  'shipping_usd',
  'duty_usd',
  'delivery_usd',
  'registration_usd',
  'fx_rate',
  'fx_from',
  'fx_to',
  'fx_date',
  'price_source',
  'price_updated_at',
  'is_estimated',
  'sellable',
  'verified_by',
  'notes',
];

const REFERENCE_NOTE =
  'Reference data transcribed from the supplied document; NOT verified against the official catalog. ' +
  'Base/Market/Estimated-Landed are separate fields; tax/shipping/duty/delivery/registration are optional but ' +
  'must all be present to derive an estimated landed price. Catalog has no price or listing per ADR-006.';

const seed = await readJson(paths.vehicles);
const variants = await readJson(paths.variants, { vehicles: {} });

const records = [];
for (const doc of seed) {
  const vehicle = doc.vehicle;
  const definitions = variants.vehicles?.[vehicle.vehicle_id] ?? [
    { variant: vehicle.trim?.name ?? '', referenceBaseUsd: vehicle.market?.base_price ?? null, notes: '' },
  ];

  for (const definition of definitions) {
    const notes = [REFERENCE_NOTE, definition.notes, vehicle.provenance?.notes]
      .filter(Boolean)
      .join(' | ');

    records.push({
      vehicle_id: vehicle.vehicle_id,
      brand: vehicle.brand.name,
      model: vehicle.model.name,
      trim: vehicle.trim?.name ?? '',
      model_year: vehicle.model_year,
      variant: definition.variant ?? '',
      reference_base_usd: definition.referenceBaseUsd ?? vehicle.market?.base_price ?? '',
      currency: 'USD',
      base_usd: '',
      market_usd: '',
      estimated_landed_usd: '',
      destination_country: '',
      tax_usd: '',
      shipping_usd: '',
      duty_usd: '',
      delivery_usd: '',
      registration_usd: '',
      fx_rate: '',
      fx_from: '',
      fx_to: '',
      fx_date: '',
      price_source: '',
      price_updated_at: '',
      is_estimated: '',
      sellable: '',
      verified_by: '',
      notes,
    });
  }
}

const csv = serializeCsv(PRICE_HEADER, records);
await writeFile(paths.priceTemplate, csv, 'utf8');

let workingFile = 'existing';
try {
  await readFile(paths.priceInput, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
  await writeFile(paths.priceInput, csv, 'utf8');
  workingFile = 'created';
}

const summary = {
  generatedAt: new Date().toISOString(),
  rows: records.length,
  vehicles: seed.length,
  multiVariantVehicles: Object.keys(variants.vehicles ?? {}).length,
  template: path.relative(paths.root, paths.priceTemplate),
  workingFile: path.relative(paths.root, paths.priceInput),
  workingFileAction: workingFile,
};
await writeJson(path.join(paths.listings, 'price-input.summary.json'), summary);

console.log(
  `price-input: ${records.length} rows (${seed.length} vehicles, ${summary.multiVariantVehicles} multi-variant)`
);
console.log(`price-input: template written; working file ${workingFile}`);
