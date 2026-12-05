#!/usr/bin/env node
/** Enriches BMW M5 G90 (car #1) with full reference specs; honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const SPECS = 'data/specs/bmw-m5-g90.json';

const seed = JSON.parse(await readFile(SEED, 'utf8'));
const doc = seed.find((x) => x.vehicle.vehicle_id === 'bmw-m5-g90-2026');
const v = doc.vehicle;

v.body_type = 'Performance Luxury Sedan';
v.performance = v.performance ?? {};
v.performance.power_hp = 717;
v.performance.torque_nm = 1000;
v.performance.acceleration_0_100_s = 3.5;
v.performance.top_speed_kph = 250; // standard; +305 km/h only with optional M Driver's Package
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5096, width_mm: 1970, height_mm: 1510, wheelbase_mm: 3005, weight_kg: 2435 });
v.capacity = { seats: 5, doors: 4, cargo_l: 60 };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = 18.6;

v.features = [
  'Plug-in Hybrid', 'V8 Twin-Turbo + electric', 'M Steptronic 8-speed', 'M xDrive', 'Active M Differential',
  'M Adaptive Suspension', 'M Compound Brakes', 'M Servotronic', 'DSC', 'BMW Curved Display', 'iDrive',
  'Apple CarPlay', 'Android Auto (supported markets)', 'M seats', 'Heated seats', 'M steering wheel',
  'Ambient lighting', 'Multi-zone climate', 'Premium audio', 'Head-Up Display (package)',
  'Active Driving Assistant', 'Forward Collision Warning', 'Automatic Emergency Braking',
  'Lane Departure Warning', 'Blind Spot Monitoring', 'Adaptive Cruise Control (equipped)',
  'Rear camera', '360 camera (package)', 'Parking sensors', 'Traction control',
];
v.options = ["M Driver's Package", 'Carbon-ceramic brakes', 'Carbon trim', 'Head-Up Display', '360 camera', 'Panoramic/alternative roof', 'Premium audio'];
v.packages = ["M Driver's Package", 'M Sport', 'M Carbon'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');

await mkdir('data/specs', { recursive: true });
await writeFile(SPECS, `${JSON.stringify({
  vehicle_id: 'bmw-m5-g90-2026', brand: 'BMW', model: 'M5', generation: 'G90', trim: 'M5',
  model_year: '2025-2026', class: 'Performance Luxury Sedan',
  source: 'User-supplied full spec; not verified against official catalog', verification_status: 'Unverified',
  notes: ['Standard top speed 250; +305 with optional M Driver\'s Package', 'Battery ~18.6 kWh net', 'Width without mirrors', 'Weight 2435-2445 kg', 'Optional vs guaranteed features separated', 'Electric range depends on test cycle/trim', 'Some features market/package dependent'],
  reference_price: { currency: 'USD', us_2025_approx: 119500, us_2026_approx: 123300, type: 'reference', verified: false, options_and_delivery_separate: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car1 enriched');
