export interface Brand {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: 'Draft' | 'Published' | 'Archived' | string;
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
  image: { src: string; alt: string } | null;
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
}

export interface VehicleDetail {
  card: VehicleCard;
  specs: Record<string, unknown>;
  provenance: Record<string, unknown>;
  media: { src: string; alt: string; verified: boolean }[];
}

export interface VehicleQuery {
  brand?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchBrands(signal?: AbortSignal): Promise<Paged<Brand>> {
  return getJson<Paged<Brand>>('/api/v1/catalog/brands?page=1&pageSize=50', signal);
}

export function fetchVehicleBySlug(slug: string, signal?: AbortSignal): Promise<VehicleDetail> {
  return getJson<VehicleDetail>('/api/v1/catalog/vehicles/by-slug/' + encodeURIComponent(slug), signal);
}

export function fetchVehicle(id: string, signal?: AbortSignal): Promise<VehicleDetail> {
  return getJson<VehicleDetail>('/api/v1/catalog/vehicles/' + encodeURIComponent(id), signal);
}

export function fetchVehicles(query: VehicleQuery, signal?: AbortSignal): Promise<Paged<VehicleCard>> {
  const params = new URLSearchParams();
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 24));
  if (query.brand) {
    params.set('brand', query.brand);
  }
  if (query.search?.trim()) {
    params.set('search', query.search.trim());
  }

  return getJson<Paged<VehicleCard>>(`/api/v1/catalog/vehicles?${params.toString()}`, signal);
}
