#!/usr/bin/env node
/**
 * Re-applies every `data/media/mapping.*.json` file to the manifest, listings
 * and seed. Run this after `build-veloxia-30.mjs`, which intentionally resets
 * the seed to its base state.
 */
import { paths, readJson, writeJson } from './lib/files.mjs';
import {
  applyMappings,
  detectConflicts,
  loadManifest,
  loadMappingFiles,
  mediaStats,
  saveManifest,
  syncListings,
  syncSeedMedia,
} from './lib/media.mjs';

const manifest = await loadManifest();
const { files, mappings } = await loadMappingFiles();

const applied = applyMappings(manifest, mappings);
await saveManifest(manifest);

const listings = await readJson(paths.listingsFile);
syncListings(manifest, listings);
await writeJson(paths.listingsFile, listings);

const seed = await readJson(paths.vehicles);
syncSeedMedia(seed, manifest);
await writeJson(paths.vehicles, seed);

const stats = mediaStats(manifest);
const conflicts = await detectConflicts();

const skipped = applied.filter((entry) => !entry.applied);
console.log(
  `sync-media: files=${files.length} mappings=${mappings.length} applied=${applied.length - skipped.length} ` +
    `mapped=${stats.mapped} unmapped=${stats.unmapped} cars=${stats.carsWithImages} conflicts=${conflicts.unresolvedCount}`
);
for (const entry of skipped) {
  console.warn(`sync-media: skipped ${entry.originalName} (${entry.reason})`);
}
