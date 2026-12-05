#!/usr/bin/env node
/** Enriches Jaguar F-PACE SVR (#22). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'jaguar-f-pace-svr-2026').vehicle;

v.body_type = 'Luxury performance SUV';
v.transmission = '8-speed automatic';
v.drivetrain = 'AWD';
v.fuel_type = 'Petrol';
v.engine = v.engine ?? {};
v.engine.description = '5.0L V8 supercharged';
v.engine.displacement_cc = 5000;
v.performance = v.performance ?? {};
v.performance.power_hp = 575; // ~567-575
v.performance.torque_nm = 700;
v.performance.acceleration_0_100_s = 3.8; // 0-60 ~3.8
v.performance.top_speed_kph = 286; // ~178 mph
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4747, width_mm: 1936, height_mm: 1664, wheelbase_mm: 2874 });
v.capacity = { seats: 5, doors: 5, cargo_l: null };
v.features = [
  '5.0L V8 supercharged', '8-speed automatic', 'AWD', 'Adaptive Dynamics', 'Performance suspension', 'Stability control',
  'Enhanced brakes', 'Dynamic mode', 'Performance seats', 'Windsor leather', 'Digital display', 'Pivi Pro', 'Meridian',
  'SVR steering', 'Heated + ventilated seats (equipped)', 'Panoramic roof', '360 camera', 'Driver assistance',
];
v.options = ['575 Edition'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';
v.provenance.notes = `${v.provenance.notes ?? ''} | historical reference; check new/current availability; used depends`.trim();

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/jaguar-f-pace-svr.json', `${JSON.stringify({
  vehicle_id: 'jaguar-f-pace-svr-2026', brand: 'Jaguar', model: 'F-PACE SVR', variants: ['SVR', '575 Edition'], class: 'Luxury performance SUV', doors: 5, seats: 5,
  engine: { type: '5.0L V8 supercharged', displacement_cc: 5000 }, power_hp: [567, 575], torque_nm: 700, transmission: '8-speed automatic', drivetrain: 'AWD',
  accel_0_60_mph_s: 3.8, top_speed_kph: 286, top_speed_mph: 178, dimensions_mm: { length: 4747, width: 1936, height: 1664, wheelbase: 2874 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', historical_approx: [92000, 96000], type: 'reference', verified: false, check_new_availability: true, used_depends: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car22 enriched');
