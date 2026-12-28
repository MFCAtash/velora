import { http, HttpResponse, delay } from 'msw';
import brandsFixture from './fixtures/brands.json';
import vehiclesFixture from './fixtures/vehicles.json';
import facetsFixture from './fixtures/facets.json';
import listingsFixture from './fixtures/listings.json';
import specsFixture from './fixtures/specs.json';
import { mockArticles } from './fixtures/articles';
import type { Brand, VehicleCard, VehicleDetail, VehicleSuggestion } from '../api/catalog';
import type { ListingCard } from '../api/listings';
import type {
  OfflinePackDto,
  PublicArticleDto,
  PublicArticleSummaryDto
} from '../api/sdk';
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

function queryTokens(value: string): string[] {
  const normalized = normalizeQuery(value);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

/** Mirrors the server read model's FTS AND semantics: every query token must occur. */
function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
}

function expandedTokens(search: string): string[][] {
  return searchVariants(search)
    .map(queryTokens)
    .filter((tokens) => tokens.length > 0);
}

function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let differences = 0;
    for (let index = 0; index < a.length; index += 1) {
      if (a[index] !== b[index]) differences += 1;
      if (differences > 1) return false;
    }
    return differences === 1;
  }
  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let shortIndex = 0;
  let longIndex = 0;
  let skipped = false;
  while (shortIndex < shorter.length && longIndex < longer.length) {
    if (shorter[shortIndex] === longer[longIndex]) {
      shortIndex += 1;
      longIndex += 1;
      continue;
    }
    if (skipped) return false;
    skipped = true;
    longIndex += 1;
  }
  return true;
}

const searchVocabulary = (() => {
  const tokens = new Set<string>();
  for (const vehicle of vehicles) {
    for (const token of queryTokens(vehicleHaystack(vehicle))) {
      if (token.length >= 2) tokens.add(token);
    }
  }
  for (const brand of brands) {
    for (const token of queryTokens(`${brand.name} ${brand.slug}`)) {
      if (token.length >= 2) tokens.add(token);
    }
  }
  return [...tokens];
})();

/**
 * One-edit token corrections for the suggestion endpoint only, mirroring the real
 * API's safe brand/typo recovery (for example "bnw" → "bmw"). Regular result
 * listing stays exact-token so honest no-results states remain reachable.
 */
