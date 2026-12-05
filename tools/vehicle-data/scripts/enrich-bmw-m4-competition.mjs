#!/usr/bin/env node
/** Enriches BMW M4 Competition (car #2) with full reference specs; honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const SPECS = 'data/specs/bmw-m4-competition.json';

const seed = JSON.parse(await readFile(SEED, 'utf8'));
const doc = seed.find((x) => x.vehicle.vehicle_id === 'bmw-m4-competition-2026');
const v = doc.vehicle;

v.body_type = 'High-performance Coupe';
v.transmission = '8-speed M Steptronic';
v.drivetrain = 'RWD or M xDrive'; // two variants: RWD + xDrive (separate listings)
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '3.0L TwinPower Turbo inline-6';
v.engine.displacement_cc = 2993;
v.performance = v.performance ?? {};
v.performance.power_hp = 503; // RWD; xDrive = 523 hp
v.performance.torque_nm = 650;
v.performance.acceleration_0_100_s = 3.9; // RWD 3.9; xDrive 3.5
v.performance.top_speed_kph = 250; // +290 km/h with driving package
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4794, width_mm: 1887, height_mm: 1393, wheelbase_mm: 2857 });
v.capacity = { seats: 4, doors: 2, cargo_l: 440 };

v.features = [
  '3.0L TwinPower Turbo inline-6', 'RWD or M xDrive', 'M Steptronic 8-speed', 'Active M Differential',
  'Adaptive M Suspension', 'M Compound brakes', 'Carbon-ceramic brakes (custom)', 'M Dynamic Mode',
  'Comfort/Sport/Sport Plus/M', 'BMW Curved Display', 'iDrive', 'M Sport seats', 'M steering wheel',
  'Heated seats (equipped)', 'Electric seats', 'Premium audio', 'Apple CarPlay', 'Android Auto (supported markets)',
  'Head-Up Display (package)', 'Automatic climate', 'Ambient lighting', 'Forward collision warning',
  'Automatic emergency braking', 'Lane departure warning', 'Blind-spot monitoring', 'Rear camera',
  'Parking sensors', 'Traction control', 'BMW driver assistance',
];
v.options = ['M xDrive', 'Carbon-ceramic brakes', 'Head-Up Display', 'Driving package (+290 km/h)'];
v.packages = ['M Sport', 'Driving package'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile(SPECS, `${JSON.stringify({
  vehicle_id: 'bmw-m4-competition-2026', brand: 'BMW', model: 'M4 Competition', class: 'High-performance Coupe',
  model_year: '2025-2026', country: 'Germany', doors: 2, seats: 4,
  variants: ['RWD', 'xDrive'], // separate listings
  engine: { type: '3.0L TwinPower Turbo inline-6', displacement_cc: 2993, fuel: 'petrol premium' },
  power_hp: { RWD: 503, xDrive: 523 }, torque_nm: 650, transmission: '8-speed M Steptronic',
  acceleration_0_100_s: { RWD: 3.9, xDrive: 3.5 }, acceleration_0_60_mph_s: { min: 3.4, max: 3.8 },
  top_speed_kph: { standard: 250, with_package: 290 },
  dimensions_mm: { length: 4794, width: 1887, height: 1393, wheelbase: 2857 }, cargo_l: 440,
  source: 'User-supplied full spec; not verified against official catalog', verification_status: 'Unverified',
  reference_price: { currency: 'USD', RWD_approx: 86600, xDrive_approx: 91700, type: 'reference', verified: false, options_and_delivery_separate: true },
  notes: ['Optional vs guaranteed features separated', 'Carbon-ceramic custom', 'Some features market/package dependent'],
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car2 enriched');
