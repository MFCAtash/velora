#!/usr/bin/env node
/** Builds draft sale listings (one per vehicle) honestly: reference price, no verification, no images. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SRC = path.join(ROOT, 'dist', 'normalized', 'vehicles.json');
const OUT_DIR = path.join(ROOT, 'data', 'listings');

const docs = JSON.parse(await readFile(SRC, 'utf8'));
const vehicles = docs.map((d) => d.vehicle ?? d);

const listings = vehicles.map((v) => ({
  listing_id: `lst_${v.vehicle_id}`,
  vehicle_id: v.vehicle_id,
  listing_type: 'sale',
  status: 'draft', // -> 'active' only after verification + image mapping + legal + user-confirmed USD price
  markets: ['US', 'EU'],
  currency: 'USD',
  price: {
    amount: v.market?.base_price ?? null, // reference transcribed; NOT verified sale price
    type: 'reference',
    verified: false, // user will confirm exact USD price (question-answering); commercial-license check not required by user
    base_price: v.market?.base_price ?? null,
    market_price: null,
    estimated_landed_price: null,
    final_price_usd: null, // filled after user provides exact USD
    source: v.market?.price_source ?? null,
    updated_at: null,
  },
  images: [], // mapping pending human review; model cannot view images
  image_mapping_status: 'unmapped',
  provenance: { verification_status: 'Unverified', source_name: v.provenance?.source_name ?? null },
}));

await mkdir(OUT_DIR, { recursive: true });
await writeFile(path.join(OUT_DIR, 'veloxia-30.listings.json'), `${JSON.stringify(listings, null, 2)}\n`, 'utf8');
console.log(`listings: ${listings.length} draft listings`);
