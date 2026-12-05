#!/usr/bin/env node
/**
 * Applies user-asserted image->car mapping. This model cannot view images; we trust the user's
 * statement, NOT verify pixels. No commercial-license check (per user). We do not claim content.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const MEDIA = path.join(ROOT, 'data', 'media');
const LISTINGS = path.join(ROOT, 'data', 'listings', 'veloxia-30.listings.json');

const mappingFile = process.argv[2] ? path.resolve(process.argv[2]) : path.join(MEDIA, 'mapping.user.json');
const mappings = JSON.parse(await readFile(mappingFile, 'utf8'));

const manifestPath = path.join(MEDIA, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

const byName = new Map();
for (const image of manifest.images) {
  image.mappingStatus = image.mappingStatus ?? 'unmapped';
  byName.set(image.originalName, image);
}

for (const m of mappings) {
  const image = byName.get(m.originalName);
  if (!image) { console.warn(`apply-image-mapping: not in raw, skipped ${m.originalName}`); continue; }
  image.mappingStatus = 'mapped';
  image.carId = m.carId ?? null;
  image.listingId = m.listingId ?? (m.carId ? `lst_${m.carId}` : null);
  image.angle = m.angle ?? null;
  image.source = m.source ?? 'user-supplied';
  image.license = m.license ?? 'not-required'; // no commercial-license check per user
  image.mappedBy = 'user';
  image.verified = false; // model cannot view image; user-asserted, not pixel-verified
  image.note = m.note ?? 'User-asserted mapping; model cannot view image; content not verified.';
}

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

// Attach mapped images to the matching listing.
try {
  const listings = JSON.parse(await readFile(LISTINGS, 'utf8'));
  for (const listing of listings) {
    const imgs = manifest.images
      .filter((i) => i.carId === listing.vehicle_id && i.mappingStatus === 'mapped')
      .map((i) => ({ file: i.file, originalName: i.originalName, angle: i.angle ?? null, source: i.source, verified: false }));
    listing.images = imgs;
    listing.image_mapping_status = imgs.length > 0 ? 'mapped' : 'unmapped';
  }
  await writeFile(LISTINGS, `${JSON.stringify(listings, null, 2)}\n`, 'utf8');
} catch (e) {
  console.warn('apply-image-mapping: listing update skipped', e.message);
}

console.log(`apply-image-mapping: applied ${mappings.length} mapping(s)`);