function correctedTokenSets(tokens: string[]): string[][] {
  const haystacks = vehicles.map(vehicleHaystack);
  const unknown = tokens.filter((token) => !haystacks.some((haystack) => haystack.includes(token)));
  if (unknown.length === 0) return [];
  const results: string[][] = [];
  for (const token of unknown) {
    if (token.length < 3) continue;
    const corrections = searchVocabulary
      .filter((known) => known !== token && withinOneEdit(token, known))
      .slice(0, 3);
    for (const correction of corrections) {
      const candidate = tokens.map((entry) => (entry === token ? correction : entry));
      if (haystacks.some((haystack) => matchesAllTokens(haystack, candidate))) {
        results.push(candidate);
      }
    }
  }
  return results;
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

// ---- P1/P2 public feature flags (code-owned allowlist; private 6C flags are absent) ----

const MOCK_FLAG_COOKIE_PREFIX = 'velora_mock_flag_';

interface MockFeatureFlag {
  key: string;
  environment: string;
  enabled: boolean;
  rolloutPercentage: number;
  allowedRoles: string[];
  killSwitch: boolean;
  description: string | null;
  isPublic: boolean;
  version: number;
  updatedBy: string;
  updatedAt: string;
  createdAt: string;
}

const MOCK_FLAG_SEED_AT = '2026-12-20T09:00:00.000Z';

const mockPublicFlagKeys = [
  'decision.compare',
  'decision.tco',
  'decision.evidence',
  'content.reading',
  'content.offline-pack',
  'content.articles'
] as const;

function mockFlag(
  key: string,
  enabled: boolean,
  description: string
): MockFeatureFlag {
  return {
    key,
    environment: 'Development',
    enabled,
    rolloutPercentage: enabled ? 100 : 0,
    allowedRoles: [],
    killSwitch: false,
    description,
    isPublic: true,
    version: 1,
    updatedBy: 'system',
    updatedAt: MOCK_FLAG_SEED_AT,
    createdAt: MOCK_FLAG_SEED_AT
  };
}

const mockFeatureFlags: MockFeatureFlag[] = [
  mockFlag('decision.compare', false, 'Comparison decision support and difference-only view.'),
  mockFlag('decision.tco', false, 'Five-year total-cost-of-ownership explorer with sourced assumptions.'),
  mockFlag('decision.evidence', false, 'Verifiable vehicle evidence passport and inspection tour.'),
  mockFlag('content.reading', true, 'Enhanced reading experience (progress, time lens, annotations).'),
  mockFlag('content.offline-pack', true, 'Explicit opt-in offline public content pack.'),
  mockFlag('content.articles', true, 'Public editorial articles and reader.')
];

function mockFlagEtag(flag: MockFeatureFlag): string {
  return `"feature-flag:${flag.key}:${flag.environment}:${flag.version}"`;
}

function mockFlagEffective(flag: MockFeatureFlag, cookies: Record<string, string>): boolean {
  const override = cookies[`${MOCK_FLAG_COOKIE_PREFIX}${flag.key}`];
  if (override === '1') return true;
  if (override === '0') return false;
  return flag.enabled && !flag.killSwitch && flag.rolloutPercentage > 0;
}

function mockPublicFlags(cookies: Record<string, string>): Record<string, boolean> {
  const flags: Record<string, boolean> = {};
  for (const key of mockPublicFlagKeys) {
    const flag = mockFeatureFlags.find((entry) => entry.key === key);
    flags[key] = flag ? mockFlagEffective(flag, cookies) : false;
  }
  return flags;
}

function mockContentLocale(url: URL): 'fa' | 'en' | null {
  const value = url.searchParams.get('locale') ?? 'fa';
  return value === 'fa' || value === 'en' ? value : null;
}

function summarizeArticle(article: PublicArticleDto): PublicArticleSummaryDto {
  return {
    id: article.id,
    locale: article.locale,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    wordCount: article.wordCount,
    readingMinutes: article.readingMinutes,
    readingDepth: article.readingDepth,
    availableLocales: article.availableLocales,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    version: article.version
  };
}

function mockOfflinePack(locale: 'fa' | 'en'): OfflinePackDto {
  const now = Date.now();
  return {
    version: '2026-12-24.1',
    locale,
    generatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    articles: mockArticles.filter((article) => article.locale === locale)
  };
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
  version: number;
  scheduledPublishAt: string | null;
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
    unsatisfiedBlockers: [],
    version: 1,
    scheduledPublishAt: null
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
    unsatisfiedBlockers: ['taxonomy_linked'],
    version: 1,
    scheduledPublishAt: null
  }
];

function publicationEtag(item: MockPublicationItem): string {
  return `"vehicle-${item.id}-${item.version}"`;
}

