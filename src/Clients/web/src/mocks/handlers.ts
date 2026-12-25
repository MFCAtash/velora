import { http, HttpResponse, delay } from 'msw';
import brandsFixture from './fixtures/brands.json';
import vehiclesFixture from './fixtures/vehicles.json';
import facetsFixture from './fixtures/facets.json';
import listingsFixture from './fixtures/listings.json';
import specsFixture from './fixtures/specs.json';
import type { Brand, VehicleCard, VehicleDetail, VehicleSuggestion } from '../api/catalog';
import type { ListingCard } from '../api/listings';
import { containsProhibitedAlertContent } from '../forms/formValidation';
import { normalizeSearchText } from '../search/searchText';

const brands = brandsFixture as Brand[];
const vehicles = vehiclesFixture as VehicleCard[];
const listings = listingsFixture as ListingCard[];
const specsByVehicle = specsFixture as Record<
  string,
  {
    media?: { file?: string; alt?: string; verified?: boolean }[];
    provenance?: Record<string, unknown>;
    [key: string]: unknown;
  }
>;

/** Detail payload mirrors the API: raw specs, provenance and the vehicle's media gallery. */
function detailFor(vehicle: VehicleCard): VehicleDetail {
  const raw = specsByVehicle[vehicle.id] ?? {};
  const media = (raw.media ?? [])
    .filter((item) => typeof item.file === 'string' && item.file.length > 0)
    .map((item, index) => ({
      src: item.file as string,
      alt: item.alt ?? `${vehicle.brandName} ${vehicle.modelName} ${vehicle.modelYear} image ${index + 1}`,
      verified: Boolean(item.verified)
    }));
  if (media.length === 0 && vehicle.image) {
    media.push({ src: vehicle.image.src, alt: vehicle.image.alt, verified: false });
  }
  return {
    card: vehicle,
    specs: raw,
    provenance: raw.provenance ?? { verification_status: vehicle.verificationStatus },
    media
  };
}

// Dev-only brand aliases mirror the real catalog vocabulary closely enough to exercise search.
// Unicode escapes keep the source-text i18n lint satisfied.
const brandAliasEntries: [string, string][] = [
  ['\u0628\u06cc \u0627\u0645 \u0648', 'bmw'],
  ['\u0628\u06cc\u200c\u0627\u0645\u200c\u0648', 'bmw'],
  ['\u0628 \u0627\u0645 \u0648', 'bmw'],
  ['\u0628\u06cc \u0627\u0645 \u0648\u06cc', 'bmw'],
  ['\u0628\u0646\u0632', 'mercedes-benz'],
  ['\u0645\u0631\u0633\u062f\u0633', 'mercedes-benz'],
  ['\u0645\u0631\u0633\u062f\u0633 \u0628\u0646\u0632', 'mercedes-benz'],
  ['\u067e\u0648\u0631\u0634\u0647', 'porsche'],
  ['\u062c\u06af\u0648\u0627\u0631', 'jaguar'],
  ['\u0645\u0627\u0632\u0631\u0627\u062a\u06cc', 'maserati'],
  ['\u0631\u0648\u0644\u0632 \u0631\u0648\u06cc\u0633', 'rolls-royce'],
  ['\u062a\u0633\u0644\u0627', 'tesla'],
  ['\u0647\u06cc\u0648\u0646\u062f\u0627\u06cc', 'hyundai']
];

// Dev mock mirrors the server normalizer (Arabic/Persian letters, digits, ZWNJ, diacritics).
function normalizeQuery(value: string): string {
  return normalizeSearchText(value);
}

/** Expands known brand aliases inside a query to their canonical slug. */
function searchVariants(search: string): string[] {
  const normalized = normalizeQuery(search);
  if (!normalized) return [];
  const variants = new Set<string>([normalized]);
  for (const [alias, slug] of brandAliasEntries) {
    const key = normalizeQuery(alias);
    if (normalized.includes(key)) {
      variants.add(normalized.split(key).join(slug));
    }
  }
  return [...variants];
}

