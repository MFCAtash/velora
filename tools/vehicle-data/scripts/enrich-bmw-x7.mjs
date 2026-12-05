#!/usr/bin/env node
/** Enriches BMW X7 (#6) incl. xDrive40i + M60i variants. Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'bmw-x7-2026').vehicle;

v.body_type = 'Full-size Luxury SUV';
v.transmission = '8-speed automatic';
v.drivetrain = 'xDrive AWD';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = 'xDrive40i: 3.0L inline-6 turbo | M60i: 4.4L V8 Twin-Turbo'; // variant-dependent
delete v.engine.displacement_cc; // varies per variant; omit (schema requires number if present)
v.performance = v.performance ?? {};
v.performance.power_hp = 375; // xDrive40i; M60i = 523
v.performance.torque_nm = 540; // xDrive40i; M60i = 750
v.performance.acceleration_0_100_s = null;
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5180, width_mm: 2000, height_mm: 1835, wheelbase_mm: 3105 });
v.capacity = { seats: 7, doors: 5, cargo_l: null }; // 6 or 7 seats; cargo varies with 3rd row
v.features = [
  '3-row luxury SUV', 'xDrive AWD', '8-speed automatic', 'Digital + central display', 'iDrive', 'Electric seats',
  'Heated/ventilated seats (equipped)', 'Panoramic roof', 'Multi-zone climate', 'Premium audio', '360 camera',
  'Auto-park', 'Driver assistance', 'Air suspension (equipped)', 'Electric rear trunk',
];
v.options = ['7-seat', 'Air suspension', 'Panoramic roof', 'Ventilated seats'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/bmw-x7.json', `${JSON.stringify({
  vehicle_id: 'bmw-x7-2026', brand: 'BMW', model: 'X7', class: 'Full-size Luxury SUV', model_year: '2025-2026',
  country: 'Germany', doors: 5, seats: [6, 7], seat_rows: 3, variants: ['xDrive40i', 'M60i'], transmission: '8-speed automatic', drivetrain: 'xDrive AWD',
  xDrive40i: { engine: '3.0L inline-6 turbo', displacement_cc: 3000, power_hp: 375, torque_nm: 540, accel_0_60_mph_s: 5.6 },
  M60i: { engine: '4.4L V8 Twin-Turbo', displacement_cc: 4395, power_hp: 523, torque_nm: 750, accel_0_60_mph_s: 4.5 },
  dimensions_mm: { length: 5180, width: 2000, height: 1835, wheelbase: 3105 }, seats_alt: 7, cargo_variable_with_third_row: true,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', xDrive40i_approx: [87000, 90000], M60i_approx: [115000, 120000], type: 'reference', verified: false, final_depends_on_trim_options: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car6 enriched');
