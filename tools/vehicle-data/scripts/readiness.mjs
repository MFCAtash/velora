#!/usr/bin/env node
/**
 * Computes the per-vehicle activation gates and writes an auditable report.
 *
 * A listing may become `active` only when every gate passes:
 *   spec · price · images · provenance · legal · database apply
 * Concept cars are never sellable and therefore never activate.
 *
 * Run `node tools/vehicle-data/scripts/readiness.mjs --activate` to promote
 * listings that genuinely pass every gate. Without the flag the report is
 * read-only, which is the safe default.
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { paths, readJson, writeJson, writeText } from './lib/files.mjs';
import { detectConflicts, loadManifest, mediaStats } from './lib/media.mjs';

const MIN_IMAGES = 8;

const seed = await readJson(paths.vehicles);
const listings = await readJson(paths.listingsFile);
const listingByVehicle = new Map(listings.map((listing) => [listing.vehicle_id, listing]));
const manifest = await loadManifest();
const stats = mediaStats(manifest);
const conflicts = await detectConflicts();
const legal = await readJson(paths.legalApprovals, { approvals: {} });
const dbApply = await readJson(paths.dbApplyMarker, null);
const specs = await loadSpecs();

const conflictsByCar = new Map();
for (const conflict of conflicts.conflicts) {
  if (conflict.resolved) {
    continue;
  }
  for (const carId of conflict.candidates) {
    const list = conflictsByCar.get(carId) ?? [];
    list.push(conflict.suffix);
    conflictsByCar.set(carId, list);
  }
}

const vehicles = [];
for (const doc of seed) {
  const vehicle = doc.vehicle;
  const listing = listingByVehicle.get(vehicle.vehicle_id);
  const spec = specs.get(vehicle.vehicle_id) ?? null;
  const images = manifest.images.filter(
    (image) => image.carId === vehicle.vehicle_id && image.mappingStatus === 'mapped'
  );
  const verifiedImages = images.filter((image) => image.verified === true);
  const approval = legal.approvals?.[vehicle.vehicle_id] ?? null;
  const isConcept = Boolean(listing?.concept) || vehicle.vehicle_id.includes('concept');

  const gates = {
    spec: {
      passed: Boolean(spec),
      detail: spec ? 'reference spec file present' : 'no data/specs entry',
    },
    price: {
      passed: Boolean(
        listing?.price?.verified === true &&
          listing.price.base_price != null &&
          listing.price.market_price != null &&
          listing.price.estimated_landed_price != null
      ),
      detail: listing?.price?.verified
        ? 'verified price with base/market/landed'
        : `price not verified (${listing?.price?.verification?.reasons?.join('; ') || 'reference only'})`,
    },
    images: {
      passed: images.length >= MIN_IMAGES && verifiedImages.length === images.length && images.length > 0,
      detail: `${images.length} mapped / ${verifiedImages.length} human-verified; minimum ${MIN_IMAGES}`,
    },
    provenance: {
      passed:
        vehicle.provenance?.verification_status === 'Verified' && Boolean(vehicle.provenance?.verified_at),
      detail:
        vehicle.provenance?.verification_status === 'Verified'
          ? `verified at ${vehicle.provenance.verified_at}`
          : 'spec provenance is Unverified',
    },
    legal: {
      passed: isConcept || Boolean(approval?.approved && approval?.approvedBy && approval?.approvedAt),
      detail: isConcept
        ? 'concept listing — sale approval not applicable'
        : approval?.approved
          ? `approved by ${approval.approvedBy}`
          : 'no legal approval record',
    },
    database: {
      passed: Boolean(dbApply?.applied === true),
      detail: dbApply?.applied
        ? `applied at ${dbApply.appliedAt ?? 'unknown'}`
        : 'database apply marker missing (artifacts/db-apply.json)',
    },
    imageConflicts: {
      passed: (conflictsByCar.get(vehicle.vehicle_id)?.length ?? 0) === 0,
      detail:
        (conflictsByCar.get(vehicle.vehicle_id)?.length ?? 0) === 0
          ? 'no unresolved conflict'
          : `unresolved: ${conflictsByCar.get(vehicle.vehicle_id).join(', ')}`,
    },
  };

  const blocking = Object.entries(gates)
    .filter(([, gate]) => !gate.passed)
    .map(([name]) => name);
  const ready = !isConcept && blocking.length === 0;

  const entry = {
    vehicle_id: vehicle.vehicle_id,
    brand: vehicle.brand.name,
    model: vehicle.model.name,
    concept: isConcept,
    sellable: !isConcept,
    ready,
    status: isConcept ? 'concept' : ready ? 'ready' : 'blocked',
    gates,
    blocking,
    imageCount: images.length,
    verifiedImageCount: verifiedImages.length,
    specFile: spec ? spec.__file : null,
  };
  vehicles.push(entry);

  if (listing) {
    listing.readiness = {
      ready,
      status: entry.status,
      blocking,
      computedAt: new Date().toISOString(),
    };
  }
}

const activate = process.argv.includes('--activate');
let activated = 0;
if (activate) {
  for (const listing of listings) {
    const entry = vehicles.find((candidate) => candidate.vehicle_id === listing.vehicle_id);
    if (!entry) {
      continue;
    }
    if (entry.ready && listing.status !== 'active') {
      listing.status = 'active';
      activated += 1;
    } else if (!entry.ready && listing.status === 'active') {
      // An activated listing that no longer passes every gate is republished as a
      // public reference offering (visible, unsellable, unverified price) rather than
      // left appearing to be a cleared sale. It is never silently hidden.
      listing.status = 'reference';
    }
  }
  await writeJson(paths.listingsFile, listings);
}

const payload = {
  generatedAt: new Date().toISOString(),
  minimumImages: MIN_IMAGES,
  activateRequested: activate,
  activated,
  totals: {
    vehicles: vehicles.length,
    ready: vehicles.filter((entry) => entry.ready).length,
    blocked: vehicles.filter((entry) => entry.status === 'blocked').length,
    concept: vehicles.filter((entry) => entry.concept).length,
    mappedImages: stats.mapped,
    verifiedImages: stats.verified,
    unresolvedConflicts: conflicts.unresolvedCount,
  },
  vehicles,
};

await writeJson(paths.readiness, payload);
await writeText(paths.readinessDoc, renderDoc(payload));

console.log(
  `readiness: ready=${payload.totals.ready} blocked=${payload.totals.blocked} concept=${payload.totals.concept}` +
    ` mappedImages=${stats.mapped} verifiedImages=${stats.verified} conflicts=${conflicts.unresolvedCount}` +
    (activate ? ` activated=${activated}` : '')
);

async function loadSpecs() {
  const map = new Map();
  let files = [];
  try {
    files = (await readdir(paths.specs)).filter((name) => name.endsWith('.json'));
  } catch {
    return map;
  }
  for (const file of files) {
    const spec = await readJson(path.join(paths.specs, file));
    if (spec?.vehicle_id) {
      map.set(spec.vehicle_id, { ...spec, __file: `data/specs/${file}` });
    }
  }
  return map;
}

function renderDoc(payload) {
  const lines = [
    '# Readiness',
    '',
    '> Generated by `tools/vehicle-data/scripts/readiness.mjs`. Do not edit by hand.',
    '',
    `- Generated: ${payload.generatedAt}`,
    `- Vehicles: ${payload.totals.vehicles}`,
    `- Ready to activate: **${payload.totals.ready}**`,
    `- Blocked: **${payload.totals.blocked}**`,
    `- Concept (not sellable): **${payload.totals.concept}**`,
    `- Images mapped: ${payload.totals.mappedImages} (human-verified: ${payload.totals.verifiedImages})`,
    `- Unresolved image conflicts: ${payload.totals.unresolvedConflicts}`,
    '',
    '| Vehicle | Status | Blocking gates |',
    '| --- | --- | --- |',
  ];

  for (const entry of payload.vehicles) {
    lines.push(
      `| \`${entry.vehicle_id}\` | ${entry.status} | ${entry.blocking.length > 0 ? entry.blocking.join(', ') : '—'} |`
    );
  }

  lines.push(
    '',
    '## Gates',
    '',
    '| Gate | Requirement |',
    '| --- | --- |',
    '| spec | A reference spec file exists in `data/specs/`. |',
    '| price | `price.verified` with base + market + estimated landed. |',
    `| images | At least ${payload.minimumImages} mapped images, all human-verified. |`,
    '| provenance | Spec provenance is `Verified` with `verified_at`. |',
    '| legal | `data/legal/approvals.json` approves the vehicle (concept exempt). |',
    '| database | `artifacts/db-apply.json` records a successful apply. |',
    '| imageConflicts | No unresolved entry in `data/media/conflicts.json`. |',
    '',
    'Run with `--activate` only after every gate passes; the script refuses to',
    'promote a listing that is blocked.',
    ''
  );

  return `${lines.join('\n')}\n`;
}