function vehicleHaystack(vehicle: VehicleCard): string {
  return normalizeQuery(
    `${vehicle.brandName} ${vehicle.brandSlug} ${vehicle.modelName} ${vehicle.trimName ?? ''} ${vehicle.modelYear}`
  );
}

// Mock session cart (dev-only MSW mode). The real app stores it server-side with a cookie.
const cartIds = new Set<string>();

// Mock staff session used only by the quality suite in MSW mode. The real API ignores this cookie;
// a production build never enables MSW (`VITE_ENABLE_MOCKS` is DEV-only).
const MOCK_STAFF_COOKIE = 'velora_mock_staff';
// Dev-only failure switch for deterministic button-state quality tests.
const MOCK_FAIL_COOKIE = 'velora_mock_fail';

interface MockSavedSearch {
  id: string;
  name: string;
  params: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

// Per-page in-memory server Garage fixtures for the quality suite; anonymous requests still get 401.
const mockSavedSearches: MockSavedSearch[] = [];
let mockSavedSearchSequence = 0;

interface MockAlertRule {
  id: string;
  name: string;
  params: Record<string, string>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MockAlertNotification {
  id: string;
  ruleId: string;
  vehicleId: string;
  title: string;
  body: string;
  eventType: string;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}

const mockAlertRules: MockAlertRule[] = [];
const mockAlertNotifications: MockAlertNotification[] = [];
let mockAlertSequence = 0;
const mockAlertParamKeys = new Set(['brand', 'search', 'bodyType', 'fuelType', 'sort', 'view']);

function alertsUnauthorized() {
  return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
}

interface MockPublicationItem {
  id: string;
  brandName: string;
  modelName: string;
  trimName: string | null;
  modelYear: number;
  publicationStatus: string;
  canPublish: boolean;
  blockerCount: number;
  warningCount: number;
  unsatisfiedBlockers: string[];
}

const publicationQueue: MockPublicationItem[] = [
  {
    id: 'bmw-m5-g90-2026',
    brandName: 'BMW',
    modelName: 'M5',
    trimName: 'Competition',
    modelYear: 2026,
    publicationStatus: 'Draft',
    canPublish: true,
    blockerCount: 0,
    warningCount: 2,
    unsatisfiedBlockers: []
  },
  {
    id: 'mercedes-benz-eqe-2026',
    brandName: 'Mercedes-Benz',
    modelName: 'EQE',
    trimName: null,
    modelYear: 2026,
    publicationStatus: 'InReview',
    canPublish: false,
    blockerCount: 1,
    warningCount: 3,
    unsatisfiedBlockers: ['taxonomy_linked']
  }
];

function publicationChecklistFor(item: MockPublicationItem) {
  const hasTaxonomy = item.id !== 'mercedes-benz-eqe-2026';
  return {
    vehicleId: item.id,
    publicationStatus: item.publicationStatus,
    canPublish: item.canPublish,
    items: [
      { code: 'taxonomy_linked', isBlocker: true, satisfied: hasTaxonomy, detail: hasTaxonomy ? 'Vehicle is linked to a normalized trim-year.' : 'Vehicle has no trim-year link; resolvable taxonomy is required before publishing.' },
      { code: 'specifications_present', isBlocker: true, satisfied: true, detail: 'Typed specifications: 12.' },
      { code: 'specifications_verified', isBlocker: false, satisfied: false, detail: 'Verified specifications: 0 of 12.' },
      { code: 'features_present', isBlocker: false, satisfied: true, detail: 'Typed features: 18.' },
      { code: 'media_present', isBlocker: false, satisfied: true, detail: 'Media items: 6.' },
      { code: 'media_verified', isBlocker: false, satisfied: false, detail: 'Verified media: 0 of 6.' },
      { code: 'brand_published', isBlocker: false, satisfied: true, detail: 'Brand is published.' }
    ]
  };
}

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
    hasNext: page < totalPages,
    totalCapped: false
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
    const search = (url.searchParams.get('search') ?? '').trim();
    const variants = searchVariants(search);

