#!/usr/bin/env node
/** Enriches Maserati GranTurismo Trofeo (#21). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'maserati-granturismo-trofeo-2026').vehicle;

v.body_type = 'Luxury grand touring coupe';
v.transmission = '8-speed ZF automatic';
v.drivetrain = 'Q4 AWD';
v.fuel_type = 'Petrol';
v.engine = v.engine ?? {};
v.engine.description = '3.0L V6 Nettuno Twin-Turbo';
v.engine.displacement_cc = 2992;
v.performance = v.performance ?? {};
v.performance.power_hp = 542;
v.performance.torque_nm = 650;
v.performance.acceleration_0_100_s = 3.5;
v.performance.top_speed_kph = 320;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4959, width_mm: 1957, height_mm: 1353, wheelbase_mm: 2929 });
v.capacity = { seats: 4, doors: 2, cargo_l: null };
v.features = [
  '3.0L V6 Nettuno Twin-Turbo', '8-speed ZF automatic', 'Q4 AWD', 'Leather cabin', 'Central + driver displays',
  'Maserati Intelligent Assistant', 'Sonus Faber', 'Electronic suspension', 'Electronic LSD', 'GT/Sport/Corsa modes',
  'Heated seats', 'Driver assistance',
];
v.options = [];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/maserati-granturismo-trofeo.json', `${JSON.stringify({
  vehicle_id: 'maserati-granturismo-trofeo-2026', brand: 'Maserati', model: 'GranTurismo Trofeo', class: 'Luxury grand touring coupe', doors: 2, seats: 4,
  engine: { type: '3.0L V6 Nettuno Twin-Turbo', displacement_cc: 2992 }, power_hp: 542, torque_nm: 650, transmission: '8-speed ZF automatic', drivetrain: 'Q4 AWD',
  accel_0_100_s: 3.5, top_speed_kph: 320, dimensions_mm: { length: 4959, width: 1957, height: 1353, wheelbase: 2929 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', base_approx: 185000, model_year: 2026, type: 'reference', verified: false, options_and_order_affect: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car21 enriched');
