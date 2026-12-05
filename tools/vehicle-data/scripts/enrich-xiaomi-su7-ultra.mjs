#!/usr/bin/env node
/** Enriches Xiaomi SU7 Ultra. Honest (not verified). China market; converted not US MSRP. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SEED = 'data/seed/vehicles.sample.json';
const seed = JSON.parse(await readFile(SEED, 'utf8'));
const v = seed.find((x) => x.vehicle.vehicle_id === 'xiaomi-su7-ultra-2026').vehicle;

v.body_type = 'Performance electric sedan';
v.transmission = 'single-speed';
v.drivetrain = 'AWD';
v.fuel_type = 'Electric';
v.engine = { description: 'Triple electric motors (1 front + 2 rear)' };
v.performance = v.performance ?? {};
v.performance.power_hp = 1527;
v.performance.torque_nm = null;
v.performance.acceleration_0_100_s = 1.98; // conditions stated
v.performance.top_speed_kph = 350; // stated
v.dimensions = v.dimensions ?? {};
Object.assign(v.dimensions, { length_mm: 5115, width_mm: 1970, height_mm: 1465, wheelbase_mm: 3000 });
v.capacity = { seats: 5, doors: 4, cargo_l: null };
v.efficiency = v.efficiency ?? {};
v.efficiency.battery_kwh = v.efficiency.battery_kwh ?? null; // version + cycle
v.efficiency.range_km = null;
v.features = [
  'Triple motors', 'AWD', '~1527 hp', 'Xiaomi HyperOS', 'Central display', 'Digital cabin', 'Xiaomi ecosystem',
  'Driver assistance', 'Env sensors + LiDAR (equipped)', 'Active aero', 'Performance brakes', 'Sport seats', 'OTA', 'Fast charging + thermal',
];
v.options = [];
v.market = v.market ?? {};
v.market.country = 'CN'; // China market
v.market.price_source = `${v.market.price_source ?? ''} | China launch ~529,900 CNY ~ $73,000-$76,000 converted; not US MSRP`.trim();
v.provenance = v.provenance ?? {};
v.provenance.verification_status = 'Unverified';

await writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
await mkdir('data/specs', { recursive: true });
await writeFile('data/specs/xiaomi-su7-ultra.json', `${JSON.stringify({
  vehicle_id: 'xiaomi-su7-ultra-2026', brand: 'Xiaomi', model: 'SU7 Ultra', class: 'Performance electric sedan', doors: 4, seats: 5, market_country: 'CN',
  powertrain: { type: 'electric', motors: 3, front: 1, rear: 2, AWD: true, power_hp_approx: 1527, accel_0_100_s: 1.98, conditions_stated: true, top_speed_kph: 350 },
  battery: { type: 'Li-ion high-performance', high_voltage: true, capacity_and_range_version_and_cycle_dependent: true, fast_charging: true, advanced_thermal: true },
  dimensions_mm: { length: 5115, width: 1970, height: 1465, wheelbase: 3000 },
  source: 'User-supplied full spec; not verified', verification_status: 'Unverified',
  reference_price: { type: 'reference', verified: false, china_launch_CNY_approx: 529900, usd_converted_approx: [73000, 76000], converted_not_US_MSRP: true },
  raw: v,
}, null, 2)}\n`, 'utf8');

console.log('xiaomi enriched');
