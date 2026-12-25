import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dataProblems } from './inspect.mjs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));

function seedCounts() {
  const vehicles = readJson('../../../data/seed/vehicles.sample.json');
  const listings = readJson('../../../data/listings/veloxia-30.listings.json');
  return {
    'catalog.vehicles': vehicles.length,
    'catalog.vehicle_media': vehicles.reduce((total, doc) => total + (doc.vehicle?.media?.length ?? 0), 0),
    'commerce.listings': listings.length,
    'commerce.listing_images': listings.reduce((total, listing) => total + (listing.images?.length ?? 0), 0),
  };
}

test('strict seed expectations match the committed seed and listing data', () => {
  assert.deepEqual(dataProblems({ counts: seedCounts() }), []);
});

test('strict seed gate reports drift from the expected counts', () => {
  const counts = { ...seedCounts(), 'catalog.vehicles': 30, 'catalog.vehicle_media': 84 };
  assert.deepEqual(dataProblems({ counts }), [
    'catalog.vehicles: 30 rows (expected 29)',
    'catalog.vehicle_media: 84 rows (expected 105)',
  ]);
});

test('strict seed gate reports missing tables instead of treating them as zero', () => {
  assert.deepEqual(dataProblems({ counts: {} }), [
    'catalog.vehicles: missing (expected 29)',
    'catalog.vehicle_media: missing (expected 105)',
    'commerce.listings: missing (expected 29)',
    'commerce.listing_images: missing (expected 105)',
  ]);
});
