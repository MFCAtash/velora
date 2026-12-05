#!/usr/bin/env node
/** Enriches Rolls-Royce Spectre (#12). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'rolls-royce-spectre-2026').vehicle;

v.body_type = 'Ultra-luxury Electric Coupe';
v.transmission = 'single-speed';
v.drivetrain = 'AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Dual electric motors' };
v.performance = v.performance ?? {};
v.performance.power_hp = 577;
v.performance.torque_nm = 900;
v.performance.acceleration_0_100_s = 4.5; // 0-60 ~4.5
v.performance.top_speed_kph = 250;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5453, width_mm: 2080, height_mm: 1560, wheelbase_mm: 3210 });
v.capacity = { seats: 4, doors: 2, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = 102; // usable per method; varies
v.efficiency.range_km = null; // EPA/version; actual varies
v.features = [
  'Dual electric motors', 'AWD', 'Handbuilt cabin', 'Starlight roof', 'Digital display', 'Premium audio', 'Electric seats',
  'Smart suspension', 'Silent cabin', 'Bespoke', 'Multi-zone climate', 'Driver assistance', 'Smart connectivity', 'AC + DC charging',
];
v.options = ['Bespoke'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/rolls-royce-spectre.json', `${JSON.stringify({
  vehicle_id: 'rolls-royce-spectre-2026', brand: 'Rolls-Royce', model: 'Spectre', class: 'Ultra-luxury Electric Coupe', model_year: '2025-2026', doors: 2, seats: 4,
  powertrain: { type: 'electric', motors: 2, AWD: true, power_hp: 577, torque_nm: 900, accel_0_60_mph_s: 4.5, top_speed_kph: 250 },
  battery: { type: 'Li-ion', usable_kwh: 102, per_method: true, AC: true, DC: true, EPA_range_version: true, actual_varies: ['speed', 'temp', 'wheels', 'style'] },
  dimensions_mm: { length: 5453, width: 2080, height: 1560, wheelbase: 3210 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', approx: [400000, 450000], type: 'reference', verified: false, Bespoke_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car12 enriched');
