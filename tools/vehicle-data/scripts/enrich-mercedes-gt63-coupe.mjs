#!/usr/bin/env node
/** Enriches Mercedes-AMG GT 63 Coupe (#8). Honest (not verified). NOT 4-door. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'mercedes-amg-gt-63-coupe-2026').vehicle;

v.brand = { name: 'Mercedes-Benz', slug: 'mercedes-benz' };
v.model = { name: 'AMG GT 63 Coupe', slug: 'amg-gt-63-coupe' };
v.body_type = 'High-performance Luxury Coupe';
v.transmission = '9-speed AMG SPEEDSHIFT MCT';
v.drivetrain = 'AMG Performance 4MATIC+';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '4.0L V8 Twin-Turbo';
v.engine.displacement_cc = 4000;
v.performance = v.performance ?? {};
v.performance.power_hp = 577;
v.performance.torque_nm = 800;
v.performance.acceleration_0_100_s = 3.1; // 0-60 ~3.1
v.performance.top_speed_kph = null; // depends on trim/package
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4728, width_mm: 1984, height_mm: 1354, wheelbase_mm: 2700 });
v.capacity = { seats: 2, doors: 2, cargo_l: null };
v.features = [
  '4.0L V8 Twin-Turbo', '9-speed AMG SPEEDSHIFT MCT', 'AMG Performance 4MATIC+', 'AMG RIDE CONTROL',
  'Performance suspension', 'AMG brakes', 'Electronic diff', 'AWD', 'Active aero (package)', 'Digital display', 'MBUX',
  'AMG seats', 'AMG steering', 'Premium audio', 'Automatic climate', 'Rear camera + parking sensors', 'Driver assistance',
  'Smart phone connectivity', 'Ambient lighting', 'NOT 4-door',
];
v.options = ['Active aero', 'Special editions', 'Performance packages'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/mercedes-amg-gt-63-coupe.json', `${JSON.stringify({
  vehicle_id: 'mercedes-amg-gt-63-coupe-2026', brand: 'Mercedes-Benz', division: 'AMG', model: 'GT 63 Coupe', chassis: 'C294',
  class: 'High-performance Luxury Coupe', not: 'AMG GT 63 4-Door', model_year: '2025-2026', doors: 2, seats: 2,
  engine: { type: '4.0L V8 Twin-Turbo', displacement_cc: 4000 }, power_hp: 577, torque_nm: 800,
  transmission: '9-speed AMG SPEEDSHIFT MCT', drivetrain: 'AMG Performance 4MATIC+', accel_0_60_mph_s: 3.1, top_speed: 'trim/package',
  dimensions_mm: { length: 4728, width: 1984, height: 1354, wheelbase: 2700 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', base_approx: 181350, type: 'reference', verified: false, special_options_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car8 enriched');
