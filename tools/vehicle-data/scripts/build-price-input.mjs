#!/usr/bin/env node
/** Builds a CSV template to collect exact USD prices (Base + Market + Estimated-Landed + costs + FX + source). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SRC = path.join(ROOT, 'dist', 'normalized', 'vehicles.json');
const OUT = path.join(ROOT, 'data', 'listings', 'price-input.template.csv');

const vehicles = JSON.parse(await readFile(SRC, 'utf8')).map((d) => d.vehicle ?? d);
const hdr = ['vehicle_id', 'brand', 'model', 'trim', 'model_year', 'variant', 'reference_base_usd',
  'base_usd', 'market_usd', 'estimated_landed_usd', 'destination_country', 'tax_usd', 'shipping_usd',
  'duty_usd', 'delivery_usd', 'registration_usd', 'fx_rate', 'fx_from', 'fx_to', 'fx_date',
  'price_source', 'price_updated_at', 'is_estimated', 'sellable', 'verified_by', 'notes'];
const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const rows = vehicles.map((x) => [
  x.vehicle_id, x.brand.name, x.model.name, x.trim?.name ?? '', x.model_year, '', x.market?.base_price ?? '',
  '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', x.provenance?.notes ?? '',
].map(esc).join(','));
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, `${hdr.map(esc).join(',')}\n${rows.join('\n')}\n`, 'utf8');
console.log(`price template rows=${rows.length}`);
