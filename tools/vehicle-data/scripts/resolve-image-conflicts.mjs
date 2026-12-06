#!/usr/bin/env node
/**
 * Applies human conflict resolutions from data/media/conflicts.resolution.json.
 *
 * A resolution is only applied when both `resolvedBy` and `resolvedAt` are set,
 * which keeps the audit trail honest. Resolved images are removed from every
 * per-car mapping file and re-added to data/media/mapping.resolved.json so a
 * later per-car run cannot silently undo the decision.
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { paths, readJson, writeJson } from './lib/files.mjs';
import {
  asciiDigits,
  applyMappings,
  detectConflicts,
  loadManifest,
  mediaStats,
  saveManifest,
  syncListings,
  syncSeedMedia,
} from './lib/media.mjs';

const resolutionDoc = await readJson(paths.conflictResolution);
const manifest = await loadManifest();
const byName = new Map(manifest.images.map((image) => [image.originalName, image]));

const mappingFiles = (await readdir(paths.media)).filter(
  (name) => name.startsWith('mapping.') && name.endsWith('.json') && name !== 'mapping.resolved.json'
);

const overlayPath = path.join(paths.media, 'mapping.resolved.json');
const overlay = await readJson(overlayPath, []);
const overlayByName = new Map(overlay.map((entry) => [entry.originalName, entry]));

let appliedCount = 0;
let skippedCount = 0;

for (const resolution of resolutionDoc.resolutions ?? []) {
  if (!resolution.resolvedBy || !resolution.resolvedAt) {
    skippedCount += 1;
    continue;
  }

  const image = manifest.images.find((candidate) =>
    asciiDigits(candidate.originalName).includes(String(resolution.suffix))
  );
  if (!image) {
    console.warn(`resolve-image-conflicts: no image found for suffix ${resolution.suffix}`);
    continue;
  }

  // Remove the image from every per-car mapping file so old claims cannot win.
  for (const file of mappingFiles) {
    const filePath = path.join(paths.media, file);
    const entries = await readJson(filePath);
    const filtered = entries.filter((entry) => entry.originalName !== image.originalName);
    if (filtered.length !== entries.length) {
      await writeJson(filePath, filtered);
    }
  }

  if (resolution.resolvedCarId === null) {
    applyMappings(manifest, [
      {
        originalName: image.originalName,
        carId: null,
        mappedBy: resolution.resolvedBy,
        note: `Conflict resolved as unmapped by ${resolution.resolvedBy} at ${resolution.resolvedAt}.`,
      },
    ]);
    overlayByName.delete(image.originalName);
  } else {
    const mapping = {
      originalName: image.originalName,
      carId: resolution.resolvedCarId,
      angle: resolution.angle ?? null,
      source: 'user-supplied',
      license: 'not-required',
      mappedBy: resolution.resolvedBy,
      note: `Conflict resolved by ${resolution.resolvedBy} at ${resolution.resolvedAt}. ${resolution.notes ?? ''}`.trim(),
    };
    applyMappings(manifest, [mapping]);
    overlayByName.set(image.originalName, mapping);
  }
  appliedCount += 1;
}

await saveManifest(manifest);
await writeJson(overlayPath, [...overlayByName.values()]);

const listings = await readJson(paths.listingsFile);
syncListings(manifest, listings);
await writeJson(paths.listingsFile, listings);

const seed = await readJson(paths.vehicles);
syncSeedMedia(seed, manifest);
await writeJson(paths.vehicles, seed);

const stats = mediaStats(manifest);
const conflicts = await detectConflicts();

console.log(
  `resolve-image-conflicts: applied=${appliedCount} pending=${skippedCount} mapped=${stats.mapped} unresolved=${conflicts.unresolvedCount}`
);
