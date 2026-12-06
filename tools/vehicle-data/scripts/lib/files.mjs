import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Repository root, resolved from this file rather than the current directory. */
export const ROOT = path.resolve(HERE, '../../../..');

export const paths = {
  root: ROOT,
  seed: path.join(ROOT, 'data', 'seed'),
  vehicles: path.join(ROOT, 'data', 'seed', 'vehicles.sample.json'),
  brands: path.join(ROOT, 'data', 'seed', 'brands.json'),
  models: path.join(ROOT, 'data', 'seed', 'models.json'),
  specs: path.join(ROOT, 'data', 'specs'),
  media: path.join(ROOT, 'data', 'media'),
  manifest: path.join(ROOT, 'data', 'media', 'manifest.json'),
  listings: path.join(ROOT, 'data', 'listings'),
  listingsFile: path.join(ROOT, 'data', 'listings', 'veloxia-30.listings.json'),
  priceInput: path.join(ROOT, 'data', 'listings', 'price-input.csv'),
  priceTemplate: path.join(ROOT, 'data', 'listings', 'price-input.template.csv'),
  priceBook: path.join(ROOT, 'data', 'listings', 'price-book.json'),
  priceReport: path.join(ROOT, 'data', 'listings', 'price-ingest-report.json'),
  variants: path.join(ROOT, 'data', 'listings', 'variants.json'),
  readiness: path.join(ROOT, 'data', 'readiness.json'),
  readinessDoc: path.join(ROOT, 'docs', 'data', 'readiness.md'),
  conflicts: path.join(ROOT, 'data', 'media', 'conflicts.json'),
  conflictCandidates: path.join(ROOT, 'data', 'media', 'conflict-candidates.json'),
  conflictResolution: path.join(ROOT, 'data', 'media', 'conflicts.resolution.json'),
  conflictsDoc: path.join(ROOT, 'docs', 'data', 'image-conflicts.md'),
  legalApprovals: path.join(ROOT, 'data', 'legal', 'approvals.json'),
  dbApplyMarker: path.join(ROOT, 'artifacts', 'db-apply.json'),
  normalizedVehicles: path.join(ROOT, 'dist', 'normalized', 'vehicles.json'),
};

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) {
      return fallback;
    }
    throw error;
  }
}

export async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function readText(file, fallback) {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) {
      return fallback;
    }
    throw error;
  }
}

export async function writeText(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, value, 'utf8');
}

/** Converts a vehicle id (or arbitrary text) into a stable, filesystem-safe key. */
export function slugKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
