#!/usr/bin/env node
/** Enriches BMW M3 Competition (#3) + BMW X5 M Competition (#4). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
await mkdir('data/specs', { recursive: true });

function find(id) { return seed.find((x) => x.vehicle.vehicle_id === id).vehicle; }

// ---- #3 BMW M3 Competition ----
{
  const v = find('bmw-m3-competition-2026');
  v.body_type = 'Performance Sports Sedan';
  v.transmission = '8-speed M Steptronic';
  v.drivetrain = 'RWD or xDrive'; // two variants
  v.fuel_type = 'Petrol Premium';
  v.engine = v.engine ?? {};
  v.engine.description = '3.0L TwinPower Turbo inline-6';
  v.engine.displacement_cc = 2993;
  v.performance = v.performance ?? {};
  v.performance.power_hp = 503; // RWD; xDrive = 523
  v.performance.torque_nm = 650;
  v.performance.acceleration_0_100_s = 3.8; // RWD 3.8; xDrive 3.4 (0-60)
  v.performance.top_speed_kph = 250; // +290 package
  v.dimensions = v.dimensions ?? {};
  Object.assign(v.dimensions, { length_mm: 4794, width_mm: 1903, height_mm: 1437, wheelbase_mm: 2857 });
  v.capacity = { seats: 5, doors: 4, cargo_l: 480 };
  v.features = [
    '3.0L TwinPower Turbo inline-6', 'RWD or xDrive', 'M Steptronic 8-speed', 'Adaptive M Suspension',
    'Active M Differential', 'M Compound brakes', 'M stability control', 'M Servotronic', 'Adjustable driving modes',
    'Driver digital display', 'Central BMW display', 'iDrive', 'M Sport seats', 'M steering wheel', 'Automatic climate',
    'Premium audio', 'Smart phone connectivity', 'Rear camera', 'Parking sensors', 'Driver assistance',
    'Heated seats (package)', 'Electric seat adjustment (package)',
  ];
  v.options = ['xDrive', 'Heated seats', 'Electric seat adjustment', 'Driving package (+290 km/h)'];
  v.provenance = v.provenance ?? {};
  v.provenance.verification_status = 'Unverified';
  await writeFile('data/specs/bmw-m3-competition.json', `${JSON.stringify({
    vehicle_id: 'bmw-m3-competition-2026', brand: 'BMW', model: 'M3 Competition', class: 'Performance Sports Sedan',
    model_year: '2025-2026', country: 'Germany', doors: 4, seats: 5, variants: ['RWD', 'xDrive'],
    engine: { type: '3.0L TwinPower Turbo inline-6', displacement_cc: 2993 }, power_hp: { RWD: 503, xDrive: 523 }, torque_nm: 650,
    transmission: '8-speed M Steptronic', acceleration_0_60_mph_s: { RWD: 3.8, xDrive: 3.4 }, top_speed_kph: { standard: 250, with_package: 290 },
    dimensions_mm: { length: 4794, width: 1903, height: 1437, wheelbase: 2857 }, cargo_l: 480,
    source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
    reference_price: { currency: 'USD', RWD_approx: [83000, 86000], xDrive_approx: [88000, 90000], type: 'reference', verified: false, final_depends_on_year_trim_options: true },
    notes: ['Final price depends on year/trim/options', 'Some features package dependent'], raw: v,
  }, null, 2)}\n`, 'utf8');
}

// ---- #4 BMW X5 M Competition ----
{
  const v = find('bmw-x5-m-competition-2026');
  v.body_type = 'Performance Luxury SUV';
  v.transmission = '8-speed M Steptronic';
  v.drivetrain = 'M xDrive';
  v.fuel_type = 'Petrol Premium';
  v.engine = v.engine ?? {};
  v.engine.description = '4.4L V8 TwinPower Turbo';
  v.engine.displacement_cc = 4395;
  v.performance = v.performance ?? {};
  v.performance.power_hp = 617;
  v.performance.torque_nm = 750;
  v.performance.acceleration_0_100_s = 3.8; // ~3.8 0-100; 3.7 0-60
  v.performance.top_speed_kph = 250; // +285 package
  v.dimensions = v.dimensions ?? {};
  Object.assign(v.dimensions, { length_mm: 4950, width_mm: 2015, height_mm: 1760, wheelbase_mm: 2972 });
  v.capacity = { seats: 5, doors: 5, cargo_l: 650 };
  v.features = [
    '4.4L V8 TwinPower Turbo', 'M xDrive', 'Active M Differential', 'M Steptronic 8-speed', 'Adaptive M Suspension',
    'M brakes', 'M steering', 'M stability control', 'M driving modes', 'Smart AWD', 'BMW Curved Display', 'iDrive',
    'M Sport seats', 'Heated seats (equipped)', 'Multi-zone climate', 'Panoramic roof (package)', 'Premium audio (market)',
    'Harman Kardon / Bowers & Wilkins (market)', '360 camera', 'Auto-park', 'Driver assistance', 'Electric rear trunk', 'Ambient lighting',
  ];
  v.options = ['Panoramic roof', 'Harman Kardon', 'Bowers & Wilkins', 'Driving package (+285 km/h)'];
  v.provenance = v.provenance ?? {};
  v.provenance.verification_status = 'Unverified';
  await writeFile('data/specs/bmw-x5-m-competition.json', `${JSON.stringify({
    vehicle_id: 'bmw-x5-m-competition-2026', brand: 'BMW', model: 'X5 M Competition', class: 'Performance Luxury SUV',
    model_year: '2025-2026', country: 'Germany', doors: 5, seats: 5,
    engine: { type: '4.4L V8 TwinPower Turbo', displacement_cc: 4395 }, power_hp: 617, torque_nm: 750,
    transmission: '8-speed M Steptronic', drivetrain: 'M xDrive', active_m_differential: true,
    acceleration_0_60_mph_s: 3.7, acceleration_0_100_kmh_s: 3.8, top_speed_kph: { standard: 250, with_package: 285 },
    dimensions_mm: { length: 4950, width: 2015, height: 1760, wheelbase: 2972 }, seats: 5, cargo_l: 650, cargo_note: 'depends on measurement',
    source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
    reference_price: { currency: 'USD', approx: [130000, 135000], type: 'reference', verified: false, final_depends_on_trim_options_year: true },
    notes: ['Some features market/package dependent', 'Cargo depends on measurement'], raw: v,
  }, null, 2)}\n`, 'utf8');
}

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
console.log('car3 + car4 enriched');
