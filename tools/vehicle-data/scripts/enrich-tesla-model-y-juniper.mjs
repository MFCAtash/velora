#!/usr/bin/env node
/** Enriches Tesla Model Y Juniper (#16). Honest (not verified). Juniper is not an official separate trim. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'tesla-model-y-juniper-2026').vehicle;

v.body_type = 'Electric SUV';
v.model = { name: 'Model Y', slug: 'model-y' };
v.generation = { name: 'Juniper', year_from: 2025 };
v.transmission = 'single-speed';
v.drivetrain = 'RWD or AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Single or dual motor' };
v.performance = v.performance ?? {};
v.performance.power_hp = null; // trim-dependent
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = null; // trim-dependent
v.performance.top_speed_kph = null; // trim-dependent
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4790, width_mm: 1982, height_mm: 1624, wheelbase_mm: 2890 }); // width no mirrors
v.capacity = { seats: 5, doors: 5, cargo_l: null }; // front + rear
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = v.efficiency.battery_kwh ?? null;
v.efficiency.range_km = null; // version + test cycle
v.features = [
  'Single or dual motor', 'RWD or AWD', 'Single-speed', 'Li-ion', 'AC + DC + Supercharger (supported markets)', 'Central display',
  'Rear display (equipped)', 'Electric seats', 'Glass roof', 'Software + OTA', 'Navigation', '360 cameras', 'Driver assistance',
  'Front + rear cargo', 'Automatic climate',
];
v.options = ['Base', 'Premium', 'Performance', 'RWD', 'AWD'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';
v.provenance.notes = `${v.provenance.notes ?? ''} | Juniper known project/generation name; NOT official separate trim.`.trim();

// Reference pricing: separate Base/Premium/Performance (not verified; final must be updated).
v.market = v.market ?? {};
v.market.base_price = 39990; // Base reference; Premium ~45,990+; Performance ~57,990

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/tesla-model-y-juniper.json', `${JSON.stringify({
  vehicle_id: 'tesla-model-y-juniper-2026', brand: 'Tesla', model: 'Model Y', generation: 'Juniper', class: 'Electric SUV', model_year: '2025-2026', doors: 5, seats: 5,
  juniper_note: 'Juniper known project/generation name; NOT official separate trim', variants: ['Base', 'Premium', 'Performance', 'RWD', 'AWD'], powertrain: { type: 'electric', motors: ['single', 'dual'], RWD_or_AWD: true, single_speed: true, accel_top_trim_dependent: true },
  battery: { type: 'Li-ion', range_version_and_test_cycle: true, AC: true, DC: true, Supercharger_supported_markets: true },
  dimensions_mm: { length: 4790, width: 1982, height: 1624, wheelbase: 2890 }, width_no_mirrors: true, front_and_rear_cargo: true,
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', Base_approx: 39990, Premium_approx: [45990, null], Performance_approx: 57990, type: 'reference', verified: false, final_must_be_updated: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car16 enriched');
