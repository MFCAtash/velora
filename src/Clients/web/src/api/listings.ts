import { mediaUrl } from '../media/media';
import { api, ApiError, type ListingDto, type ListingImageDto, type ListingPriceDto } from './sdk';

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
  status: 'draft' | 'active' | 'reference' | 'paused' | 'archived' | string;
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

const EMPTY_PRICE: ListingPrice = {
  amount: null,
  basePrice: null,
  marketPrice: null,
  estimatedLandedPrice: null,
  finalPriceUsd: null,
  currency: 'USD',
  verified: false,
  verifiedBy: null,
  verifiedAt: null,
  source: null,
  updatedAt: null,
  isEstimated: true,
  sellable: false,
  destinationCountry: null,
  costs: [],
  variants: [],
};

function num(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapPrice(price: ListingPriceDto | null): ListingPrice {
  if (!price) return { ...EMPTY_PRICE };
  return {
    amount: num(price.amount),
    basePrice: num(price.basePrice),
    marketPrice: num(price.marketPrice),
    estimatedLandedPrice: num(price.estimatedLandedPrice),
    finalPriceUsd: num(price.finalPriceUsd),
    currency: price.currency ?? 'USD',
    verified: price.verified,
    verifiedBy: price.verifiedBy,
    verifiedAt: price.verifiedAt,
    source: price.source,
    updatedAt: price.updatedAt,
    isEstimated: price.isEstimated,
    sellable: price.sellable,
    destinationCountry: price.destinationCountry,
    costs: Array.isArray(price.costs) ? (price.costs as unknown[]) : [],
    variants: Array.isArray(price.variants) ? (price.variants as unknown[]) : [],
  };
}

function mapImage(image: ListingImageDto): ListingImage {
  return {
    file: mediaUrl(image.file),
    originalName: image.originalName,
    angle: image.angle,
    source: image.source,
    license: image.license,
    verified: image.verified,
    verifiedBy: image.verifiedBy,
  };
}

export function mapListing(listing: ListingDto): ListingCard {
  // Only images that resolve to a usable URL count; an imageless listing never gets a card.
  const images = listing.images.map(mapImage).filter((image) => image.file.length > 0);
  const status = String(listing.status ?? 'draft').toLowerCase();
  const firstImage = images[0];
  return {
    id: listing.id,
    reference: listing.reference,
    vehicleId: listing.vehicleId,
    brandName: listing.brandName ?? '',
    modelName: listing.modelName || listing.vehicleId,
    modelYear: listing.modelYear ?? null,
    type: listing.type,
    status,
    concept: listing.concept,
    sellable: listing.sellable,
    currency: listing.currency,
    markets: listing.markets,
    price: mapPrice(listing.price),
    images,
    image: firstImage ? { src: firstImage.file, alt: firstImage.originalName || listing.reference } : null,
    legalApproved: listing.legalApproved,
    activation: listing.activation,
    readinessStatus: listing.concept ? 'concept' : listing.activation.canActivate ? 'ready' : 'blocked',
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
  };
}

/** Commerce listings. Public sees `active` and `reference`; drafts require staff (enforced server-side). */
export function fetchListings(signal?: AbortSignal): Promise<PagedListings> {
  return api.listListings({ page: 1, pageSize: 60 }, signal).then((page) => {
    const items = page.items.map(mapListing).filter((listing) => listing.image !== null);
    return { ...page, items } as unknown as PagedListings;
  });
}

export async function fetchListing(reference: string, signal?: AbortSignal): Promise<ListingCard | null> {
  try {
    const listing = await api.getListingByReference(reference, signal);
    const mapped = mapListing(listing);
    return mapped.image ? mapped : null;
  } catch (error) {
    // 404 = no such listing or not publicly visible (draft for anonymous); honest not-found.
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
