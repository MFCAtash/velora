#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SEED = path.join(ROOT, 'data', 'seed');
const OUT = path.join(ROOT, 'dist', 'normalized');

/**
 * Unicode normalization shared with the search pipeline:
 * NFKC, Persian/Arabic letter unification, ZWNJ → space, collapse whitespace.
 */
export function normalizeText(value) {
  if (typeof value !== 'string') {
    return value;
  }

  return value
    .normalize('NFKC')
    .replace(/\u064A/g, '\u06CC') // ي → ی
    .replace(/\u0643/g, '\u06A9') // ك → ک
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/\u200C/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(value) {
  return normalizeText(String(value ?? ''))
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function deepNormalize(value) {
  if (Array.isArray(value)) {
    return value.map(deepNormalize);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, deepNormalize(inner)]));
  }
  return normalizeText(value);
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function main() {
  await mkdir(OUT, { recursive: true });

  const brands = (await readJson(path.join(SEED, 'brands.json')))
    .map((brand) => deepNormalize({ ...brand, slug: slugify(brand.slug || brand.name) }))
    .filter((brand, index, all) => all.findIndex((other) => other.slug === brand.slug) === index)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));

  const models = (await readJson(path.join(SEED, 'models.json')))
    .map((model) => deepNormalize({
      ...model,
      slug: slugify(model.slug || model.name),
      brandSlug: slugify(model.brandSlug),
      generations: (model.generations ?? []).map((generation) => ({
        ...generation,
        trims: (generation.trims ?? []).map((trim) => ({
          ...trim,
          slug: slugify(trim.slug || trim.name)
        }))
      }))
    }))
    .sort((a, b) => `${a.brandSlug}/${a.slug}`.localeCompare(`${b.brandSlug}/${b.slug}`, 'en'));

  const vehiclesRaw = await readJson(path.join(SEED, 'vehicles.sample.json'));
  const vehicles = vehiclesRaw
    .map((doc) => deepNormalize(doc))
    .map((doc) => {
      const vehicle = doc.vehicle;
      return {
        ...doc,
        vehicle: {
          ...vehicle,
          vehicle_id: slugify(vehicle.vehicle_id),
          brand: { ...vehicle.brand, slug: slugify(vehicle.brand.slug) },
          model: { ...vehicle.model, slug: slugify(vehicle.model.slug) },
          trim: vehicle.trim ? { ...vehicle.trim, slug: slugify(vehicle.trim.slug || vehicle.trim.name) } : undefined,
          market: {
            ...vehicle.market,
            display_currency: String(vehicle.market.display_currency).toUpperCase(),
            settlement_currency: String(vehicle.market.settlement_currency).toUpperCase()
          }
        }
      };
    });

  const unknownBrands = models
    .map((model) => model.brandSlug)
    .filter((slug) => !brands.some((brand) => brand.slug === slug));

  await writeFile(path.join(OUT, 'brands.json'), `${JSON.stringify(brands, null, 2)}\n`, 'utf8');
  await writeFile(path.join(OUT, 'models.json'), `${JSON.stringify(models, null, 2)}\n`, 'utf8');
  await writeFile(path.join(OUT, 'vehicles.json'), `${JSON.stringify(vehicles, null, 2)}\n`, 'utf8');

  console.log(`Normalized: ${brands.length} brands, ${models.length} models, ${vehicles.length} vehicles.`);
  console.log(`Output: ${path.relative(ROOT, OUT)}`);

  if (unknownBrands.length > 0) {
    console.warn(`Models reference unknown brands: ${[...new Set(unknownBrands)].join(', ')}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
