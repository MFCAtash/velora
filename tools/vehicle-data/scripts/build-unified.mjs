#!/usr/bin/env node
/**
 * Regenerates data/veloxia-30.unified.json from the canonical files.
 * It is a read-only projection for humans/tools; it is not a source of truth.
 */
import path from 'node:path';
import { paths, readJson, writeJson } from './lib/files.mjs';

const seed = await readJson(paths.vehicles);
const listings = await readJson(paths.listingsFile);
const manifest = await readJson(paths.manifest);
const readiness = await readJson(paths.readiness, { vehicles: [] });

const listingByVehicle = new Map(listings.map((listing) => [listing.vehicle_id, listing]));
const readinessByVehicle = new Map((readiness.vehicles ?? []).map((entry) => [entry.vehicle_id, entry]));

const items = seed.map((doc) => {
  const vehicle = doc.vehicle;
  return {
    vehicle,
    listing: listingByVehicle.get(vehicle.vehicle_id) ?? null,
    readiness: readinessByVehicle.get(vehicle.vehicle_id) ?? null,
    images: manifest.images.filter((image) => image.carId === vehicle.vehicle_id),
    honest: {
      verified: vehicle.provenance?.verification_status === 'Verified',
      priceVerified: listingByVehicle.get(vehicle.vehicle_id)?.price?.verified === true,
      dbApplied: false,
      imageVerified: manifest.images.some(
        (image) => image.carId === vehicle.vehicle_id && image.verified === true
      ),
      adr006NoPriceListingInCatalog: true,
    },
  };
});

await writeJson(path.join(paths.root, 'data', 'veloxia-30.unified.json'), {
  generatedAt: new Date().toISOString(),
  count: items.length,
  note:
    'Unified projection. NOT verified, NOT applied to the database, images are user-asserted and not pixel-verified. ' +
    'Catalog has no price/listing per ADR-006.',
  items,
});

console.log(`unified: ${items.length} vehicles`);
