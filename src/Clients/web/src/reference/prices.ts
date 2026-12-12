import { fetchListings } from '../api/listings';

/** A reference price for a vehicle, resolved from its public Commerce listing. */
export interface ReferencePrice {
  amount: number | null;
  currency: string;
  verified: boolean;
  source: string | null;
}

export type ReferencePriceMap = Record<string, ReferencePrice>;

/**
 * The storefront card reads its price from the public reference listings (Commerce),
 * not from Catalog, which owns no price (ADR-006). Only listings with a priced,
 * non-concept vehicle are indexed; the amounts stay labelled as reference prices.
 */
export async function fetchReferencePriceMap(signal?: AbortSignal): Promise<ReferencePriceMap> {
  const page = await fetchListings(signal);
  const map: ReferencePriceMap = {};

  for (const listing of page.items) {
    if (listing.concept || listing.vehicleId in map) {
      continue;
    }

    map[listing.vehicleId] = {
      amount: listing.price.amount,
      currency: listing.price.currency || listing.currency || 'USD',
      verified: listing.price.verified,
      source: listing.price.source,
    };
  }

  return map;
}
