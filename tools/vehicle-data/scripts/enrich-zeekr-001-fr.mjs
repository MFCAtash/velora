#!/usr/bin/env node
/** Enriches Zeekr 001 FR (#29). Honest (not verified). China market. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'zeekr-001-fr-2026').vehicle;

v.body_type = 'Performance electric shooting brake';
v.transmission = 'single-speed';
v.drivetrain = 'AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Quad electric motors' };
v.performance = v.performance ?? {};
v.performance.power_hp = 1265; // or 930 kW
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = 2.07;
v.performance.top_speed_kph = null;
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 4955, width_mm: 1999, height_mm: 1545, wheelbase_mm: 2999 });
v.capacity = { seats: 5, doors: 5, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = v.efficiency.battery_kwh ?? null; // config
v.efficiency.range_km = null; // CLTC config
v.features = [
  '4 independent motors', 'AWD', 'Independent torque', 'Single-speed', 'Li-ion', 'AC + DC', 'Battery thermal',
  'Performance suspension', 'Enhanced brakes', 'Stability control', 'Digital cabin', 'Central display', 'Sport seats',
  'Driver assistance', 'Cameras + perimeter sensors', 'Navigation + audio',
];
v.options = [];
v.market = v.market ?? {};
v.market.country = 'CN';
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/zeekr-001-fr.json', `${JSON.stringify({
  vehicle_id: 'zeekr-001-fr-2026', brand: 'Zeekr', model: '001 FR', class: 'Performance electric shooting brake', doors: 5, seats: 5, market_country: 'CN',
  powertrain: { type: 'electric', motors: 4, independent: true, AWD: true, power_hp_approx: 1265, kw_approx: 930, accel_0_100_s: 2.07, torque_control: true, single_speed: true },
  battery: { type: 'Li-ion', capacity_and_CLTC_range_config_dependent: true, AC: true, DC: true, thermal: true },
  dimensions_mm: { length: 4955, width: 1999, height: 1545, wheelbase: 2999 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { type: 'reference', verified: false, china_launch_CNY_approx: 769000, usd_converted_approx: [105000, 110000], converted_not_US_MSRP: true, confirm_price_and_availability: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('zeekr enriched');
