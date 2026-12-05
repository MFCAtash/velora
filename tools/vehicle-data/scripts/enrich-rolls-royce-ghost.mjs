#!/usr/bin/env node
/** Enriches Rolls-Royce Ghost Series II (#13). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'rolls-royce-ghost-series-ii-2026').vehicle;

v.body_type = 'Ultra-luxury Sedan';
v.transmission = '8-speed automatic';
v.drivetrain = 'AWD';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '6.75L V12 Twin-Turbo';
v.engine.displacement_cc = 6749;
v.performance = v.performance ?? {};
v.performance.power_hp = 563;
v.performance.torque_nm = 850;
v.performance.acceleration_0_100_s = 4.8; // 0-60 ~4.8
v.performance.top_speed_kph = 250;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5545, width_mm: 2000, height_mm: 1570, wheelbase_mm: 3295 });
v.capacity = { seats: 5, doors: 4, cargo_l: null };
v.features = [
  '6.75L V12 Twin-Turbo', '8-speed automatic', 'AWD', 'Handbuilt cabin', 'Natural leather', 'Wood + metal', 'Planar suspension',
  'Premium audio', 'Starlight (order)', 'Luxury rear', 'Multi-zone climate', 'Bespoke', 'Driver assistance', 'Camera + parking sensors',
];
v.options = ['Starlight roof', 'Black Badge', 'Bespoke', 'Special orders'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/rolls-royce-ghost-series-ii.json', `${JSON.stringify({
  vehicle_id: 'rolls-royce-ghost-series-ii-2026', brand: 'Rolls-Royce', model: 'Ghost Series II', class: 'Ultra-luxury Sedan', model_year: '2025-2026', doors: 4, seats: 5,
  engine: { type: '6.75L V12 Twin-Turbo', displacement_cc: 6749 }, power_hp: 563, torque_nm: 850, transmission: '8-speed automatic', drivetrain: 'AWD',
  accel_0_60_mph_s: 4.8, top_speed_kph: 250, dimensions_mm: { length: 5545, width: 2000, height: 1570, wheelbase: 3295 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', approx: [350000, 400000], type: 'reference', verified: false, Black_Badge_and_special_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car13 enriched');
