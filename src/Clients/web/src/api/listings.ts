export interface ListingImage {
  file: string;
  originalName: string;
  angle: string;
  source: string;
  license: string;
  verified: boolean;
  verifiedBy: string | null;
}

export interface ListingPrice {
  amount: number | null;
  basePrice: number | null;
  marketPrice: number | null;
  estimatedLandedPrice: number | null;
  finalPriceUsd: number | null;
  currency: string;
  verified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  source: string | null;
  updatedAt: string | null;
  isEstimated: boolean;
  sellable: boolean;
  destinationCountry: string | null;
  costs: unknown[];
  variants: unknown[];
}

export interface ListingActivation {
  canActivate: boolean;
  reasons: string[];
}

export interface ListingCard {
  id: string;
  reference: string;
  vehicleId: string;
  brandName: string;
  modelName: string;
  modelYear: number | null;
  type: 'Sale' | 'Concept' | string;
  status: 'draft' | 'active' | 'paused' | 'archived' | string;
  concept: boolean;
  sellable: boolean;
  currency: string;
  markets: string[];
  price: ListingPrice;
  images: ListingImage[];
  image: { src: string; alt: string } | null;
  legalApproved: boolean;
  activation: ListingActivation;
  readinessStatus: 'ready' | 'blocked' | 'concept' | string;
  createdAt: string;
  updatedAt: string;
}

export interface PagedListings {
  items: ListingCard[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchListings(signal?: AbortSignal): Promise<PagedListings> {
  return getJson<PagedListings>('/api/v1/commerce/listings?page=1&pageSize=60', signal);
}

export async function fetchListing(reference: string, signal?: AbortSignal): Promise<ListingCard | null> {
  const page = await fetchListings(signal);
  return page.items.find((l) => l.reference === reference || l.id === reference || l.vehicleId === reference) ?? null;
}
