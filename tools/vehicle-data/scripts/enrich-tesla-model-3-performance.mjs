#!/usr/bin/env node
/** Enriches Tesla Model 3 Performance (#15). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'tesla-model-3-performance-2026').vehicle;

v.body_type = 'Performance Sports Sedan';
v.transmission = 'single-speed';
v.drivetrain = 'AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Dual electric motors' }; // official power not uniformly across markets
v.performance = v.performance ?? {};
v.performance.power_hp = null;
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = 2.9; // 0-60 ~2.9
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4721, width_mm: 1930, height_mm: 1430, wheelbase_mm: 2875 }); // width no mirrors
v.capacity = { seats: 5, doors: 4, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = v.efficiency.battery_kwh ?? null;
v.efficiency.range_km = Math.round(309 * 1.60934); // EPA ~309 mi reference; not guaranteed
v.features = [
  'Dual motors', 'AWD', 'Single-speed', 'Li-ion', 'EPA ~309 mi', 'AC + DC ~250kW (supported)', '15.4" central (reference)',
  'Rear display (equipped)', 'Sport seats', 'Performance suspension', 'Enhanced brakes', 'OTA', '360 cameras', 'Audio', 'Glass roof',
];
v.options = [];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/tesla-model-3-performance.json', `${JSON.stringify({
  vehicle_id: 'tesla-model-3-performance-2026', brand: 'Tesla', model: 'Model 3', trim: 'Performance', class: 'Performance Sports Sedan', doors: 4, seats: 5,
  powertrain: { type: 'electric', motors: 2, AWD: true, single_speed: true, official_power_uniform_all_markets: false },
  accel_0_60_mph_s: 2.9, battery: { type: 'Li-ion', EPA_range_mi_approx: 309, DC_max_kw_supported: 250, AC: true },
  dimensions_mm: { length: 4721, width: 1930, height_mm: 1430, wheelbase: 2875 }, width_no_mirrors: true,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', approx: [56000, 57000], type: 'reference', verified: false, tax_market_trim_affect_final: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car15 enriched');
