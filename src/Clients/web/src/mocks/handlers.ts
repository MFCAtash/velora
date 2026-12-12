import { http, HttpResponse, delay } from 'msw';
import brandsFixture from './fixtures/brands.json';
import vehiclesFixture from './fixtures/vehicles.json';
import facetsFixture from './fixtures/facets.json';
import listingsFixture from './fixtures/listings.json';
import type { Brand, VehicleCard } from '../api/catalog';
import type { ListingCard } from '../api/listings';

const brands = brandsFixture as Brand[];
const vehicles = vehiclesFixture as VehicleCard[];
const listings = listingsFixture as ListingCard[];

// Mock session cart (dev-only MSW mode). The real app stores it server-side with a cookie.
const cartIds = new Set<string>();

function cartPayload() {
  const items = [...cartIds].map((vehicleId) => ({ vehicleId, quantity: 1 }));
  return { items, count: items.length };
}

function paginate<T>(items: T[], url: URL) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') ?? 20)));
  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  const totalPages = Math.ceil(items.length / pageSize);

  return {
    items: pageItems,
    page,
    pageSize,
    totalCount: items.length,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages
  };
}

export const handlers = [
  http.get('/api/v1/catalog/brands', async ({ request }) => {
    await delay(180);
    const url = new URL(request.url);
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
    const filtered = brands.filter(
      (brand) => !search || brand.name.toLowerCase().includes(search) || brand.slug.includes(search)
    );

    return HttpResponse.json(paginate(filtered, url));
  }),

  http.get('/api/v1/catalog/vehicles', async ({ request }) => {
    await delay(240);
    const url = new URL(request.url);
    const brand = url.searchParams.get('brand');
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();

    const filtered = vehicles
      .filter((vehicle) => !brand || vehicle.brandSlug === brand)
      .filter((vehicle) => {
        if (!search) {
          return true;
        }
        const haystack = `${vehicle.brandName} ${vehicle.modelName} ${vehicle.trimName ?? ''} ${vehicle.modelYear}`.toLowerCase();
        return haystack.includes(search);
      })
      .sort((a, b) => (a.price.amount ?? Number.MAX_SAFE_INTEGER) - (b.price.amount ?? Number.MAX_SAFE_INTEGER));

    return HttpResponse.json(paginate(filtered, url));
  }),

  http.get('/api/v1/catalog/facets', async () => {
    await delay(120);
    return HttpResponse.json(facetsFixture);
  }),

  http.get('/api/v1/catalog/vehicles/by-slug/:slug', async ({ params }) => {
    await delay(160);
    const vehicle = vehicles.find((item) => item.id === params.slug || item.seo.slug === params.slug);
    return vehicle
      ? HttpResponse.json({ card: vehicle, specs: {}, provenance: { verification_status: vehicle.verificationStatus }, media: vehicle.image ? [{ src: vehicle.image.src, alt: vehicle.image.alt, verified: false }] : [] })
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/catalog/vehicles/:id', async ({ params }) => {
    await delay(160);
    const vehicle = vehicles.find((item) => item.id === params.id);
    return vehicle
      ? HttpResponse.json(vehicle)
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/commerce/listings', async ({ request }) => {
    await delay(220);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const vehicleId = url.searchParams.get('vehicleId');
    const filtered = listings
      .filter((listing) => !status || listing.status === status)
      .filter((listing) => !vehicleId || listing.vehicleId === vehicleId);

    return HttpResponse.json(paginate(filtered, url));
  }),

  http.get('/api/v1/commerce/listings/:id', async ({ params }) => {
    await delay(160);
    const listing = listings.find((item) => item.id === params.id || item.vehicleId === params.id);
    return listing
      ? HttpResponse.json(listing)
      : HttpResponse.json({ title: 'listing.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/auth/antiforgery', () =>
    HttpResponse.json({ headerName: 'X-CSRF-TOKEN', token: 'mock-antiforgery-token' })
  ),

  http.get('/api/v1/commerce/cart', async () => {
    await delay(100);
    return HttpResponse.json(cartPayload());
  }),

  http.post('/api/v1/commerce/cart/items', async ({ request }) => {
    const body = (await request.json()) as { vehicleId?: string };
    const vehicleId = body.vehicleId?.trim();
    if (!vehicleId || !vehicles.some((vehicle) => vehicle.id === vehicleId)) {
      return HttpResponse.json({ title: 'cart.vehicle_not_found' }, { status: 404 });
    }
    cartIds.add(vehicleId);
    return HttpResponse.json(cartPayload());
  }),

  http.delete('/api/v1/commerce/cart/items/:vehicleId', async ({ params }) => {
    cartIds.delete(String(params.vehicleId));
    return HttpResponse.json(cartPayload());
  }),

  http.delete('/api/v1/commerce/cart', async () => {
    cartIds.clear();
    return HttpResponse.json(cartPayload());
  })
];