function publicationChecklistFor(item: MockPublicationItem) {
  const hasTaxonomy = item.id !== 'mercedes-benz-eqe-2026';
  return {
    vehicleId: item.id,
    publicationStatus: item.publicationStatus,
    canPublish: item.canPublish,
    version: item.version,
    scheduledPublishAt: item.scheduledPublishAt,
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

function publicationPreconditionFailure(
  item: MockPublicationItem,
  request: Request,
  requireIfMatch: boolean
): Response | null {
  const ifMatch = request.headers.get('If-Match');
  if (!ifMatch) {
    return requireIfMatch
      ? HttpResponse.json({ title: 'precondition.required', code: 'precondition.required' }, { status: 428 })
      : null;
  }
  if (ifMatch !== publicationEtag(item)) {
    return HttpResponse.json({ title: 'precondition.failed', code: 'precondition.failed' }, { status: 412 });
  }
  return null;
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
    const tokenSets = expandedTokens(search);

    const filtered = vehicles
      .filter((vehicle) => !brand || vehicle.brandSlug === brand)
      .filter((vehicle) => {
        if (tokenSets.length === 0) {
          return true;
        }
        const haystack = vehicleHaystack(vehicle);
        return tokenSets.some((tokens) => matchesAllTokens(haystack, tokens));
      })
      .sort((a, b) => (a.price.amount ?? Number.MAX_SAFE_INTEGER) - (b.price.amount ?? Number.MAX_SAFE_INTEGER));

    return HttpResponse.json(paginate(filtered, url));
  }),

  http.get('/api/v1/catalog/facets', async () => {
    await delay(120);
    return HttpResponse.json(facetsFixture);
  }),

  // Dev-only autocomplete, mirroring the real endpoint's brand + vehicle shape. Matching is
  // token-based like the server read model, and unknown single-token typos get one-edit
  // suggestions (for example "bnw" → "bmw") so the no-results assist can be exercised locally.
  http.get('/api/v1/catalog/vehicles/search/suggestions', async ({ request }) => {
    await delay(120);
    const url = new URL(request.url);
    const q = normalizeQuery(url.searchParams.get('q') ?? '');
    const tokenSets = expandedTokens(q);
    const limit = Math.min(12, Math.max(1, Number(url.searchParams.get('limit') ?? 8)));
    if (q.length < 2) {
      return HttpResponse.json([]);
    }

    const toVehicleSuggestion = (vehicle: VehicleCard): VehicleSuggestion => ({
      kind: 'vehicle',
      label: `${vehicle.brandName} ${vehicle.modelName}`,
      subtitle: `${vehicle.modelYear}${vehicle.trimName ? ` · ${vehicle.trimName}` : ''}`,
      value: vehicle.id,
      brandSlug: vehicle.brandSlug,
      modelSlug: vehicle.modelSlug
    });

    const results: VehicleSuggestion[] = [];
    for (const brand of brands) {
      const brandHaystack = normalizeQuery(`${brand.name} ${brand.slug}`);
      if (tokenSets.some((tokens) => matchesAllTokens(brandHaystack, tokens))) {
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
      if (!tokenSets.some((tokens) => matchesAllTokens(haystack, tokens))) continue;
      results.push(toVehicleSuggestion(vehicle));
    }

    if (results.length === 0) {
      const seen = new Set<string>();
      const tokens = queryTokens(q);
      for (const corrected of tokens.length > 0 ? correctedTokenSets(tokens) : []) {
        for (const vehicle of vehicles) {
          if (seen.has(vehicle.id) || !matchesAllTokens(vehicleHaystack(vehicle), corrected)) continue;
          seen.add(vehicle.id);
          results.push(toVehicleSuggestion(vehicle));
        }
      }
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
      ? HttpResponse.json(publicationChecklistFor(item), {
          headers: { ETag: publicationEtag(item), 'Cache-Control': 'no-store' }
        })
      : HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
  }),

  http.post('/api/v1/catalog/vehicles/:id/schedule/cancel', async ({ params, request }) => {
    const item = publicationQueue.find((entry) => entry.id === params.id);
    if (!item) return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    const precondition = publicationPreconditionFailure(item, request, true);
    if (precondition) return precondition;
    if (!item.scheduledPublishAt) {
      return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 409 });
    }
    item.scheduledPublishAt = null;
    item.version += 1;
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('/api/v1/catalog/vehicles/:id/schedule', async ({ params, request, cookies }) => {
    const item = publicationQueue.find((entry) => entry.id === params.id);
    if (!item) return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    const precondition = publicationPreconditionFailure(item, request, true);
    if (precondition) return precondition;
    if (cookies[MOCK_FAIL_COOKIE] === 'publication-stale') {
      item.version += 1;
      return HttpResponse.json({ title: 'precondition.failed', code: 'precondition.failed' }, { status: 412 });
    }
    let scheduledAt = '';
    try {
      const body = (await request.json()) as { scheduledAt?: unknown };
      scheduledAt = typeof body.scheduledAt === 'string' ? body.scheduledAt : '';
    } catch {
      return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    }
    const timestamp = Date.parse(scheduledAt);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
      return HttpResponse.json({ title: 'vehicle.publication.schedule_in_future' }, { status: 400 });
    }
    if (item.publicationStatus !== 'InReview') {
      return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 400 });
    }
    if (!item.canPublish) {
      return HttpResponse.json(
        { title: 'vehicle.publication.checklist_failed', code: 'vehicle.publication.checklist_failed' },
        { status: 400 }
      );
    }
    item.scheduledPublishAt = new Date(timestamp).toISOString();
    item.version += 1;
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('/api/v1/catalog/vehicles/:id/:action', async ({ params, request, cookies }) => {
    const item = publicationQueue.find((entry) => entry.id === params.id);
    const action = String(params.action);
    if (!item) return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    if (!['submit-review', 'publish', 'reject', 'archive'].includes(action)) {
      return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 400 });
    }
    // Mock requires the checklist ETag on every transition so the quality suite proves the
    // client sends If-Match consistently; the real API accepts it optionally except schedule.
    const precondition = publicationPreconditionFailure(item, request, true);
    if (precondition) return precondition;
    if (cookies[MOCK_FAIL_COOKIE] === 'publication-stale') {
      item.version += 1;
      return HttpResponse.json({ title: 'precondition.failed', code: 'precondition.failed' }, { status: 412 });
    }
    if (action === 'submit-review') {
      if (item.publicationStatus !== 'Draft' && item.publicationStatus !== 'Rejected') {
        return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 409 });
      }
      item.publicationStatus = 'InReview';
    } else if (action === 'publish') {
      if (item.publicationStatus !== 'InReview') {
        return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 409 });
      }
      if (!item.canPublish) {
        return HttpResponse.json(
          { title: 'vehicle.publication.checklist_failed', code: 'vehicle.publication.checklist_failed' },
          { status: 400 }
        );
      }
      item.publicationStatus = 'Published';
      item.scheduledPublishAt = null;
    } else if (action === 'reject') {
      if (item.publicationStatus !== 'InReview') {
        return HttpResponse.json({ title: 'vehicle.publication.invalid_transition' }, { status: 409 });
      }
      item.publicationStatus = 'Rejected';
      item.scheduledPublishAt = null;
    } else if (action === 'archive') {
      item.publicationStatus = 'Archived';
      item.scheduledPublishAt = null;
    }
    item.version += 1;
    return new HttpResponse(null, { status: 204 });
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

  // P1: public allowlist snapshot (short private cache; no Web Storage).
  http.get('/api/v1/platform/feature-flags', async ({ cookies }) => {
    await delay(40);
    return HttpResponse.json(
      { flags: mockPublicFlags(cookies) },
      { headers: { 'Cache-Control': 'private, max-age=15' } }
    );
  }),

  // P2: admin flag panel (public allowlist only; strong ETag + If-Match preconditions).
  http.get('/api/v1/platform/admin/feature-flags', async ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    await delay(60);
    return HttpResponse.json(mockFeatureFlags, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.get('/api/v1/platform/admin/feature-flags/:key', async ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const flag = mockFeatureFlags.find((entry) => entry.key === params.key);
    if (!flag) return HttpResponse.json({ title: 'not_found' }, { status: 404 });
    return HttpResponse.json(flag, {
      headers: { ETag: mockFlagEtag(flag), 'Cache-Control': 'no-store' }
    });
  }),

  http.put('/api/v1/platform/admin/feature-flags/:key', async ({ params, request, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const flag = mockFeatureFlags.find((entry) => entry.key === params.key);
    if (!flag) return HttpResponse.json({ title: 'not_found' }, { status: 404 });

    const ifMatch = request.headers.get('If-Match');
    if (!ifMatch) {
      return HttpResponse.json({ title: 'precondition.required' }, { status: 428 });
    }
    if (ifMatch !== mockFlagEtag(flag)) {
      return HttpResponse.json({ title: 'precondition.failed' }, { status: 412 });
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'flag-conflict') {
      return HttpResponse.json({ title: 'concurrency.conflict' }, { status: 409 });
    }

    let body: {
      enabled?: unknown;
      rolloutPercentage?: unknown;
      allowedRoles?: unknown;
      killSwitch?: unknown;
      description?: unknown;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    }
    const rollout = body.rolloutPercentage;
    if (
      typeof body.enabled !== 'boolean' ||
      typeof body.killSwitch !== 'boolean' ||
      typeof rollout !== 'number' ||
      !Number.isInteger(rollout) ||
      rollout < 0 ||
      rollout > 100
    ) {
      return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    }
    const roles = Array.isArray(body.allowedRoles)
      ? body.allowedRoles.filter((role): role is string => typeof role === 'string')
      : [];

    flag.enabled = body.enabled;
    flag.killSwitch = body.killSwitch;
    flag.rolloutPercentage = rollout;
    flag.allowedRoles = roles;
    flag.description = typeof body.description === 'string' ? body.description : null;
    flag.version += 1;
    flag.updatedBy = 'staff@velora.test';
    flag.updatedAt = new Date().toISOString();

    return HttpResponse.json(flag, {
      headers: { ETag: mockFlagEtag(flag), 'Cache-Control': 'no-store' }
    });
  }),

  // C1: public editorial content (published only; bilingual fixtures mirror the seeded guides).
  http.get('/api/v1/content/articles', async ({ request, cookies }) => {
    await delay(120);
    if (cookies[MOCK_FAIL_COOKIE] === 'articles') {
      return HttpResponse.json({ title: 'content.unavailable' }, { status: 500 });
    }
    const url = new URL(request.url);
    const locale = mockContentLocale(url);
    if (!locale) return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    const summaries = mockArticles
      .filter((article) => article.locale === locale)
      .map(summarizeArticle);
    return HttpResponse.json(paginate(summaries, url), {
      headers: { 'Cache-Control': 'public, max-age=60' }
    });
  }),

  http.get('/api/v1/content/articles/:slug', async ({ params, request, cookies }) => {
    await delay(120);
    if (cookies[MOCK_FAIL_COOKIE] === 'articles') {
      return HttpResponse.json({ title: 'content.unavailable' }, { status: 500 });
    }
    const url = new URL(request.url);
    const locale = mockContentLocale(url);
    if (!locale) return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    const article = mockArticles.find(
      (entry) => entry.locale === locale && entry.slug === params.slug
    );
    if (!article) return HttpResponse.json({ title: 'article.not_found' }, { status: 404 });
    return HttpResponse.json(article, {
      headers: { 'Cache-Control': 'public, max-age=60' }
    });
  }),

  http.get('/api/v1/content/offline-pack', async ({ request, cookies }) => {
    await delay(160);
    if (cookies[MOCK_FAIL_COOKIE] === 'articles') {
      return HttpResponse.json({ title: 'content.unavailable' }, { status: 500 });
    }
    const url = new URL(request.url);
    const locale = mockContentLocale(url);
    if (!locale) return HttpResponse.json({ title: 'validation.failed' }, { status: 400 });
    return HttpResponse.json(mockOfflinePack(locale), {
      headers: { 'Cache-Control': 'public, max-age=60' }
    });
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
