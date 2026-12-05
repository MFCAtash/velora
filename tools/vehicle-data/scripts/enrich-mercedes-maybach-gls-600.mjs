#!/usr/bin/env node
/** Enriches Mercedes-Maybach GLS 600 (#10). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'mercedes-maybach-gls-600-2026').vehicle;

v.body_type = 'Ultra-luxury SUV';
v.transmission = '9G-TRONIC';
v.drivetrain = '4MATIC';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '4.0L V8 Twin-Turbo + 48V mild hybrid';
v.engine.displacement_cc = 4000;
v.performance = v.performance ?? {};
v.performance.power_hp = 550;
v.performance.torque_nm = 770;
v.performance.acceleration_0_100_s = 4.6; // 0-60 ~4.6
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5200, width_mm: 2030, height_mm: 1840, wheelbase_mm: 3135 });
v.capacity = { seats: 5, doors: 5, cargo_l: null }; // 4 or 5 seats
v.features = [
  '4.0L V8 Twin-Turbo + 48V', '9G-TRONIC', '4MATIC', 'Executive seats', 'Electric rear adjustment', 'Heated + ventilated seats',
  'Massage (equipped)', 'Folding tables (selected)', 'Custom fridge (some orders)', 'Burmester', 'Rear displays', 'Custom leather',
  'Wood/metal trim', 'Multi-zone climate', 'Air suspension', 'E-ACTIVE BODY CONTROL (package)', '360 camera', 'Driver assistance',
  'Emergency braking', 'Adaptive cruise', 'Stability control', '4 or 5 seats',
];
v.options = ['5-seat', 'E-ACTIVE BODY CONTROL', 'Custom/fridge', 'Massage'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/mercedes-maybach-gls-600.json', `${JSON.stringify({
  vehicle_id: 'mercedes-maybach-gls-600-2026', brand: 'Mercedes-Benz', division: 'Maybach', marketed_as: 'Mercedes-Maybach',
  model: 'GLS 600', chassis: 'X167', class: 'Ultra-luxury SUV', model_year: '2026', doors: 5, seats: [4, 5],
  engine: { type: '4.0L V8 Twin-Turbo + 48V', displacement_cc: 4000 }, power_hp: 550, torque_nm: 770, transmission: '9G-TRONIC', drivetrain: '4MATIC', accel_0_60_mph_s: 4.6,
  dimensions_mm: { length: 5200, width: 2030, height: 1840, wheelbase: 3135 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', msrp_approx: 180000, type: 'reference', verified: false, custom_equipped_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car10 enriched');
