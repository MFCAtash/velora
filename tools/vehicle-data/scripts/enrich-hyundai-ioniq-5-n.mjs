#!/usr/bin/env node
/** Enriches Hyundai IONIQ 5 N (#24). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'hyundai-ioniq-5-n-2026').vehicle;

v.body_type = 'Performance electric crossover';
v.transmission = 'single-speed';
v.drivetrain = 'HTRAC AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Dual permanent-magnet synchronous motors' };
v.performance = v.performance ?? {};
v.performance.power_hp = 601; // +N Grin Boost ~641
v.performance.torque_nm = 740; // +Boost ~770
v.performance.acceleration_0_100_s = 3.25; // 0-60 ~3.25
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4715, width_mm: 1940, height_mm: 1585, wheelbase_mm: 3000 });
v.capacity = { seats: 5, doors: 5, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = 84;
v.efficiency.range_km = null; // EPA ~221 mi reference; not km; see note
v.features = [
  'Dual permanent-magnet synchronous', 'HTRAC AWD', '601 hp + N Grin Boost ~641', '740 + ~770 Nm', 'Single-speed',
  '84 kWh', '800V', 'AC ~10.9kW', 'DC high-power', '10-80 ~18min ideal', 'N Grin Boost', 'N e-Shift', 'N Active Sound+',
  'Battery thermal', 'Performance brakes', 'N stability', 'Track mode', 'Digital + central', 'N seats', 'Navigation',
  'Apple CarPlay', 'Android Auto', 'Hyundai SmartSense', 'Climate', 'Camera + parking sensors',
];
v.options = [];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';
v.provenance.notes = `${v.provenance.notes ?? ''} | EPA ~221 mi (not km); charging 10-80 ~18min ideal; N Grin Boost ~641`.trim();

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/hyundai-ioniq-5-n.json', `${JSON.stringify({
  vehicle_id: 'hyundai-ioniq-5-n-2026', brand: 'Hyundai', model: 'IONIQ 5 N', class: 'Performance electric crossover', model_year: '2026', doors: 5, seats: 5,
  powertrain: { type: 'electric', motors: 'dual PMSM', AWD: 'HTRAC', power_hp: 601, power_hp_N_Grin_Boost: 641, torque_nm: 740, torque_nm_boost: 770, single_speed: true, accel_0_60_mph_s: 3.25 },
  battery: { kwh: 84, EPA_range_mi_approx: 221, note: 'not km', voltage_800V: true, AC_kw_approx: 10.9, DC_high_power: true, ten_to_80_min_approx: 18, ideal_compatible_charger: true },
  dimensions_mm: { length: 4715, width: 1940, height: 1585, wheelbase: 3000 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', msrp_approx: 59900, model_year: 2026, type: 'reference', verified: false },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car24 enriched');
