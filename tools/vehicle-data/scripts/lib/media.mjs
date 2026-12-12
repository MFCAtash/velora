import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { paths, readJson, writeJson, writeText } from './files.mjs';

/** ASCII-normalises Persian/Arabic digits so filenames can be matched safely. */
export function asciiDigits(value) {
  return String(value ?? '').replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export async function loadManifest() {
  return readJson(paths.manifest);
}

export async function saveManifest(manifest) {
  await writeJson(paths.manifest, manifest);
}

/** Applies a mapping array to the manifest. `carId: null` explicitly unmaps an image. */
export function applyMappings(manifest, mappings) {
  const byName = new Map(manifest.images.map((image) => [image.originalName, image]));
  const applied = [];

  for (const mapping of mappings) {
    const image = byName.get(mapping.originalName);
    if (!image) {
      applied.push({ ...mapping, applied: false, reason: 'not-in-manifest' });
      continue;
    }

    if (mapping.carId === null) {
      image.mappingStatus = 'unmapped';
      image.carId = null;
      image.listingId = null;
      image.angle = null;
      image.mappedBy = mapping.mappedBy ?? 'user';
      image.verified = false;
      image.note = mapping.note ?? 'Explicitly unmapped by user during conflict resolution.';
      applied.push({ ...mapping, applied: true });
      continue;
    }

    image.mappingStatus = 'mapped';
    image.carId = mapping.carId;
    image.listingId = mapping.listingId ?? `lst_${mapping.carId}`;
    image.angle = mapping.angle ?? null;
    image.source = mapping.source ?? 'user-supplied';
    image.license = mapping.license ?? 'not-required';
    image.mappedBy = mapping.mappedBy ?? 'user';
    image.verified = mapping.verified === true;
    image.verifiedBy = mapping.verifiedBy ?? null;
    image.verifiedAt = mapping.verifiedAt ?? null;
    if (mapping.credit) image.credit = mapping.credit;
    if (mapping.sourceUrl) image.source_url = mapping.sourceUrl;
    if (mapping.cover === true) image.cover = true;
    else if (mapping.cover === false) delete image.cover;
    image.note = mapping.note ?? 'User-asserted mapping; model cannot view image; content not verified.';
    applied.push({ ...mapping, applied: true });
  }

  return applied;
}

/** Cover images first (stable for the rest), so media[0] is always the catalog cover. */
export function coverFirst(images) {
  return [...images].sort((a, b) => Number(b.cover === true) - Number(a.cover === true));
}

/** Rebuilds `listing.images` and `image_mapping_status` from the manifest. */
export function syncListings(manifest, listings) {
  for (const listing of listings) {
    const images = coverFirst(manifest.images
      .filter((image) => image.carId === listing.vehicle_id && image.mappingStatus === 'mapped'))
      .map((image) => ({
        file: image.file,
        originalName: image.originalName,
        angle: image.angle ?? null,
        source: image.source ?? 'user-supplied',
        license: image.license ?? 'not-required',
        ...(image.credit ? { credit: image.credit } : {}),
        ...(image.source_url ? { sourceUrl: image.source_url } : {}),
        mappedBy: image.mappedBy ?? 'user',
        verified: image.verified === true,
        verifiedBy: image.verifiedBy ?? null,
      }));

    listing.images = images;
    listing.image_mapping_status = images.length > 0 ? 'mapped' : 'unmapped';
  }
  return listings;
}

/**
 * Copies mapped images into `vehicle.media` in the seed. The model cannot see
 * pixels, so `angle` falls back to the honest value `unreviewed` and every
 * entry stays `verified: false` unless a human review file says otherwise.
 */
export function syncSeedMedia(seed, manifest) {
  const byCar = new Map();
  for (const image of manifest.images) {
    if (image.mappingStatus !== 'mapped' || !image.carId) {
      continue;
    }
    const list = byCar.get(image.carId) ?? [];
    list.push(image);
    byCar.set(image.carId, list);
  }

  for (const doc of seed) {
    const vehicle = doc.vehicle;
    const images = coverFirst(byCar.get(vehicle.vehicle_id) ?? []);
    vehicle.media = images.map((image, index) => ({
      type: 'image',
      angle: image.angle ?? 'unreviewed',
      file: `/media/${image.file.replace(/\\/g, '/')}`,
      alt: `${vehicle.brand.name} ${vehicle.model.name} ${vehicle.model_year} — user-supplied image ${index + 1} (content not verified)`,
      credit: image.credit ?? image.source ?? 'user-supplied',
      license: image.license ?? 'not-required',
      license_expires_at: null,
      source_url: image.source_url ?? null,
      original_name: image.originalName,
      mapped_by: image.mappedBy ?? 'user',
      verified: image.verified === true,
      verified_by: image.verifiedBy ?? null,
      note: image.note ?? null,
    }));
  }

  return seed;
}

export function mediaStats(manifest) {
  const mapped = manifest.images.filter((image) => image.mappingStatus === 'mapped');
  const byCar = new Map();
  for (const image of mapped) {
    byCar.set(image.carId, (byCar.get(image.carId) ?? 0) + 1);
  }
  return {
    total: manifest.images.length,
    mapped: mapped.length,
    unmapped: manifest.images.length - mapped.length,
    verified: mapped.filter((image) => image.verified === true).length,
    carsWithImages: byCar.size,
    byCar: Object.fromEntries([...byCar.entries()].sort(([a], [b]) => a.localeCompare(b))),
  };
}

/** Reads every `mapping.*.json` file and detects the same file claimed twice. */
export async function loadMappingFiles(mediaDir = paths.media) {
  const { readdir } = await import('node:fs/promises');
  const files = (await readdir(mediaDir)).filter(
    (name) => name.startsWith('mapping.') && name.endsWith('.json') && name !== 'mapping.conflicts.json'
  );

  const claims = new Map();
  const mappings = [];
  for (const file of files) {
    const entries = JSON.parse(await readFile(path.join(mediaDir, file), 'utf8'));
    for (const entry of entries) {
      mappings.push({ ...entry, mappingFile: file });
      const list = claims.get(entry.originalName) ?? [];
      list.push({ file, carId: entry.carId ?? null });
      claims.set(entry.originalName, list);
    }
  }

  const duplicates = [...claims.entries()]
    .filter(([, list]) => new Set(list.map((claim) => claim.carId)).size > 1)
    .map(([originalName, list]) => ({ originalName, claims: list }));

  return { files, mappings, claims, duplicates };
}

/** Detects the user-flagged ambiguous images against the manifest. */
export async function detectConflicts() {
  const manifest = await loadManifest();
  const candidates = (await readJson(paths.conflictCandidates)).candidates;
  const resolutions = await readJson(paths.conflictResolution, { description: '', resolutions: [] });
  const resolutionBySuffix = new Map(
    (resolutions.resolutions ?? []).map((entry) => [entry.suffix, entry])
  );

  const conflicts = [];
  for (const candidate of candidates) {
    const matches = manifest.images.filter((image) =>
      asciiDigits(image.originalName).includes(candidate.suffix)
    );

    for (const image of matches) {
      const resolution = resolutionBySuffix.get(candidate.suffix);
      const resolved = Boolean(
        resolution &&
          resolution.resolvedBy &&
          resolution.resolvedAt &&
          Object.prototype.hasOwnProperty.call(resolution, 'resolvedCarId') &&
          resolution.resolvedCarId !== undefined
      );
      conflicts.push({
        suffix: candidate.suffix,
        originalName: image.originalName,
        currentCarId: image.carId ?? null,
        candidates: candidate.candidates,
        notes: candidate.notes,
        resolved: Boolean(resolved),
        resolvedCarId: resolved ? resolution.resolvedCarId : null,
        resolvedBy: resolved ? resolution.resolvedBy ?? null : null,
        resolvedAt: resolved ? resolution.resolvedAt ?? null : null,
      });
    }
  }

  const duplicateMappings = (await loadMappingFiles()).duplicates;
  const payload = {
    generatedAt: new Date().toISOString(),
    note: 'Unresolved conflicts block readiness. The model cannot view images; resolution is a human decision.',
    unresolvedCount: conflicts.filter((conflict) => !conflict.resolved).length,
    conflicts,
    duplicateMappings,
  };

  await writeJson(paths.conflicts, payload);
  await writeText(paths.conflictsDoc, renderConflictsDoc(payload));
  return payload;
}

function renderConflictsDoc(payload) {
  const lines = [
    '# Image conflicts',
    '',
    '> Generated by `tools/vehicle-data/scripts/detect-image-conflicts.mjs`. Do not edit by hand.',
    '',
    `- Generated: ${payload.generatedAt}`,
    `- Unresolved: **${payload.unresolvedCount}**`,
    `- Duplicate mappings: **${payload.duplicateMappings.length}**`,
    '',
    'The model cannot view images. Resolve each row by editing `data/media/conflicts.resolution.json`,',
    'then run `node tools/vehicle-data/scripts/resolve-image-conflicts.mjs`.',
    '',
    '| File | Current | Candidates | Status |',
    '| --- | --- | --- | --- |',
  ];

  for (const conflict of payload.conflicts) {
    const status = conflict.resolved
      ? `resolved → ${conflict.resolvedCarId ?? 'unmapped'} (${conflict.resolvedBy ?? 'unknown'})`
      : '**unresolved**';
    lines.push(
      `| \`${conflict.originalName}\` | ${conflict.currentCarId ?? '—'} | ${conflict.candidates.join(' / ')} | ${status} |`
    );
  }

  if (payload.duplicateMappings.length > 0) {
    lines.push('', '## Duplicate mappings', '');
    for (const duplicate of payload.duplicateMappings) {
      lines.push(
        `- \`${duplicate.originalName}\`: ${duplicate.claims.map((claim) => `${claim.carId} (${claim.file})`).join(', ')}`
      );
    }
  }

  lines.push('');
  return `${lines.join('\n')}\n`;
}

export { paths };
