import { mediaUrl } from '../media/media';
import type { VehicleImageMeta } from '../media/vehicleImage';
import { api } from './sdk';

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: 'Draft' | 'Published' | 'Archived' | string | number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleCard {
  id: string;
  brandSlug: string;
  brandName: string;
  modelSlug: string;
  modelName: string;
  generation: string | null;
  trimName: string | null;
  modelYear: number;
  bodyType: string;
  fuelType: string;
  transmission: string;
  drivetrain: string;
  powerHp: number | null;
  price: { amount: number | null; currency: string };
  availability: string;
  location: string | null;
  image: VehicleImageMeta | null;
  seo: { title: string; description: string; slug: string };
  verificationStatus: string;
  isConcept?: boolean;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  totalCapped?: boolean;
}

export interface VehicleDetail {
  card: VehicleCard;
  specs: Record<string, unknown>;
  provenance: Record<string, unknown>;
  media: VehicleImageMeta[];
}

export interface SeoAlternate {
  lang: string;
  url: string;
}

/** B-08 SEO payload: canonical, schema.org JSON-LD, breadcrumbs and hreflang alternates. */
export interface VehicleSeo {
  vehicleId: string;
  canonicalUrl: string;
  jsonLd: unknown;
  breadcrumbJsonLd: unknown;
  alternates: SeoAlternate[];
}

export interface VehicleQuery {
  brand?: string;
  model?: string;
  year?: number;
  search?: string;
  bodyType?: string;
  fuelType?: string;
  transmission?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
}

export type SortOrder = 'relevance' | 'brand' | 'model' | 'year' | 'power';

export interface VehicleSuggestion {
  kind: 'brand' | 'model' | 'trim' | 'vehicle' | string;
  label: string;
  subtitle: string;
  value: string;
  brandSlug: string;
  modelSlug: string | null;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface VehicleFacets {
  brands: FacetValue[];
  bodyTypes: FacetValue[];
  fuelTypes: FacetValue[];
  drivetrains: FacetValue[];
}

/**
 * Catalog read path (ADR-006). Real API; no price/listing/VIN in Catalog (reference-only price).
 * Backed by the typed SDK in `./sdk`. Numbers are emitted by the backend; the OpenAPI schema also
 * permits string, so call sites receive `number|null` after normalization.
 */
function normalizeImage(image: VehicleImageMeta | null | undefined): VehicleImageMeta | null {
  if (!image) return null;
  const src = mediaUrl(image.src);
  if (!src) return null;
  const variants = image.variants
    ? Object.fromEntries(
        Object.entries(image.variants).map(([key, variant]) => [
          key,
          { ...variant, src: mediaUrl(variant.src) },
        ]),
      )
    : image.variants;
  return { ...image, src, variants };
}

function normalizeCard(card: unknown): VehicleCard {
  const vehicle = card as VehicleCard;
  const amount = vehicle?.price?.amount;
  return {
    ...vehicle,
    image: normalizeImage(vehicle?.image),
    price: {
      amount: typeof amount === 'number' ? amount : amount == null ? null : Number(amount) || null,
      currency: vehicle?.price?.currency ?? 'USD',
    },
  };
}

function normalizeDetail(detail: VehicleDetail): VehicleDetail {
  return {
    ...detail,
    card: normalizeCard(detail.card),
    media: (detail.media ?? [])
      .map((item) => normalizeImage(item))
      .filter((item): item is VehicleImageMeta => item !== null),
  };
}

export function fetchBrands(signal?: AbortSignal): Promise<Paged<Brand>> {
  return api.listBrands(signal).then((page) => page as unknown as Paged<Brand>);
}

export function fetchVehicleBySlug(slug: string, signal?: AbortSignal): Promise<VehicleDetail> {
  return api.getVehicleBySlug(slug, signal).then((detail) =>
    normalizeDetail(detail as unknown as VehicleDetail),
  );
}

export function fetchVehicle(id: string, signal?: AbortSignal): Promise<VehicleDetail> {
  return api.getVehicle(id, signal).then((detail) =>
    normalizeDetail(detail as unknown as VehicleDetail),
  );
}

export function fetchVehicleSeo(id: string, lang?: string, signal?: AbortSignal): Promise<VehicleSeo> {
  return api.getVehicleSeo(id, lang, signal) as unknown as Promise<VehicleSeo>;
}

export function fetchVehicles(query: VehicleQuery, signal?: AbortSignal): Promise<Paged<VehicleCard>> {
  return api.listVehicles(
    {
      brand: query.brand,
      model: query.model,
      year: query.year,
      search: query.search,
      bodyType: query.bodyType,
      fuelType: query.fuelType,
      transmission: query.transmission,
      page: query.page,
      pageSize: query.pageSize,
      sort: query.sort,
    },
    signal,
  ).then((page) => ({
    ...page,
    items: page.items.map((card) => normalizeCard(card)),
  }) as unknown as Paged<VehicleCard>);
}

/** Public "more like this" ranked server-side by verified taxonomy (body/fuel/brand/drivetrain). */
export function fetchSimilarVehicles(id: string, limit = 6, signal?: AbortSignal): Promise<VehicleCard[]> {
  return api
    .listSimilarVehicles(id, limit, signal)
    .then((items) => (items as unknown as unknown[]).map((card) => normalizeCard(card)));
}

export function fetchVehicleFacets(signal?: AbortSignal): Promise<VehicleFacets> {
  return api.listVehicleFacets(signal).then((facets) => facets as unknown as VehicleFacets);
}

export function fetchVehicleSuggestions(query: string, signal?: AbortSignal, limit = 8): Promise<VehicleSuggestion[]> {
  const trimmed = query.trim();
  if (!trimmed) return Promise.resolve([]);

  return api
    .listVehicleSuggestions(trimmed, limit, signal)
    .then((items) => items as unknown as VehicleSuggestion[]);
}
