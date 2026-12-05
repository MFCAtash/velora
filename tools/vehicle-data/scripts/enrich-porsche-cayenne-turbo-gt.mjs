#!/usr/bin/env node
/** Enriches Porsche Cayenne Turbo GT (#19). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'porsche-cayenne-turbo-gt-2026').vehicle;

v.body_type = 'Luxury Performance Coupe SUV';
v.transmission = '8-speed Tiptronic S';
v.drivetrain = 'AWD';
v.fuel_type = 'Petrol Premium';
v.engine = v.engine ?? {};
v.engine.description = '4.0L V8 Twin-Turbo';
v.engine.displacement_cc = 4000;
v.performance = v.performance ?? {};
v.performance.power_hp = 650;
v.performance.torque_nm = 850;
v.performance.acceleration_0_100_s = 3.1; // 0-60 ~3.1
v.performance.top_speed_kph = 306; // ~190 mph
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4940, width_mm: 1995, height_mm: 1636, wheelbase_mm: 2895 });
v.capacity = { seats: 5, doors: 5, cargo_l: null };
v.features = [
  '4.0L V8 Twin-Turbo', '8-speed Tiptronic S', 'AWD', 'Porsche Active Suspension Management', 'Stability control',
  'Performance brakes', 'Rear steering (version/sport chassis)', 'Sport luxury cabin', 'Sport seats', 'PCM', 'Audio',
  'Camera + parking sensors', 'Driver assistance', 'Heated seats', 'Race-Tex/leather (package)',
];
v.options = ['Race-Tex', 'Leather'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/porsche-cayenne-turbo-gt.json', `${JSON.stringify({
  vehicle_id: 'porsche-cayenne-turbo-gt-2026', brand: 'Porsche', model: 'Cayenne Turbo GT', class: 'Luxury Performance Coupe SUV', doors: 5, seats: 5,
  engine: { type: '4.0L V8 Twin-Turbo', displacement_cc: 4000 }, power_hp: 650, torque_nm: 850, transmission: '8-speed Tiptronic S', drivetrain: 'AWD',
  accel_0_60_mph_s: 3.1, top_speed_kph: 306, top_speed_mph: 190, dimensions_mm: { length: 4940, width: 1995, height: 1636, wheelbase: 2895 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', msrp_approx: 214800, type: 'reference', verified: false, equipped_can_exceed_230000: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car19 enriched');
