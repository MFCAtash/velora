import { http, HttpResponse, delay } from 'msw';
import brandsFixture from './fixtures/brands.json';
import vehiclesFixture from './fixtures/vehicles.json';
import facetsFixture from './fixtures/facets.json';
import type { Brand, VehicleCard } from '../api/catalog';

const brands = brandsFixture as Brand[];
const vehicles = vehiclesFixture as VehicleCard[];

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

  http.get('/api/v1/catalog/vehicles/:id', async ({ params }) => {
    await delay(160);
    const vehicle = vehicles.find((item) => item.id === params.id);
    return vehicle
      ? HttpResponse.json(vehicle)
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  })
];
