#!/usr/bin/env node
/**
 * Applies a user-asserted image → car mapping.
 *
 * This model cannot view images, so the mapping is trusted as a user assertion
 * and never pixel-verified. Applying a mapping also refreshes:
 *   - data/media/manifest.json (mapping state)
 *   - data/listings/veloxia-30.listings.json (listing images)
 *   - data/seed/vehicles.sample.json (vehicle.media, so data:build reports images)
 */
import path from 'node:path';
import { paths, readJson, writeJson } from './lib/files.mjs';
import {
  applyMappings,
  detectConflicts,
  loadManifest,
  mediaStats,
  saveManifest,
  syncListings,
  syncSeedMedia,
} from './lib/media.mjs';

const mappingFile = process.argv[2] ? path.resolve(process.argv[2]) : path.join(paths.media, 'mapping.user.json');
const mappings = await readJson(mappingFile);

const manifest = await loadManifest();
const applied = applyMappings(manifest, mappings);
const skipped = applied.filter((entry) => !entry.applied);

await saveManifest(manifest);

const listings = await readJson(paths.listingsFile);
syncListings(manifest, listings);
await writeJson(paths.listingsFile, listings);

const seed = await readJson(paths.vehicles);
syncSeedMedia(seed, manifest);
await writeJson(paths.vehicles, seed);

const stats = mediaStats(manifest);
await detectConflicts();

console.log(`apply-image-mapping: applied ${applied.length - skipped.length} mapping(s)`);
if (skipped.length > 0) {
  for (const entry of skipped) {
    console.warn(`apply-image-mapping: skipped ${entry.originalName} (${entry.reason})`);
  }
}
console.log(
  `apply-image-mapping: media total=${stats.total} mapped=${stats.mapped} unmapped=${stats.unmapped} cars=${stats.carsWithImages}`
);
