#!/usr/bin/env node
/** Enriches Porsche 911 GT3 RS (#17). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'porsche-911-gt3-rs-2026').vehicle;

v.body_type = 'Track-focused sports car'; // 992; 2 doors; 2 seats
v.transmission = '7-speed PDK';
v.drivetrain = 'RWD';
v.fuel_type = 'Petrol';
v.engine = v.engine ?? {};
v.engine.description = '4.0L flat-6 naturally aspirated';
v.engine.displacement_cc = 4000;
v.performance = v.performance ?? {};
v.performance.power_hp = 518;
v.performance.torque_nm = 465;
v.performance.acceleration_0_100_s = 3.2; // 0-60 ~3.0-3.2
v.performance.top_speed_kph = 296;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4572, width_mm: 1900, height_mm: 1322, wheelbase_mm: 2457 });
v.capacity = { seats: 2, doors: 2, cargo_l: null };
v.features = [
  '4.0L flat-6 NA', '7-speed PDK', 'RWD', 'Active aero', 'Large rear wing', 'DRS', 'Track suspension', 'Performance brakes',
  'Locking rear diff', 'Lightweight wheels', 'Performance tires', 'Bucket seats', 'Driver-centric cabin', 'Performance display',
  'Sport steering', 'Porsche Stability Management', 'Driving modes', 'Carbon-fiber/Clubsport (market)',
];
v.options = ['Carbon-fiber', 'Clubsport'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/porsche-911-gt3-rs.json', `${JSON.stringify({
  vehicle_id: 'porsche-911-gt3-rs-2026', brand: 'Porsche', model: '911 GT3 RS', chassis: '992', class: 'Track-focused sports', doors: 2, seats: 2,
  engine: { type: '4.0L flat-6 naturally aspirated', displacement_cc: 4000 }, power_hp: 518, torque_nm: 465, transmission: '7-speed PDK', drivetrain: 'RWD',
  accel_0_60_mph_s: [3.0, 3.2], top_speed_kph: 296, dimensions_mm: { length: 4572, width: 1900, height: 1322, wheelbase: 2457 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', base_approx: [241000, 250000], type: 'reference', verified: false, market_and_custom_can_be_higher: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car17 enriched');
