#!/usr/bin/env node
/** Enriches Maserati MC20 Cielo (#20). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'maserati-mc20-cielo-2026').vehicle;

v.body_type = 'Luxury supersport convertible';
v.transmission = '8-speed dual-clutch';
v.drivetrain = 'RWD';
v.fuel_type = 'Petrol';
v.engine = v.engine ?? {};
v.engine.description = '3.0L V6 Nettuno Twin-Turbo';
v.engine.displacement_cc = 2992;
v.performance = v.performance ?? {};
v.performance.power_hp = 621;
v.performance.torque_nm = 730;
v.performance.acceleration_0_100_s = 2.9; // <2.9
v.performance.top_speed_kph = 320; // >320
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4669, width_mm: 1966, height_mm: 1224, wheelbase_mm: 2700 }); // width no mirrors
v.capacity = { seats: 2, doors: 2, cargo_l: 100 }; // front ~50 + rear ~100
v.features = [
  '3.0L V6 Nettuno Twin-Turbo', '8-speed dual-clutch', 'RWD', 'Carbon monocoque', 'Electrochromic glass roof',
  'Performance suspension', 'Sport brakes', 'Driving modes', 'Stability control', 'Central + driver displays',
  'Maserati Intelligent Assistant', 'Sonus Faber (package)', 'Sport seats', 'Smart connectivity', 'Camera + electric roof',
];
v.options = ['Sonus Faber'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/maserati-mc20-cielo.json', `${JSON.stringify({
  vehicle_id: 'maserati-mc20-cielo-2026', brand: 'Maserati', model: 'MC20 Cielo', class: 'Luxury supersport convertible', country: 'Italy', doors: 2, seats: 2,
  engine: { type: '3.0L V6 Nettuno Twin-Turbo', displacement_cc: 2992 }, power_hp: 621, torque_nm: 730, transmission: '8-speed dual-clutch', drivetrain: 'RWD',
  accel_0_100_s_lt: 2.9, top_speed_kph_gt: 320, dimensions_mm: { length: 4669, width: 1966, height: 1224, wheelbase: 2700 }, width_no_mirrors: true, cargo_front_l: 50, cargo_rear_l: 100,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', approx: [250000, 270000], type: 'reference', verified: false, order_and_equipment_affect: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car20 enriched');
