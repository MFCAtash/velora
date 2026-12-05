#!/usr/bin/env node
/**
 * Builds the complete VELOXIA-30 seed dataset for VELORA from a compact source table.
 *
 * Honesty contract (see docs/data/README.md + roadmap):
 *  - Prices are *reference* figures transcribed from the supplied VELOXIA document. They are
 *    NOT verified against an official catalog and are NOT a sale price. We keep Base/Market/
 *    Estimated-Landed separate; we only transcribe a single reference number + source string.
 *  - verification_status = "Unverified"; price_updated_at = null; we do NOT invent a verified date.
 *  - No VIN is set (Catalog has no VIN per ADR-006); listing/price live in Inventory/Commerce.
 *  - Media is empty: the model cannot view images, and image->car mapping requires human review.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SEED = path.join(ROOT, 'data', 'seed');

const PRICE_SOURCE = 'VELOXIA reference document (not verified against official catalog; reference only)';
const VELOXIA_SOURCE = 'VELOXIA_30_Car_Catalog_FA_Complete_Unified.txt';

// compact source: [id, brand, brandSlug, model, modelSlug, generation, trim, trimSlug, year,
//   body, fuel, transmission, drivetrain, engine, displacementCc, powerHp, torqueNm, accel, topSpeed,
//   length, width, height, wheelbase, weight, seats, doors, cargo, batteryKwh, rangeKm, referenceUsd, note]
const CARS = [
  ['bmw-m5-g90-2026','BMW','bmw','M5','m5','G90','M5','m5',2026,'Sedan','Plug-in Hybrid','8-speed M Steptronic','AWD','4.4L V8 Twin-Turbo + Electric Motor',4395,717,1000,3.5,305,5096,1970,1510,3005,2435,5,4,60,18.6,null,123300,'2025 $119,500 / 2026 $123,300 reference'],
  ['bmw-m4-competition-2026','BMW','bmw','M4','m4','F82 G82','Competition','competition',2026,'Coupe','Petrol','8-speed M Steptronic','RWD/AWD','3.0L TwinPower Turbo inline-6',3000,503,650,3.5,290,4794,1887,1393,2857,null,4,2,440,null,null,91700,'RWD $86,600 / xDrive $91,700 reference'],
  ['bmw-m3-competition-2026','BMW','bmw','M3','m3','G80','Competition','competition',2026,'Sedan','Petrol','8-speed M Steptronic','RWD/AWD','3.0L TwinPower Turbo inline-6',3000,503,650,3.8,290,4794,1903,1437,2857,null,5,4,480,null,null,90000,'RWD $83,000-$86,000 / xDrive $88,000-$90,000 estimated'],
  ['bmw-x5-m-competition-2026','BMW','bmw','X5 M','x5-m','G05','M Competition','m-competition',2026,'SUV','Petrol','8-speed M Steptronic','AWD','4.4L V8 Twin-Turbo',4395,617,750,3.7,285,4950,2015,1760,2972,null,5,5,650,null,null,135000,'$130,000-$135,000 estimated'],
  ['bmw-xm-label-2026','BMW','bmw','XM','xm','XM','Label','label',2026,'SUV','Plug-in Hybrid','8-speed M Steptronic','AWD','4.4L V8 Twin-Turbo + Electric Motor',4395,738,1000,3.6,290,5110,2005,1755,3105,null,5,5,null,null,null,159600,'$159,600 reference'],
  ['bmw-x7-2026','BMW','bmw','X7','x7','G07','xDrive40i / M60i','xdrive40i',2026,'SUV','Petrol','8-speed automatic','AWD','3.0L inline-6 turbo / 4.4L V8 Twin-Turbo',null,523,750,4.5,250,5180,2000,1835,3105,null,7,5,null,null,null,120000,'xDrive40i $87,000-$90,000 / M60i $115,000-$120,000'],
  ['mercedes-amg-g-63-2026','Mercedes-Benz','mercedes-benz','AMG G 63','amg-g-63','G466','G 63','g-63',2026,'SUV','Petrol','9-speed AMG SPEEDSHIFT','AWD','4.0L V8 Twin-Turbo + 48V',4000,577,850,4.2,220,4873,1984,1966,2890,null,5,5,100,null,null,198750,'$198,750 reference'],
  ['mercedes-amg-gt-63-coupe-2026','Mercedes-Benz','mercedes-benz','AMG GT 63 Coupe','amg-gt-63-coupe','C294','GT 63','gt-63',2026,'Coupe','Petrol','9-speed AMG SPEEDSHIFT MCT','AWD','4.0L V8 Twin-Turbo',4000,577,800,3.1,null,4728,1984,1354,2700,null,2,2,null,null,null,181350,'$181,350 reference; not 4-door'],
  ['mercedes-s-class-2026','Mercedes-Benz','mercedes-benz','S-Class','s-class','W223','S 500 / S 580','s-500',2026,'Sedan','Petrol','9G-TRONIC','AWD','3.0L inline-6 turbo + 48V / 4.0L V8 Twin-Turbo + 48V',null,496,null,4.5,250,5180,1954,1503,3106,null,5,4,550,null,null,130700,'S 500 $119,550 / S 580 $130,700 reference'],
  ['mercedes-maybach-gls-600-2026','Mercedes-Benz','mercedes-benz','Maybach GLS 600','maybach-gls-600','X167','GLS 600','gls-600',2026,'SUV','Petrol','9G-TRONIC','AWD','4.0L V8 Twin-Turbo + 48V',4000,550,770,4.6,null,5200,2030,1840,3135,null,5,5,null,null,null,180000,'$180,000 reference'],
  ['rolls-royce-cullinan-2026','Rolls-Royce','rolls-royce','Cullinan','cullinan','Cullinan','Cullinan','cullinan',2026,'SUV','Petrol','8-speed automatic','AWD','6.75L V12 Twin-Turbo',6750,563,850,5.2,250,5341,2000,1835,3295,null,5,5,null,null,null,420000,'$420,000 reference; customs above $500,000'],
  ['rolls-royce-spectre-2026','Rolls-Royce','rolls-royce','Spectre','spectre','Spectre','Spectre','spectre',2026,'Coupe','Electric','single-speed','AWD','Dual electric motors',null,577,900,4.5,250,5453,2080,1560,3210,102,null,4,2,null,null,null,450000,'$400,000-$450,000 estimated; battery ~102 kWh'],
  ['rolls-royce-ghost-series-ii-2026','Rolls-Royce','rolls-royce','Ghost Series II','ghost-series-ii','Ghost','Ghost','ghost',2026,'Sedan','Petrol','8-speed automatic','AWD','6.75L V12 Twin-Turbo',6750,563,850,4.8,250,5545,2000,1570,3295,null,5,4,null,null,null,400000,'$350,000-$400,000 estimated; Black Badge higher'],
  ['tesla-model-s-plaid-2026','Tesla','tesla','Model S','model-s','Model S','Plaid','plaid',2026,'Sedan','Electric','single-speed','AWD','Triple electric motors',null,1020,null,1.99,200,5021,1987,1431,2960,null,5,4,null,null,508,109990,'$109,990 historical Plaid reference'],
  ['tesla-model-3-performance-2026','Tesla','tesla','Model 3','model-3','Model 3','Performance','performance',2026,'Sedan','Electric','single-speed','AWD','Dual electric motors',null,null,null,2.9,null,4721,1930,1430,2875,null,5,4,null,null,418,57000,'$56,000-$57,000 reference'],
  ['tesla-model-y-juniper-2026','Tesla','tesla','Model Y','model-y','Juniper','Long Range / Performance','long-range',2026,'SUV','Electric','single-speed','RWD/AWD','Single/dual electric motors',null,null,null,null,null,4790,1982,1624,2890,null,5,5,null,null,null,57990,'Base $39,990 / Premium $45,990+ / Performance $57,990; Juniper not a separate official trim'],
  ['porsche-911-gt3-rs-2026','Porsche','porsche','911 GT3 RS','911-gt3-rs','992','GT3 RS','gt3-rs',2026,'Coupe','Petrol','7-speed PDK','RWD','4.0L flat-6 naturally aspirated',4000,518,465,3.2,296,4572,1900,1322,2457,null,2,2,null,null,null,250000,'$241,000-$250,000 reference'],
  ['porsche-911-turbo-s-2026','Porsche','porsche','911 Turbo S','911-turbo-s','992','Turbo S','turbo-s',2026,'Coupe','Petrol','8-speed PDK','AWD','flat-6 turbocharged',null,701,null,2.5,322,4550,1900,1300,2450,null,4,2,null,null,null,270000,'$270,000 reference 2027 model'],
  ['porsche-cayenne-turbo-gt-2026','Porsche','porsche','Cayenne Turbo GT','cayenne-turbo-gt','Cayenne','Turbo GT','turbo-gt',2026,'SUV','Petrol','8-speed Tiptronic S','AWD','4.0L V8 Twin-Turbo',4000,650,850,3.1,190,4940,1995,1636,2895,null,5,5,null,null,null,214800,'$214,800 MSRP; equipped >$230,000'],
  ['maserati-mc20-cielo-2026','Maserati','maserati','MC20 Cielo','mc20-cielo','MC20','Cielo','cielo',2026,'Convertible','Petrol','8-speed dual-clutch','RWD','3.0L V6 Nettuno Twin-Turbo',2992,621,730,2.9,320,4669,1966,1224,2700,null,2,2,100,null,null,270000,'$250,000-$270,000 estimated'],
  ['maserati-granturismo-trofeo-2026','Maserati','maserati','GranTurismo Trofeo','granturismo-trofeo','GranTurismo','Trofeo','trofeo',2026,'Coupe','Petrol','8-speed ZF','AWD','3.0L V6 Nettuno Twin-Turbo',2992,542,650,3.5,320,4959,1957,1353,2929,null,4,2,null,null,null,185000,'$185,000 reference 2026'],
  ['jaguar-f-pace-svr-2026','Jaguar','jaguar','F-PACE SVR','f-pace-svr','F-PACE','SVR / 575 Edition','svr',2026,'SUV','Petrol','8-speed automatic','AWD','5.0L V8 supercharged',5000,575,700,3.8,178,4747,1936,1664,2874,null,5,5,null,null,null,96000,'$92,000-$96,000 historical final SVR; check current availability'],
  ['jaguar-type-00-concept-2026','Jaguar','jaguar','Type 00','type-00','Type 00','Concept','concept',2026,'Coupe','Electric','not production','not production','Electric concept',null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,'Concept; no official price; not production; not sellable'],
  ['hyundai-ioniq-5-n-2026','Hyundai','hyundai','IONIQ 5 N','ioniq-5-n','IONIQ 5 N','N','n',2026,'Crossover','Electric','single-speed','AWD','Dual permanent-magnet synchronous',null,641,770,3.25,null,4715,1940,1585,3000,84,5,5,null,221,null,59900,'$59,900 MSRP 2026; N Grin Boost ~641 hp'],
  ['hyundai-palisade-2026','Hyundai','hyundai','Palisade','palisade','Palisade','Palisade','palisade',2026,'SUV','Petrol / Hybrid','8-speed automatic','FWD/AWD','3.5L V6 / 2.5L turbo-4 + electric',null,329,null,null,null,5060,1980,null,2970,null,8,5,null,null,null,56780,'Petrol $39,435-$54,560 / Hybrid $44,160-$56,780 reference'],
  ['byd-yangwang-u8-2026','BYD','byd','Yangwang U8','yangwang-u8','U8','U8','u8',2026,'SUV','EREV','single-speed','AWD','2.0L turbo range-extender + 4 electric motors',2000,1197,null,3.6,200,5319,2050,1930,3050,56.6,5,5,null,1205,null,155000,'~1,008,000 CNY ~ $140,000-$155,000 converted; not US/EU MSRP'],
  ['denza-n9-2026','Denza','denza','N9','n9','N9','N9','n9',2026,'SUV','Plug-in Hybrid','single-speed','AWD','2.0L turbo + electric motors',2000,null,null,null,null,5258,2030,1830,3125,75.3,6,5,null,null,null,62000,'389,800 CNY ~ $57,000-$62,000 converted; China market'],
  ['xiaomi-su7-ultra-2026','Xiaomi','xiaomi','SU7 Ultra','su7-ultra','SU7','Ultra','ultra',2026,'Sedan','Electric','single-speed','AWD','Triple electric motors',null,1527,null,1.98,350,5115,1970,1465,3000,null,5,4,null,null,null,76000,'529,900 CNY ~ $73,000-$76,000 converted; China market'],
  ['zeekr-001-fr-2026','Zeekr','zeekr','001 FR','001-fr','001','FR','fr',2026,'Shooting Brake','Electric','single-speed','AWD','Quad electric motors',null,1265,null,2.07,null,4955,1999,1545,2999,null,5,5,null,null,null,110000,'769,000 CNY ~ $105,000-$110,000 converted; China market'],
  ['nio-et9-2026','NIO','nio','ET9','et9','ET9','ET9','et9',2026,'Sedan','Electric','single-speed','AWD','Dual electric motors',null,697,null,null,null,5325,2016,1620,3250,null,4,4,null,null,null,112000,'788,000 CNY ~ $108,000-$112,000 converted; 900V; battery swap'],
];

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function brandsFromCars() {
  const map = new Map();
  for (const c of CARS) {
    if (!map.has(c[2])) map.set(c[2], { name: c[1], slug: c[2], status: 'Published', logoUrl: `/media/brands/${c[2]}.svg`, translations: [] });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

function modelsFromCars() {
  const map = new Map();
  for (const c of CARS) {
    const key = `${c[2]}/${c[4]}`;
    if (!map.has(key)) {
      map.set(key, {
        brandSlug: c[2], name: c[3], slug: c[4], bodyType: c[9],
        generations: [{ name: c[5], yearFrom: c[8], yearTo: null, trims: [] }],
      });
    }
    const model = map.get(key);
    const trimSlug = c[7] || slug(c[6]);
    if (!model.generations[0].trims.some((t) => t.slug === trimSlug)) {
      model.generations[0].trims.push({
        name: c[6], slug: trimSlug, fuelType: c[10], transmission: c[11], drivetrain: c[12],
        engine: c[13], powerHp: c[15] ?? null, acceleration0To100: c[17] ?? null,
      });
    }
  }
  return [...map.values()].sort((a, b) => `${a.brandSlug}/${a.slug}`.localeCompare(`${b.brandSlug}/${b.slug}`, 'en'));
}

function vehiclesFromCars() {
  return CARS.map((c) => {
    const [
      id, brand, brandSlug, model, modelSlug, generation, trim, trimSlug, year, body, fuel, transmission, drivetrain,
      engine, displacementCc, powerHp, torqueNm, accel, topSpeed, length, width, height, wheelbase, weight, seats, doors, cargo,
      batteryKwh, rangeKm, referenceUsd, note,
    ] = c;
    const isConcept = /concept|not production/i.test(note ?? '');
    return {
      schema_version: '1.0',
      vehicle: {
        vehicle_id: id,
        brand: { name: brand, slug: brandSlug },
        model: { name: model, slug: modelSlug },
        generation: { name: generation, year_from: year },
        trim: { name: trim, slug: trimSlug || slug(trim) },
        model_year: year,
        body_type: body,
        fuel_type: fuel,
        transmission,
        drivetrain,
        engine: displacementCc == null
          ? { description: engine }
          : { description: engine, displacement_cc: displacementCc },
        performance: {
          power_hp: powerHp ?? null, power_kw: null, torque_nm: torqueNm ?? null,
          acceleration_0_100_s: accel ?? null, top_speed_kph: topSpeed ?? null,
        },
        dimensions: {
          length_mm: length ?? null, width_mm: width ?? null, height_mm: height ?? null,
          wheelbase_mm: wheelbase ?? null, weight_kg: weight ?? null,
        },
        capacity: { seats: seats ?? null, doors: doors ?? null, cargo_l: cargo ?? null },
        efficiency: {
          consumption_l_100km: null, consumption_kwh_100km: null, co2_g_km: null,
          battery_kwh: batteryKwh ?? null, range_km: rangeKm ?? null, charging_time_min: null,
        },
        colors: [],
        features: [],
        options: [],
        packages: [],
        media: [], // image->car mapping pending human review; model cannot view images
        market: {
          country: 'US', display_currency: 'USD', settlement_currency: 'USD',
          base_price: referenceUsd ?? null, final_price: null,
          estimated_costs: [], price_source: `${PRICE_SOURCE}; ${note ?? ''}`.trim(),
          price_updated_at: null,
        },
        availability: { status: isConcept ? 'OnRequest' : 'OnRequest', delivery_estimate: null, vin: null, location: null },
        warranty: null,
        provenance: {
          source_name: VELOXIA_SOURCE, source_url: null, verification_status: 'Unverified',
          verified_at: null, last_updated: null,
          notes: [
            'Reference data transcribed from supplied document; NOT verified against official catalog.',
            'Price is reference only; Base/Market/Estimated-Landed not separated; no tax/fees/import; not a sale price.',
            'Catalog has no VIN/price/listing per ADR-006; listing/price belong to Inventory/Commerce modules.',
            note ?? '',
          ].filter(Boolean).join(' | '),
        },
      },
    };
  });
}

async function writeJson(file, value) {
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function main() {
  await mkdir(SEED, { recursive: true });
  const brands = brandsFromCars();
  const models = modelsFromCars();
  const vehicles = vehiclesFromCars();
  await Promise.all([
    writeJson(path.join(SEED, 'brands.json'), brands),
    writeJson(path.join(SEED, 'models.json'), models),
    writeJson(path.join(SEED, 'vehicles.sample.json'), vehicles),
  ]);
  console.log(`veloxia-30: wrote ${brands.length} brands, ${models.length} models, ${vehicles.length} vehicles`);
}

main().catch((error) => { console.error(error); process.exit(1); });