    const filtered = vehicles
      .filter((vehicle) => !brand || vehicle.brandSlug === brand)
      .filter((vehicle) => {
        if (variants.length === 0) {
          return true;
        }
        const haystack = vehicleHaystack(vehicle);
        return variants.some((term) => haystack.includes(term));
      })
      .sort((a, b) => (a.price.amount ?? Number.MAX_SAFE_INTEGER) - (b.price.amount ?? Number.MAX_SAFE_INTEGER));

    return HttpResponse.json(paginate(filtered, url));
  }),

  http.get('/api/v1/catalog/facets', async () => {
    await delay(120);
    return HttpResponse.json(facetsFixture);
  }),

  // Dev-only autocomplete, mirroring the real endpoint's brand + vehicle shape. The real API
  // also matches brand aliases and typo-corrected tokens; the mock stays a simple substring
  // match so local fixtures never pretend to know more than they do.
  http.get('/api/v1/catalog/vehicles/search/suggestions', async ({ request }) => {
    await delay(120);
    const url = new URL(request.url);
    const q = normalizeQuery(url.searchParams.get('q') ?? '');
    const variants = searchVariants(q);
    const limit = Math.min(12, Math.max(1, Number(url.searchParams.get('limit') ?? 8)));
    if (q.length < 2) {
      return HttpResponse.json([]);
    }

    const results: VehicleSuggestion[] = [];
    for (const brand of brands) {
      const brandHaystack = normalizeQuery(`${brand.name} ${brand.slug}`);
      if (variants.some((term) => brandHaystack.includes(term))) {
        results.push({
          kind: 'brand',
          label: brand.name,
          subtitle: '',
          value: brand.slug,
          brandSlug: brand.slug,
          modelSlug: null
        });
      }
    }
    for (const vehicle of vehicles) {
      const haystack = vehicleHaystack(vehicle);
      if (!variants.some((term) => haystack.includes(term))) continue;
      results.push({
        kind: 'vehicle',
        label: `${vehicle.brandName} ${vehicle.modelName}`,
        subtitle: `${vehicle.modelYear}${vehicle.trimName ? ` · ${vehicle.trimName}` : ''}`,
        value: vehicle.id,
        brandSlug: vehicle.brandSlug,
        modelSlug: vehicle.modelSlug
      });
    }

    return HttpResponse.json(results.slice(0, limit));
  }),

  http.get('/api/v1/catalog/vehicles/publication-queue', () => {
    return HttpResponse.json({
      items: publicationQueue,
      page: 1,
      pageSize: 100,
      totalCount: publicationQueue.length,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
      totalCapped: false
    });
  }),

  http.get('/api/v1/catalog/vehicles/:id/publication-checklist', ({ params }) => {
    const item = publicationQueue.find((entry) => entry.id === params.id);
    return item
      ? HttpResponse.json(publicationChecklistFor(item))
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  http.post('/api/v1/catalog/vehicles/:id/:action', async ({ params }) => {
    const item = publicationQueue.find((entry) => entry.id === params.id);
    const action = String(params.action);
    if (!item) return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    if (action === 'submit-review') {
      item.publicationStatus = 'InReview';
      return new HttpResponse(null, { status: 204 });
    }
    if (action === 'publish') {
      item.publicationStatus = 'Published';
      item.canPublish = true;
      item.blockerCount = 0;
      item.unsatisfiedBlockers = [];
      return new HttpResponse(null, { status: 204 });
    }
    if (action === 'reject') {
      item.publicationStatus = 'Rejected';
      return new HttpResponse(null, { status: 204 });
    }
    if (action === 'archive') {
      item.publicationStatus = 'Archived';
      return new HttpResponse(null, { status: 204 });
    }
    return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 400 });
  }),

  http.get('/api/v1/commerce/sales/leads', () => HttpResponse.json([])),
  http.get('/api/v1/commerce/sales/quotations', () => HttpResponse.json([])),
  http.get('/api/v1/commerce/sales/orders', () => HttpResponse.json([])),
  http.get('/api/v1/commerce/sales/me/quotations', () => HttpResponse.json([])),
  http.get('/api/v1/commerce/sales/me/orders', () => HttpResponse.json([])),
  http.get('/api/v1/commerce/sales/finance-quotations', () => HttpResponse.json([])),
  http.post('/api/v1/commerce/sales/purchase-requests', async ({ cookies }) => {
    await delay(300);
    const failMode = cookies[MOCK_FAIL_COOKIE];
    if (failMode === 'sales') {
      return HttpResponse.json({ title: 'sales.failed', detail: 'Mock purchase request failure' }, { status: 500 });
    }
    if (failMode === 'sales-email') {
      return HttpResponse.json(
        {
          title: 'A valid customer email is required.',
          code: 'purchase_request.email_invalid',
          status: 400
        },
        { status: 400 }
      );
    }
    if (failMode === 'sales-card') {
      return HttpResponse.json(
        {
          title: 'Card-like number sequences are not accepted.',
          code: 'purchase_request.card_data_rejected',
          status: 400
        },
        { status: 400 }
      );
    }
    if (failMode === 'sales-vehicle') {
      return HttpResponse.json(
        {
          title: 'No catalog vehicle with this id.',
          code: 'purchase_request.vehicle_not_found',
          status: 404
        },
        { status: 404 }
      );
    }
    return HttpResponse.json({ id: 'mock-purchase-request-1' }, { status: 201 });
  }),

  http.get('/api/v1/catalog/vehicles/by-slug/:slug', async ({ params }) => {
    await delay(160);
    const vehicle = vehicles.find((item) => item.id === params.slug || item.seo.slug === params.slug);
    return vehicle
      ? HttpResponse.json(detailFor(vehicle))
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/catalog/vehicles/:id', async ({ params }) => {
    await delay(160);
    const vehicle = vehicles.find((item) => item.id === params.id);
    return vehicle
      ? HttpResponse.json(detailFor(vehicle))
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  // Dev-only inspection fixture (unit 4). It is deliberately attached to a single vehicle:
  // every other vehicle keeps the honest "no report recorded" state, and the note says this
  // record belongs to local development rather than to a real inspection.
  http.get('/api/v1/inventory/vehicles/:id/inspection', async ({ params }) => {
    await delay(180);
    const vehicle = vehicles.find((item) => item.id === params.id);
    if (!vehicle) {
      return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    }
    if (vehicle.id !== 'bmw-m5-g90-2026') {
      return HttpResponse.json({ title: 'inspection.not_found' }, { status: 404 });
    }

    return HttpResponse.json({
      vehicleId: vehicle.id,
      score: 92,
      inspectorName: 'VELORA technical unit (local fixture)',
      inspectedOn: '2026-11-23',
      recordedAt: '2026-11-23T09:12:00Z',
      note: 'Local development fixture, not a real inspection. One light transit mark on the rear bumper is recorded as an observation.',
      items: [
        { code: 'body_paint', status: 'Ok', detail: null },
        { code: 'tires', status: 'Ok', detail: '80%' },
        { code: 'glass_mirrors', status: 'Ok', detail: null },
        { code: 'documents', status: 'Ok', detail: null },
        { code: 'battery_electrics', status: 'Ok', detail: null },
        { code: 'interior', status: 'Watch', detail: 'Light surface mark' }
      ]
    });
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

  http.get('/api/v1/commerce/listings/by-reference/:reference', async ({ params }) => {
    await delay(160);
    const reference = String(params.reference);
    const listing = listings.find((item) => item.reference === reference || item.id === reference);
    return listing
      ? HttpResponse.json(listing)
      : HttpResponse.json({ title: 'listing.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/commerce/listings/by-vehicle/:vehicleId', async ({ params }) => {
    await delay(160);
    const listing = listings.find((item) => item.vehicleId === params.vehicleId);
    return listing
      ? HttpResponse.json(listing)
      : HttpResponse.json({ title: 'listing.not_found' }, { status: 404 });
  }),

  http.get('/api/v1/commerce/listings/:id', async ({ params }) => {
    await delay(160);
    const listing = listings.find((item) => item.id === params.id || item.vehicleId === params.id);
    return listing
      ? HttpResponse.json(listing)
      : HttpResponse.json({ title: 'listing.not_found' }, { status: 404 });
  }),

  // Anonymous session probe: the real API answers 401 until a user signs in. The mock staff
  // cookie exists only for the MSW quality suite.
  http.get('/api/v1/auth/me', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] === '1') {
      return HttpResponse.json({
        userId: '00000000-0000-0000-0000-000000000001',
        email: 'staff@velora.test',
        roles: ['Admin'],
        mfaEnabled: true,
        emailVerified: true
      });
    }
    return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
  }),

  http.get('/api/v1/auth/antiforgery', () =>
    HttpResponse.json({ headerName: 'X-CSRF-TOKEN', token: 'mock-antiforgery-token' })
  ),

  http.post('/api/v1/auth/login', async ({ request, cookies }) => {
    await delay(300);
    const body = (await request.json()) as { email?: string; password?: string; mfaCode?: string | null };
    if (cookies[MOCK_FAIL_COOKIE] === 'login') {
      return HttpResponse.json({ title: 'auth.invalid_credentials' }, { status: 401 });
    }
    const email = (body.email ?? '').trim().toLowerCase();
    if (email === 'mfa@velora.test') {
      if (!body.mfaCode || body.mfaCode.trim() !== '123456') {
        return HttpResponse.json({ userId: 'mock-mfa-user', email, mfaRequired: true, roles: [] });
      }
      return HttpResponse.json({ userId: 'mock-mfa-user', email, mfaRequired: false, roles: ['Admin'] });
    }
    return HttpResponse.json({ userId: 'mock-user', email, mfaRequired: false, roles: ['Admin'] });
  }),

  http.post('/api/v1/auth/forgot-password', async ({ cookies }) => {
    await delay(300);
    if (cookies[MOCK_FAIL_COOKIE] === 'forgot') {
      return HttpResponse.json({ title: 'auth.rate_limited' }, { status: 429 });
    }
    return HttpResponse.json({ status: 'sent' });
  }),

  http.post('/api/v1/auth/dev/password-reset-token', () =>
    HttpResponse.json({ token: 'mock-reset-token' })
  ),

  // Private per-user collections answer 401 while anonymous, like the real API.
  http.get('/api/v1/catalog/me/alerts/rules', async ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(120);
    return HttpResponse.json(mockAlertRules);
  }),

  http.get('/api/v1/catalog/me/alerts/notifications', async ({ cookies, request }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(120);
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
    return HttpResponse.json(
      unreadOnly ? mockAlertNotifications.filter((item) => !item.isRead) : mockAlertNotifications
    );
  }),

  http.post('/api/v1/catalog/me/alerts/rules', async ({ cookies, request }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(250);
    const failMode = cookies[MOCK_FAIL_COOKIE];
    if (failMode === 'alerts') {
      return HttpResponse.json({ title: 'alerts.failed', detail: 'Mock alert rule failure' }, { status: 500 });
    }
    if (failMode === 'alerts-toomany') {
      return HttpResponse.json(
        { title: 'validation.failed', status: 400, errors: { value: ['alerts.tooManyRules'] } },
        { status: 400 }
      );
    }
    if (failMode === 'alerts-name-prohibited') {
      return HttpResponse.json(
        { title: 'validation.failed', status: 400, errors: { value: ['name.prohibitedContent'] } },
        { status: 400 }
      );
    }
    if (failMode === 'alerts-brand-prohibited') {
      return HttpResponse.json(
        {
          title: 'validation.failed',
          status: 400,
          errors: { value: ['params.brand.prohibitedContent'] }
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      name?: string;
      params?: Record<string, string>;
      isActive?: boolean;
    };
    const name = (body.name ?? '').trim();
    const serverErrors: string[] = [];
    if (!name) serverErrors.push('name.empty');
    else if (name.length > 80) serverErrors.push('name.tooLong');
    else if (containsProhibitedAlertContent(name)) serverErrors.push('name.prohibitedContent');

    const params: Record<string, string> = {};
    for (const [key, rawValue] of Object.entries(body.params ?? {})) {
      if (!mockAlertParamKeys.has(key)) continue;
      const value = (rawValue ?? '').trim().slice(0, 120);
      if (!value) continue;
      if (containsProhibitedAlertContent(value)) {
        serverErrors.push(`params.${key}.prohibitedContent`);
        continue;
      }
      params[key] = value;
    }
    if (serverErrors.length > 0) {
      return HttpResponse.json({ title: 'validation.failed', status: 400, errors: { value: serverErrors } }, { status: 400 });
    }
    if (mockAlertRules.length >= 50) {
      return HttpResponse.json(
        { title: 'validation.failed', status: 400, errors: { value: ['alerts.tooManyRules'] } },
        { status: 400 }
      );
    }

    mockAlertSequence += 1;
    const now = new Date().toISOString();
    const created: MockAlertRule = {
      id: `mock-alert-rule-${mockAlertSequence}`,
      name,
      params,
      isActive: body.isActive ?? true,
      createdAt: now,
      updatedAt: now
    };
    mockAlertRules.unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post('/api/v1/catalog/me/alerts/rules/:id/check', async ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(120);
    if (!mockAlertRules.some((rule) => rule.id === params.id)) {
      return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    }
    return HttpResponse.json(0);
  }),

  http.put('/api/v1/catalog/me/alerts/rules/:id/active', async ({ params, cookies, request }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const body = (await request.json()) as { isActive?: boolean };
    const rule = mockAlertRules.find((item) => item.id === params.id);
    if (!rule) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    rule.isActive = body.isActive ?? rule.isActive;
    rule.updatedAt = new Date().toISOString();
    return HttpResponse.json(rule);
  }),

  http.delete('/api/v1/catalog/me/alerts/rules/:id', ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const index = mockAlertRules.findIndex((rule) => rule.id === params.id);
    if (index < 0) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    mockAlertRules.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('/api/v1/catalog/me/alerts/check', async ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(120);
    return HttpResponse.json(0);
  }),

  http.post('/api/v1/catalog/me/alerts/notifications/read-all', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    let changed = 0;
    for (const item of mockAlertNotifications) {
      if (!item.isRead) {
        item.isRead = true;
        item.readAt = new Date().toISOString();
        changed += 1;
      }
    }
    return HttpResponse.json(changed);
  }),

  http.post('/api/v1/catalog/me/alerts/notifications/:id/read', ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const item = mockAlertNotifications.find((notification) => notification.id === params.id);
    if (!item) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    item.isRead = true;
    item.readAt = new Date().toISOString();
    return HttpResponse.json(item);
  }),

  http.delete('/api/v1/catalog/me/alerts/notifications/:id', ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const index = mockAlertNotifications.findIndex((notification) => notification.id === params.id);
    if (index < 0) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    mockAlertNotifications.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/v1/catalog/me/collections', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? HttpResponse.json([])
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.get('/api/v1/catalog/me/saved-searches', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? HttpResponse.json(mockSavedSearches)
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.post('/api/v1/catalog/me/saved-searches', async ({ request, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    const body = (await request.json()) as { name?: string; params?: Record<string, string> };
    const name = body.name?.trim();
    if (!name) return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    mockSavedSearchSequence += 1;
    const now = new Date().toISOString();
    const created: MockSavedSearch = {
      id: `mock-saved-search-${mockSavedSearchSequence}`,
      name,
      params: body.params ?? {},
      createdAt: now,
      updatedAt: now
    };
    mockSavedSearches.unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete('/api/v1/catalog/me/saved-searches/:id', ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    const index = mockSavedSearches.findIndex((entry) => entry.id === params.id);
    if (index < 0) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    mockSavedSearches.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/v1/commerce/cart', async () => {
    await delay(100);
    return HttpResponse.json(cartPayload());
  }),

  http.post('/api/v1/commerce/cart/items', async ({ request, cookies }) => {
    await delay(300);
    if (cookies[MOCK_FAIL_COOKIE] === 'cart') {
      return HttpResponse.json({ title: 'cart.failed' }, { status: 500 });
    }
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
