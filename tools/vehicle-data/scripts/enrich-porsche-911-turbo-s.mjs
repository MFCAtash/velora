#!/usr/bin/env node
/** Enriches Porsche 911 Turbo S (#18). Honest (not verified). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'porsche-911-turbo-s-2026').vehicle;

v.body_type = 'Performance sports car'; // 2 doors; 2+2; 992 + updated per year
v.transmission = '8-speed PDK';
v.drivetrain = 'AWD';
v.fuel_type = 'Petrol';
v.engine = v.engine ?? {};
v.engine.description = 'flat-6 turbocharged'; // exact generation-dependent
delete v.engine.displacement_cc; // generation-dependent; omit
v.performance = v.performance ?? {};
v.performance.power_hp = 701; // new reference 2027 ~711 PS ~701 hp; generation-dependent
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = 2.5; // with Sport Chrono new reference
v.performance.top_speed_kph = 322;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4550, width_mm: 1900, height_mm: 1300, wheelbase_mm: 2450 });
v.capacity = { seats: 4, doors: 2, cargo_l: null }; // 2+2; limited cargo
v.features = [
  'flat-6 turbo', '8-speed PDK', 'AWD', 'Porsche Communication Management', 'Digital display', 'Sport seats', 'Active suspension',
  'PCCB (package)', 'Active aero', 'PSM', 'Audio', 'Driver assistance',
];
v.options = ['PCCB'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';
v.provenance.notes = `${v.provenance.notes ?? ''} | 992; updated per year; new reference 2027 ~711 PS; generation-dependent`.trim();

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/porsche-911-turbo-s.json', `${JSON.stringify({
  vehicle_id: 'porsche-911-turbo-s-2026', brand: 'Porsche', model: '911 Turbo S', chassis: '992', class: 'Performance sports', doors: 2, seats_2plus2: true,
  updated_per_year: true, generation_dependent_specs: true, new_reference_2027_PS: 711, new_reference_2027_hp: 701,
  powertrain: { type: 'flat-6 turbo', transmission: '8-speed PDK', AWD: true, accel_0_100_s_with_SportChrono: 2.5, top_speed_kph: 322 },
  dimensions_mm: { length: 4550, width: 1900, height: 1300, wheelbase: 2450 }, limited_cargo: true,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', base_approx: 270000, model_year: 2027, type: 'reference', verified: false, year_and_options_affect: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car18 enriched');
