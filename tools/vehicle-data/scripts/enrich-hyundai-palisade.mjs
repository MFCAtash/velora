#!/usr/bin/env node
/** Enriches Hyundai Palisade (#25). Honest (not verified). Petrol + Hybrid separate. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'hyundai-palisade-2026').vehicle;

v.body_type = 'Family mid-size 3-row SUV';
v.transmission = '8-speed automatic';
v.drivetrain = 'FWD or HTRAC AWD';
v.fuel_type = 'Petrol or Hybrid';
v.engine = { description: 'Petrol: 3.5L V6 ~287 hp | Hybrid: 2.5L turbo-4 + electric ~329 combined' }; // variant-dependent
v.performance = v.performance ?? {};
v.performance.power_hp = null; // variant-dependent (287 / 329)
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = null;
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5060, width_mm: 1980, wheelbase_mm: 2970 }); // height trim
v.capacity = { seats: 8, doors: 5, cargo_l: null }; // 7 or 8; varies 3rd row
v.efficiency = v.efficiency ?? {};
v.features = [
  'Petrol V6 3.5 + ~287hp', 'Hybrid 2.5L turbo-4 + electric ~329', '8-speed automatic', 'FWD or HTRAC AWD', '3-row',
  '12.3" display', 'Navigation', 'Apple CarPlay', 'Android Auto', 'Heated + ventilated (equipped)', 'Multi-zone climate',
  'Electric trunk', 'Rear + 360 camera', 'Panoramic (selected)', 'SmartSense', 'Collision prevention', 'Blind-Spot',
  'Lane Keeping/Following', 'Smart Cruise Control', 'Rear traffic warning',
];
v.options = ['Hybrid', 'AWD', '8-seat', 'Panoramic roof'];
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/hyundai-palisade.json', `${JSON.stringify({
  vehicle_id: 'hyundai-palisade-2026', brand: 'Hyundai', model: 'Palisade', class: 'Family mid-size 3-row SUV', model_year: '2026', doors: 5, seats: [7, 8], variants: ['Petrol', 'Hybrid'],
  petrol: { engine: '3.5L V6', power_hp_approx: 287, transmission: '8-speed automatic', FWD_or_AWD: 'HTRAC', mpg_fwd: [19, 25, 21], mpg_awd: [18, 24, 20] },
  hybrid: { engine: '2.5L turbo-4 + electric', combined_hp_approx: 329, FWD_or_AWD: true, mpg_combined_some_fwd_approx: 34 },
  dimensions_mm: { length: 5060, width: 1980, wheelbase: 2970, height_trim_dependent: true },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { currency: 'USD', petrol_base_approx: 39435, petrol_equipped_approx: 54560, hybrid_base_approx: 44160, hybrid_equipped_approx: 56780, type: 'reference', verified: false, before_tax_and_delivery: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('car25 enriched');
