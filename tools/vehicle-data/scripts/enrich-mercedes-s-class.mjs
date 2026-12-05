#!/usr/bin/env node
/** Enriches Mercedes-Benz S-Class (#9). Honest (not verified). S 500 + S 580 separate; AMG/Maybach separate. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'mercedes-s-class-2026').vehicle;

v.brand = { name: 'Mercedes-Benz', slug: 'mercedes-benz' };
v.model = { name: 'S-Class', slug: 's-class' };
v.body_type = 'Full-size Luxury Sedan';
v.transmission = '9G-TRONIC';
v.drivetrain = '4MATIC'; // S 500 US 4MATIC; S 580 4MATIC
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = 'S 500: 3.0L inline-6 turbo + 48V | S 580: 4.0L V8 Twin-Turbo + 48V';
delete v.engine.displacement_cc; // varies per variant; omit
v.performance = v.performance ?? {};
v.performance.power_hp = 442; // S 500; S 580 = 496
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = 4.5; // S 500 0-60 ~4.5
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5180, width_mm: 1954, height_mm: 1503, wheelbase_mm: 3106 });
v.capacity = { seats: 5, doors: 4, cargo_l: 550 };
v.features = [
  'S 500 / S 580', '9G-TRONIC', '4MATIC', '48V mild hybrid', 'MBUX', 'OLED central', 'Driver digital', 'Head-Up Display',
  'Electric seats', 'Massage (equipped)', 'Heated + ventilated seats', 'Multi-zone climate', 'Ambient lighting', 'Burmester',
  'Panoramic roof (package)', 'Rear-occupant features', 'Active Distance Assist DISTRONIC', 'Active Steering Assist',
  'Active Brake Assist', 'Blind Spot Assist', 'Lane Keeping Assist', '360 camera', 'Auto-park', 'Advanced hazard detection',
];
v.options = ['Panoramic roof', 'Massage', 'Separate AMG', 'Separate Maybach'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/mercedes-s-class.json', `${JSON.stringify({
  vehicle_id: 'mercedes-s-class-2026', brand: 'Mercedes-Benz', model: 'S-Class', chassis: 'W223', class: 'Full-size Luxury Sedan',
  model_year: '2026', doors: 4, seats: 5, variants: ['S 500', 'S 580'], separate: ['AMG', 'Maybach'], transmission: '9G-TRONIC', drivetrain: '4MATIC',
  S_500: { engine: '3.0L inline-6 turbo + 48V', power_hp: 442, accel_0_60_mph_s: 4.5 },
  S_580: { engine: '4.0L V8 Twin-Turbo + 48V', power_hp: 496 },
  dimensions_mm: { length: 5180, width: 1954, height: 1503, wheelbase: 3106 }, cargo_l: 550,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', S_500_approx: 119550, S_580_approx: 130700, type: 'reference', verified: false, AMG_Maybach_separate: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car9 enriched');
