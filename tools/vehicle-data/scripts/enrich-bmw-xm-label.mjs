#!/usr/bin/env node
/** Enriches BMW XM Label (#5). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'bmw-xm-label-2026').vehicle;

v.body_type = 'Ultra-Performance Plug-in Hybrid SUV';
v.transmission = '8-speed M Steptronic';
v.drivetrain = 'M xDrive';
v.fuel_type = 'Plug-in Hybrid';
v.engine = v.engine ?? {};
v.engine.description = '4.4L V8 Twin-Turbo + electric motor (integrated with gearbox)';
v.engine.displacement_cc = 4395;
v.performance = v.performance ?? {};
v.performance.power_hp = 738; // combined
v.performance.torque_nm = 1000; // combined
v.performance.acceleration_0_100_s = 3.6; // 0-60 ~3.6
v.performance.top_speed_kph = 250; // +290 with package
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5110, width_mm: 2005, height_mm: 1755, wheelbase_mm: 3105 });
v.capacity = { seats: 5, doors: 5, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = v.efficiency.battery_kwh ?? null;
v.features = [
  'Plug-in Hybrid', '4.4L V8 Twin-Turbo + electric', 'Integrated electric motor', 'M Steptronic 8-speed', 'M xDrive',
  'External charge', 'AC charging', 'Limited urban EV range', 'XM-specific cabin', 'Curved Display', 'iDrive',
  'Luxury seats', 'Premium audio', '3D roof interior', 'M suspension', 'Performance brakes', '360 camera',
  'Driver assistance', 'Hybrid/electric driving settings',
];
v.options = ['Driving package (+290 km/h)'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/bmw-xm-label.json', `${JSON.stringify({
  vehicle_id: 'bmw-xm-label-2026', brand: 'BMW', model: 'XM Label', class: 'Ultra-Performance Plug-in Hybrid SUV',
  model_year: '2025-2026', doors: 5, seats: 5,
  powertrain: { type: 'Plug-in Hybrid', engine: '4.4L V8 Twin-Turbo', electric: 'integrated', combined_hp: 738, combined_nm: 1000, transmission: '8-speed M Steptronic', drivetrain: 'M xDrive' },
  acceleration_0_60_mph_s: 3.6, top_speed_kph: { standard: 250, with_package: 290 },
  battery: { type: 'Li-ion', external_charge: true, ac_charge: true, ev_range: 'limited urban', combined_consumption_depends_on_charge: true },
  dimensions_mm: { length: 5110, width: 2005, height: 1755, wheelbase: 3105 }, seats: 5,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', base_approx: 159600, type: 'reference', verified: false, final_higher_with_options_and_delivery: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car5 enriched');
