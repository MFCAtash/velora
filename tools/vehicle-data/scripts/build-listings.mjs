#!/usr/bin/env node
/**
 * Builds one draft sale listing per vehicle, preserving anything a human has
 * already supplied (images, price breakdown, status, notes).
 *
 * A rebuild must never silently wipe verified work, so this script merges the
 * existing listing into the freshly derived one instead of replacing it.
 */
import { paths, readJson, writeJson } from './lib/files.mjs';
import { loadManifest, mediaStats, syncListings } from './lib/media.mjs';

const seed = await readJson(paths.vehicles);
const existing = await readJson(paths.listingsFile, []);
const existingByVehicle = new Map(existing.map((listing) => [listing.vehicle_id, listing]));
const manifest = await loadManifest();

const listings = seed.map((doc) => {
  const vehicle = doc.vehicle;
  const previous = existingByVehicle.get(vehicle.vehicle_id);
  const isConcept =
    vehicle.vehicle_id.includes('concept') ||
    vehicle.body_type?.toLowerCase().includes('concept') ||
    vehicle.provenance?.notes?.toLowerCase().includes('concept');

  const reference = vehicle.market?.base_price ?? null;
  const previousPrice = previous?.price ?? {};

  // `draft` was the legacy default. New and migrated listings are published as public
  // reference offerings; the price they carry is still unverified and unsellable, and
  // the sale-activation gates are the only path back to `active`. Any other explicit
  // status (active, paused, archived) is preserved.
  const previousStatus = previous?.status;
  const status = isConcept
    ? 'draft'
    : !previousStatus || previousStatus === 'draft'
      ? 'reference'
      : previousStatus;

  return {
    listing_id: `lst_${vehicle.vehicle_id}`,
    vehicle_id: vehicle.vehicle_id,
    listing_type: isConcept ? 'concept' : 'sale',
    status,
    markets: previous?.markets ?? ['US', 'EU'],
    source_market: vehicle.market?.country ?? null,
    currency: 'USD',
    concept: isConcept,
    sellable: isConcept ? false : previousPrice.sellable ?? false,
    price: {
      amount: previousPrice.amount ?? reference,
      type: previousPrice.type ?? 'reference',
      currency: 'USD',
      verified: previousPrice.verified ?? false,
      base_price: previousPrice.base_price ?? reference,
      market_price: previousPrice.market_price ?? null,
      estimated_landed_price: previousPrice.estimated_landed_price ?? null,
      final_price_usd: previousPrice.final_price_usd ?? null,
      source:
        previousPrice.source ??
        vehicle.market?.price_source ??
        'VELOXIA reference document; not verified',
      updated_at: previousPrice.updated_at ?? vehicle.market?.price_updated_at ?? null,
      is_estimated: previousPrice.is_estimated ?? false,
      sellable: isConcept ? false : previousPrice.sellable ?? false,
      verified_by: previousPrice.verified_by ?? null,
      verified_at: previousPrice.verified_at ?? null,
      destination_country: previousPrice.destination_country ?? null,
      fx: previousPrice.fx ?? null,
      variants: previousPrice.variants ?? [],
      verification: previousPrice.verification ?? {
        verified: false,
        verifiedBy: null,
        verifiedAt: null,
        reasons: ['no verified price ingested'],
      },
    },
    images: previous?.images ?? [],
    image_mapping_status: previous?.image_mapping_status ?? 'unmapped',
    readiness: previous?.readiness ?? null,
    provenance: {
      verification_status: vehicle.provenance?.verification_status ?? 'Unverified',
      source_name: vehicle.provenance?.source_name ?? null,
    },
    notes: previous?.notes ?? null,
  };
});

syncListings(manifest, listings);

await writeJson(paths.listingsFile, listings);
const stats = mediaStats(manifest);
const referenceCount = listings.filter((listing) => listing.status === 'reference').length;
console.log(
  `listings: ${listings.length} listings (${referenceCount} reference, ` +
    `${listings.filter((listing) => listing.concept).length} concept); mapped images=${stats.mapped}`
);
