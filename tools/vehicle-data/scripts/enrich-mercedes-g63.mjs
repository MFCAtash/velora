#!/usr/bin/env node
/** Enriches Mercedes-AMG G 63 (#7). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'mercedes-amg-g-63-2026').vehicle;

v.brand = { name: 'Mercedes-Benz', slug: 'mercedes-benz' };
v.body_type = 'Luxury Performance Off-road SUV';
v.transmission = '9-speed AMG SPEEDSHIFT';
v.drivetrain = 'AMG Performance 4MATIC';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '4.0L V8 Twin-Turbo + 48V mild hybrid';
v.engine.displacement_cc = 4000;
v.performance = v.performance ?? {};
v.performance.power_hp = 577;
v.performance.torque_nm = 850;
v.performance.acceleration_0_100_s = 4.2; // 0-60 ~4.2
v.performance.top_speed_kph = 220;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4873, width_mm: 1984, height_mm: 1966, wheelbase_mm: 2890 });
v.capacity = { seats: 5, doors: 5, cargo_l: 100 };
v.features = [
  '4.0L V8 Twin-Turbo + 48V', '9-speed AMG SPEEDSHIFT', 'AMG Performance 4MATIC', 'Three diff locks', 'AWD',
  'Off-road control', 'Low-range', 'Hill descent', 'Traction control', 'Independent front suspension', 'Rigid rear axle',
  'AMG cabin', 'Digital displays', 'MBUX', 'Electric seats', 'Heated seats', 'Burmester (package)', '360 camera',
  'Driver assistance', 'Ambient lighting', 'Multi-zone climate', 'AMG steering', 'Driving modes',
];
v.options = ['Burmester', 'Custom/private packages'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/mercedes-amg-g-63.json', `${JSON.stringify({
  vehicle_id: 'mercedes-amg-g-63-2026', brand: 'Mercedes-Benz', division: 'AMG', model: 'G 63', class: 'Luxury Performance Off-road SUV',
  model_year: '2025-2026', doors: 5, seats: 5,
  engine: { type: '4.0L V8 Twin-Turbo', displacement_cc: 4000, mild_hybrid_48v: true }, power_hp: 577, torque_nm: 850,
  transmission: '9-speed AMG SPEEDSHIFT', drivetrain: 'AMG Performance 4MATIC', accel_0_60_mph_s: 4.2, top_speed_kph: 220,
  dimensions_mm: { length: 4873, width: 1984, height: 1966, wheelbase: 2890 }, cargo_l: 100,
  offroad: ['3 diff locks', 'off-road control', 'low-range', 'hill descent', 'traction control', 'independent front', 'rigid rear'],
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', msrp_approx: 198750, type: 'reference', verified: false, custom_packages_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car7 enriched');
