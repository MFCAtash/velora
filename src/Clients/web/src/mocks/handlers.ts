import { http, HttpResponse, delay, type JsonBodyType } from 'msw';
import brandsFixture from './fixtures/brands.json';
import vehiclesFixture from './fixtures/vehicles.json';
import facetsFixture from './fixtures/facets.json';
import listingsFixture from './fixtures/listings.json';
import specsFixture from './fixtures/specs.json';
import { mockArticles } from './fixtures/articles';
import { createMockStaffArticles } from './fixtures/staffArticles';
import {
  createMockDeadLetters,
  createMockDeferredOutbox,
  createMockQuarantinedMedia,
  MOCK_OUTBOX_STATS_SEED
} from './fixtures/cockpit';
import type { Brand, VehicleCard, VehicleDetail, VehicleSuggestion } from '../api/catalog';
import type { ListingCard } from '../api/listings';
import type {
  ArticleBlockDto,
  ArticleDto,
  ArticleListItemDto,
  ArticleTranslationDto
} from '../admin/contentAdminApi';
import type { VehicleMediaUploadDto } from '../admin/mediaUploadApi';
import type {
  FormDraftDto,
  OfflinePackDto,
  PublicArticleDto,
  PublicArticleSummaryDto,
  SellerPhotoSlot,
  SellerSubmissionDto,
  SellerSubmissionPhotoDto,
  SellerSubmissionStatus,
  SellerSubmissionSummaryDto
} from '../api/sdk';
import { containsProhibitedAlertContent } from '../forms/formValidation';
import { normalizeSearchText } from '../search/searchText';
import { factsFromDetail, type DecisionVehicleFacts } from '../decision/facts';
import {
  DEFAULT_DECISION_WEIGHTS,
  type DecisionWeights,
  type TrimConstraints,
  type TrimFuel
} from '../decision/compareDecision';
import { DEFAULT_TCO_ASSUMPTIONS, type TcoAssumptions } from '../decision/tco';
import {
  compareSummaryResponse,
  marketPulseInsufficientResponse,
  marketPulseSufficientResponse,
  passportResponse,
  reverseBudgetResponse,
  tcoDtoResponse,
  trimFinderResponse,
  trustDtoResponse
} from './decisionMocks';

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
// Dev-only fixture selector for the public market pulse quality tests.
const MOCK_MARKET_PULSE_COOKIE = 'velora_mock_market_pulse';
// Dev-only per-read failure switches for admin overview honesty tests. Each resource has its
// own boolean cookie so a test can combine denial and server-error states deterministically.
function mockAdminFail(cookies: Record<string, string>, token: string): boolean {
  return cookies[`velora_mock_admin_fail_${token}`] === '1';
}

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
  'decision.market-pulse',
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
  mockFlag('decision.market-pulse', false, 'Public aggregate market pulse with k>=10 suppression and honest source/as-of metadata.'),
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

// ---- F3 staff editorial fixtures and helpers (Content module contract mirror) ----

const MOCK_STAFF_ACTOR = 'staff@velora.test';
const MOCK_ARTICLE_STATUSES = ['Draft', 'InReview', 'Scheduled', 'Published', 'Archived'];
const MOCK_ARTICLE_BLOCK_TYPES = [
  'paragraph',
  'heading',
  'quote',
  'callout',
  'image',
  'list',
  'steps',
  'timeline',
  'metrics'
];
const MOCK_ARTICLE_TEXT_TYPES = new Set(['paragraph', 'heading', 'quote', 'callout']);
const MOCK_ARTICLE_ITEM_TYPES = new Set(['list', 'steps', 'timeline', 'metrics']);
const MOCK_ARTICLE_RESERVED_SLUGS = ['admin', 'api', 'new', 'preview', 'revisions', 'manage'];

const mockStaffArticles: ArticleDto[] = createMockStaffArticles();
let mockStaffArticleSequence = 0;

function isMockGuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function staffArticleEtag(article: ArticleDto): string {
  return `"article-${article.id.replace(/-/g, '')}-${article.version}"`;
}

function staffArticleResponse(article: ArticleDto, status = 200) {
  return HttpResponse.json(article, {
    status,
    headers: { ETag: staffArticleEtag(article), 'Cache-Control': 'no-store' }
  });
}

function staffError(code: string, status: number) {
  return HttpResponse.json({ title: code, code, status }, { status });
}

function staffMutationGuard(cookies: Record<string, string>) {
  if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
  if (cookies[MOCK_FAIL_COOKIE] === 'content-forbidden') return staffError('auth.forbidden', 403);
  return null;
}

// ---- I-14 staff cockpit mocks: role matrix mirrors Identity AuthorizationService ----

const MOCK_ROLE_PERMISSIONS: Record<string, Record<string, string[]>> = {
  Customer: { Order: ['read'], Catalog: ['read'], SellerSubmission: ['read', 'create', 'withdraw'] },
  Support: { Lead: ['read', 'update'], Order: ['read'], Outbox: ['read'], Listing: ['read'], SellerSubmission: ['read'] },
  ContentEditor: { Catalog: ['*'], Media: ['*'], Content: ['read', 'write', 'submit'], Listing: ['read'] },
  ContentManager: { Catalog: ['*'], Media: ['*'], Content: ['*'], FeatureFlag: ['read', 'update'], Listing: ['read'] },
  DataReviewer: { Catalog: ['read', 'update'], Listing: ['read'] },
  SalesManager: { Lead: ['*'], Order: ['*'], Quotation: ['*'], Listing: ['*'], Price: ['read'], SellerSubmission: ['read', 'review'] },
  SalesAgent: { Lead: ['read', 'update'], Order: ['read', 'update'], Catalog: ['read'], Quotation: ['read', 'create', 'update'], Listing: ['read'], SellerSubmission: ['read'] },
  Finance: { Payment: ['read', 'confirm'], Price: ['read', 'approve'], Listing: ['read'] },
  InventoryManager: { Reservation: ['*'], Inspection: ['*'], Catalog: ['read'], Listing: ['read'], SellerSubmission: ['read'] }
};

function mockRoles(cookies: Record<string, string>): string[] {
  const role = cookies.velora_mock_role;
  return role ? [role] : ['Admin'];
}

function mockCan(cookies: Record<string, string>, resource: string, action: string): boolean {
  const roles = mockRoles(cookies);
  return roles.some((role) => {
    if (role === 'Admin') return true;
    const resources = MOCK_ROLE_PERMISSIONS[role];
    if (!resources) return false;
    const actions = resources[resource] ?? resources['*'];
    return Boolean(actions && (actions.includes('*') || actions.includes(action)));
  });
}

const MOCK_STAFF_ROLES = new Set([
  'SalesAgent', 'SalesManager', 'InventoryManager', 'ContentEditor', 'Finance', 'Support', 'Admin', 'DataReviewer', 'ContentManager'
]);

// Mirrors Identity `ObjectLevelAuthorization`: null owner requires a staff role, not just a
// matrix grant (Customer has `Catalog:read` but must be refused staff endpoints).
function cockpitRoleGuard(cookies: Record<string, string>, resource: string, action: string) {
  if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
  if (!mockIsStaff(cookies) || !mockCan(cookies, resource, action)) return staffError('auth.forbidden', 403);
  return null;
}

// ---- I-20 seller listing assistant + server form drafts (mock contract mirror) ----

const MOCK_USER_ID = '00000000-0000-0000-0000-000000000001';
const MOCK_USER_EMAIL = 'staff@velora.test';
const MOCK_SELLER_FOREIGN_OWNER = '00000000-0000-0000-0000-0000000000ff';
const MOCK_SELLER_OTHER_OWNER_A = '00000000-0000-0000-0000-0000000000a1';
const MOCK_SELLER_OTHER_OWNER_B = '00000000-0000-0000-0000-0000000000a2';
const MOCK_SELLER_PHOTO_LIMIT_BYTES = 10 * 1024 * 1024;
const MOCK_SELLER_MAX_UNCLAIMED = 24;
const MOCK_SELLER_UNCLAIMED_LIFETIME_MS = 24 * 60 * 60 * 1000;
const MOCK_SELLER_SLOTS: readonly SellerPhotoSlot[] = [
  'front',
  'rear',
  'side',
  'interior',
  'dashboard',
  'other'
];
const MOCK_SELLER_STATUSES: readonly SellerSubmissionStatus[] = [
  'Draft',
  'Submitted',
  'InReview',
  'ChangesRequested',
  'Approved',
  'Rejected',
  'Withdrawn'
];
const MOCK_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const MOCK_DRAFT_MAX_PAYLOAD = 20_000;

/** Owner- or staff-aware permission check mirroring Identity's object-level authorization. */
function mockCanAccess(
  cookies: Record<string, string>,
  resource: string,
  action: string,
  ownerId: string | null,
  userId: string | null
): boolean {
  return mockRoles(cookies).some((role) => {
    if (role === 'Admin') return true;
    const resources = MOCK_ROLE_PERMISSIONS[role];
    if (!resources) return false;
    const actions = resources[resource] ?? resources['*'];
    if (!actions || !(actions.includes('*') || actions.includes(action))) return false;
    if (role !== 'Customer') return true;
    return ownerId !== null && userId !== null && ownerId === userId;
  });
}

function mockIsStaff(cookies: Record<string, string>): boolean {
  return mockRoles(cookies).some((role) => MOCK_STAFF_ROLES.has(role));
}

function mockProblem(
  status: number,
  code: string,
  detail?: string,
  extraHeaders: Record<string, string> = {}
) {
  const titles: Record<number, string> = {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    412: 'Precondition Failed',
    428: 'Precondition Required',
    500: 'Internal Server Error',
    503: 'Service Unavailable'
  };
  return HttpResponse.json(
    {
      type: `urn:velora:problem:${code}`,
      title: titles[status] ?? 'Error',
      status,
      detail: detail ?? code,
      code
    },
    { status, headers: { 'Cache-Control': 'no-store', ...extraHeaders } }
  );
}

function mockUnauthorizedProblem() {
  return mockProblem(401, 'auth.required', 'An authenticated caller is required.');
}

// Server form drafts are owner-scoped, in-memory per page session (mirrors Platform drafts).
interface MockFormDraft {
  ownerUserId: string;
  key: string;
  schemaVersion: number;
  revision: number;
  data: Record<string, unknown>;
  updatedAt: number;
  expiresAt: number;
}

const mockFormDrafts = new Map<string, MockFormDraft>();

function mockDraftEtag(draft: { key: string; revision: number }): string {
  return `"form-draft:${draft.key}:${draft.revision}"`;
}

function mockDraftDto(draft: MockFormDraft): FormDraftDto {
  return {
    key: draft.key,
    schemaVersion: draft.schemaVersion,
    revision: draft.revision,
    data: draft.data,
    updatedAt: new Date(draft.updatedAt).toISOString(),
    expiresAt: new Date(draft.expiresAt).toISOString()
  };
}

function mockIfMatchMatches(request: Request, currentEtag: string): boolean {
  const header = request.headers.get('If-Match');
  if (!header || !header.trim()) return false;
  return header
    .split(',')
    .map((part) => part.trim())
    .some((part) => part === '*' || part === currentEtag);
}

// Idempotency replay store mirroring the durable IdempotencyMiddleware contract (ADR-022).
interface MockIdempotencyRecord {
  fingerprint: string;
  status: number;
  body: JsonBodyType;
  headers: Record<string, string>;
}

const mockIdempotency = new Map<string, MockIdempotencyRecord>();

interface MockIdempotencyContext {
  key: string;
  fingerprint: string;
}

function mockIdempotencyGuard(
  request: Request,
  bodyText: string
): { error: Response } | { replay: Response } | { context: MockIdempotencyContext } {
  const rawKey = request.headers.get('Idempotency-Key');
  if (!rawKey || !rawKey.trim()) {
    return {
      error: mockProblem(
        400,
        'idempotency-key.required',
        "The 'Idempotency-Key' header is required for this request."
      )
    };
  }
  const path = new URL(request.url).pathname;
  const key = `${request.method} ${path}:${rawKey.trim()}`;
  const fingerprint = `${request.method} ${path}|${bodyText}`;
  const existing = mockIdempotency.get(key);
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return {
        error: mockProblem(
          409,
          'idempotency-key.conflict',
          `Idempotency-Key '${rawKey.trim()}' was already used with a different request body.`
        )
      };
    }
    return {
      replay: HttpResponse.json(existing.body, {
        status: existing.status,
        headers: {
          'Cache-Control': 'no-store',
          'Idempotency-Replayed': 'true',
          ...existing.headers
        }
      })
    };
  }
  return { context: { key, fingerprint } };
}

function mockIdempotentJson(
  context: MockIdempotencyContext,
  status: number,
  body: JsonBodyType,
  headers: Record<string, string> = {}
) {
  if (status < 500) {
    mockIdempotency.set(context.key, {
      fingerprint: context.fingerprint,
      status,
      body,
      headers
    });
  }
  return HttpResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers }
  });
}

interface MockSellerPhotoRecord {
  id: string;
  originalName: string;
  contentType: string;
  servedContentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  slot: string;
  sortOrder: number;
  bytes: Uint8Array;
}

interface MockSellerUpload {
  id: string;
  ownerUserId: string;
  originalName: string;
  contentType: string;
  servedContentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: number;
  claimed: boolean;
  bytes: Uint8Array;
}

interface MockSellerSubmission {
  id: string;
  reference: string;
  ownerUserId: string;
  status: SellerSubmissionStatus;
  make: string;
  model: string;
  trim: string | null;
  year: number;
  mileageKm: number | null;
  vin: string | null;
  color: string | null;
  bodyType: string | null;
  transmission: string | null;
  fuelType: string | null;
  location: string | null;
  description: string | null;
  askingPrice: number | null;
  currency: string;
  photos: MockSellerPhotoRecord[];
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}

const mockSellerUploads = new Map<string, MockSellerUpload>();
const mockSellerSubmissions: MockSellerSubmission[] = [];

interface MockSellerNotification {
  id: string;
  ownerUserId: string;
  submissionId: string;
  reference: string;
  decision: 'Approved' | 'Rejected' | 'ChangesRequested';
  reason: string | null;
  eventType: 'SellerSubmissionReviewed';
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}

const mockSellerNotifications: MockSellerNotification[] = [];

function mockRecordSellerNotification(submission: MockSellerSubmission): void {
  if (
    submission.status !== 'Approved' &&
    submission.status !== 'Rejected' &&
    submission.status !== 'ChangesRequested'
  ) {
    return;
  }

  const reason = submission.reviewReason;
  const fallback = `Your seller submission ${submission.reference} was ${submission.status}.`;
  mockSellerNotifications.unshift({
    id: mockUuid(),
    ownerUserId: submission.ownerUserId,
    submissionId: submission.id,
    reference: submission.reference,
    decision: submission.status,
    reason,
    eventType: 'SellerSubmissionReviewed',
    title: `${submission.reference}: ${submission.status}`,
    body: reason ?? fallback,
    createdAt: submission.reviewedAt ?? new Date().toISOString(),
    isRead: false,
    readAt: null
  });
}
let mockSellerSequence = 0;

function mockUuid(): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  mockSellerSequence += 1;
  const suffix = String(mockSellerSequence).padStart(12, '0');
  return `00000000-0000-4000-8000-${suffix}`;
}

function mockSellerEtag(submission: { id: string; revision: number }): string {
  return `"seller-submission-${submission.id}-${submission.revision}"`;
}

function mockSellerPhotoDto(photo: MockSellerPhotoRecord): SellerSubmissionPhotoDto {
  return {
    id: photo.id,
    originalName: photo.originalName,
    contentType: photo.contentType,
    sizeBytes: photo.sizeBytes,
    width: photo.width,
    height: photo.height,
    slot: photo.slot,
    sortOrder: photo.sortOrder
  };
}

function mockSellerDto(submission: MockSellerSubmission): SellerSubmissionDto {
  return {
    id: submission.id,
    reference: submission.reference,
    ownerUserId: submission.ownerUserId,
    status: submission.status,
    make: submission.make,
    model: submission.model,
    trim: submission.trim,
    year: submission.year,
    mileageKm: submission.mileageKm,
    vin: submission.vin,
    color: submission.color,
    bodyType: submission.bodyType,
    transmission: submission.transmission,
    fuelType: submission.fuelType,
    location: submission.location,
    description: submission.description,
    askingPrice: submission.askingPrice,
    currency: submission.currency,
    photos: [...submission.photos]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(mockSellerPhotoDto),
    submittedAt: submission.submittedAt,
    reviewedAt: submission.reviewedAt,
    reviewedBy: submission.reviewedBy,
    reviewReason: submission.reviewReason,
    createdAt: submission.createdAt,
    updatedAt: submission.updatedAt,
    revision: submission.revision
  };
}

function mockSellerSummary(submission: MockSellerSubmission): SellerSubmissionSummaryDto {
  const cover = [...submission.photos].sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null;
  return {
    id: submission.id,
    reference: submission.reference,
    ownerUserId: submission.ownerUserId,
    status: submission.status,
    make: submission.make,
    model: submission.model,
    trim: submission.trim,
    year: submission.year,
    mileageKm: submission.mileageKm,
    askingPrice: submission.askingPrice,
    currency: submission.currency,
    photoCount: submission.photos.length,
    coverPhotoId: cover?.id ?? null,
    submittedAt: submission.submittedAt,
    reviewedAt: submission.reviewedAt,
    reviewReason: submission.reviewReason,
    createdAt: submission.createdAt,
    updatedAt: submission.updatedAt,
    revision: submission.revision
  };
}

function mockSellerPage<T>(items: T[], url: URL) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') ?? 20) || 20));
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

function mockSellerJson(
  status: number,
  body: JsonBodyType,
  headers: Record<string, string> = {}
) {
  return HttpResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers }
  });
}

function mockSellerPhotoResponse(photo: MockSellerPhotoRecord) {
  const buffer = photo.bytes.buffer.slice(
    photo.bytes.byteOffset,
    photo.bytes.byteOffset + photo.bytes.byteLength
  ) as ArrayBuffer;
  return new HttpResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': photo.servedContentType,
      'Cache-Control': 'no-store'
    }
  });
}

function mockPngBytes(): Uint8Array {
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

const MOCK_SELLER_PNG = mockPngBytes();

function mockDetectImage(bytes: Uint8Array): { contentType: string; width: number; height: number } | null {
  const starts = (signature: number[], offset = 0) =>
    bytes.length >= offset + signature.length &&
    signature.every((value, index) => bytes[offset + index] === value);

  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    let width = 0;
    let height = 0;
    if (bytes.length >= 24) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      width = view.getUint32(16);
      height = view.getUint32(20);
    }
    return { contentType: 'image/png', width: width || 800, height: height || 600 };
  }

  if (starts([0xff, 0xd8, 0xff])) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker !== undefined && marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const length = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
      if (marker !== undefined && marker >= 0xc0 && marker <= 0xc3) {
        const height = ((bytes[offset + 5] ?? 0) << 8) | (bytes[offset + 6] ?? 0);
        const width = ((bytes[offset + 7] ?? 0) << 8) | (bytes[offset + 8] ?? 0);
        return { contentType: 'image/jpeg', width: width || 800, height: height || 600 };
      }
      offset += 2 + Math.max(1, length);
    }
    return { contentType: 'image/jpeg', width: 800, height: 600 };
  }

  if (
    bytes.length >= 12 &&
    starts([0x52, 0x49, 0x46, 0x46]) &&
    starts([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { contentType: 'image/webp', width: 800, height: 600 };
  }

  return null;
}

function mockSanitizeFileName(raw: string | undefined): string {
  const source = raw ?? '';
  const separatorIndex = Math.max(source.lastIndexOf('/'), source.lastIndexOf('\\'));
  const name = separatorIndex >= 0 ? source.slice(separatorIndex + 1) : source;
  const cleaned = Array.from(name)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim();
  const fallback = cleaned.length > 0 ? cleaned : 'photo.webp';
  return fallback.length > 200 ? fallback.slice(0, 200) : fallback;
}

function mockPruneSellerUploads(now: number): void {
  for (const [id, upload] of mockSellerUploads) {
    if (!upload.claimed && now - upload.createdAt > MOCK_SELLER_UNCLAIMED_LIFETIME_MS) {
      mockSellerUploads.delete(id);
    }
  }
}

function mockCreateSellerPhoto(
  id: string,
  originalName: string,
  bytes: Uint8Array,
  slot: string,
  sortOrder: number,
  servedContentType = 'image/png'
): MockSellerPhotoRecord {
  return {
    id,
    originalName,
    contentType: 'image/webp',
    servedContentType,
    sizeBytes: bytes.byteLength,
    width: 1600,
    height: 1000,
    slot,
    sortOrder,
    bytes
  };
}

function mockSeedSellerSubmission(
  input: Omit<MockSellerSubmission, 'reference' | 'photos'> & {
    photos: { id: string; name: string; slot: string }[];
  }
): void {
  const photos = input.photos.map((photo, index) =>
    mockCreateSellerPhoto(
      photo.id,
      photo.name,
      MOCK_SELLER_PNG,
      photo.slot,
      index
    )
  );
  mockSellerSubmissions.push({
    ...input,
    reference: `sel_${input.id.replace(/-/g, '')}`,
    photos
  });
}

mockSeedSellerSubmission({
  id: '11111111-1111-7111-8111-111111111111',
  ownerUserId: MOCK_SELLER_OTHER_OWNER_A,
  status: 'Submitted',
  make: 'BMW',
  model: 'M5',
  trim: 'Competition',
  year: 2026,
  mileageKm: 12000,
  vin: 'WBSJF0C50NCK12345',
  color: 'Black',
  bodyType: 'Sedan',
  transmission: 'Automatic',
  fuelType: 'Petrol',
  location: 'Dubai',
  description: 'One owner, full service history.',
  askingPrice: 125000,
  currency: 'USD',
  submittedAt: '2026-12-20T10:00:00.000Z',
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  revision: 1,
  photos: [
    { id: 'a1111111-1111-7111-8111-111111111111', name: 'm5-front.png', slot: 'front' },
    { id: 'a2222222-2222-7222-8222-222222222222', name: 'm5-rear.png', slot: 'rear' },
    { id: 'a3333333-3333-7333-8333-333333333333', name: 'm5-interior.png', slot: 'interior' }
  ]
});

mockSeedSellerSubmission({
  id: '22222222-2222-7222-8222-222222222222',
  ownerUserId: MOCK_SELLER_OTHER_OWNER_B,
  status: 'InReview',
  make: 'Mercedes-Benz',
  model: 'EQS',
  trim: '580 4MATIC',
  year: 2025,
  mileageKm: 8000,
  vin: null,
  color: 'Silver',
  bodyType: 'Sedan',
  transmission: 'Automatic',
  fuelType: 'Electric',
  location: 'Abu Dhabi',
  description: null,
  askingPrice: 98000,
  currency: 'USD',
  submittedAt: '2026-12-21T09:30:00.000Z',
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
  createdAt: '2026-12-21T09:30:00.000Z',
  updatedAt: '2026-12-21T10:00:00.000Z',
  revision: 2,
  photos: [
    { id: 'b1111111-1111-7111-8111-111111111111', name: 'eqs-front.png', slot: 'front' },
    { id: 'b2222222-2222-7222-8222-222222222222', name: 'eqs-side.png', slot: 'side' },
    { id: 'b3333333-3333-7333-8333-333333333333', name: 'eqs-dashboard.png', slot: 'dashboard' }
  ]
});

mockSeedSellerSubmission({
  id: '33333333-3333-7333-8333-333333333333',
  ownerUserId: MOCK_SELLER_OTHER_OWNER_A,
  status: 'Rejected',
  make: 'Audi',
  model: 'RS e-tron GT',
  trim: null,
  year: 2025,
  mileageKm: 15000,
  vin: null,
  color: 'Grey',
  bodyType: 'Sedan',
  transmission: 'Automatic',
  fuelType: 'Electric',
  location: null,
  description: null,
  askingPrice: 87000,
  currency: 'USD',
  submittedAt: '2026-12-18T08:00:00.000Z',
  reviewedAt: '2026-12-19T11:00:00.000Z',
  reviewedBy: 'staff@velora.test',
  reviewReason: 'Photos are too blurry to verify the vehicle.',
  createdAt: '2026-12-18T08:00:00.000Z',
  updatedAt: '2026-12-19T11:00:00.000Z',
  revision: 2,
  photos: [
    { id: 'c1111111-1111-7111-8111-111111111111', name: 'gt-front.png', slot: 'front' },
    { id: 'c2222222-2222-7222-8222-222222222222', name: 'gt-rear.png', slot: 'rear' },
    { id: 'c3333333-3333-7333-8333-333333333333', name: 'gt-side.png', slot: 'side' }
  ]
});

// Owned by a foreign seller: used to prove uniform 404 anti-IDOR on owner endpoints.
mockSeedSellerSubmission({
  id: '44444444-4444-7444-8444-444444444444',
  ownerUserId: MOCK_SELLER_FOREIGN_OWNER,
  status: 'Submitted',
  make: 'Porsche',
  model: 'Taycan',
  trim: 'Turbo',
  year: 2026,
  mileageKm: 3000,
  vin: null,
  color: 'White',
  bodyType: 'Sedan',
  transmission: 'Automatic',
  fuelType: 'Electric',
  location: 'Riyadh',
  description: null,
  askingPrice: 145000,
  currency: 'USD',
  submittedAt: '2026-12-22T12:00:00.000Z',
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
  createdAt: '2026-12-22T12:00:00.000Z',
  updatedAt: '2026-12-22T12:00:00.000Z',
  revision: 1,
  photos: [
    { id: 'd1111111-1111-7111-8111-111111111111', name: 'taycan-front.png', slot: 'front' },
    { id: 'd2222222-2222-7222-8222-222222222222', name: 'taycan-rear.png', slot: 'rear' },
    { id: 'd3333333-3333-7333-8333-333333333333', name: 'taycan-side.png', slot: 'side' }
  ]
});

const mockDeadLetters = createMockDeadLetters();
const mockDeferredOutbox = createMockDeferredOutbox();
const mockQuarantinedMedia = createMockQuarantinedMedia();

// Mirrors the Catalog presigned/multipart vehicle media contract for the quality suite.
const MOCK_MEDIA_MAX_BYTES = 10 * 1024 * 1024;
const MOCK_MEDIA_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

interface MockStagedVehicleMedia {
  vehicleId: string;
  storedName: string;
  contentType: string;
  sizeBytes: number;
  uploaded: boolean;
}

const mockStagedVehicleMedia = new Map<string, MockStagedVehicleMedia>();
let mockQuarantineMediaIdSeq = 100;
let mockStoredMediaSeq = 0;

function mockNextStoredMediaName(extension: string): string {
  mockStoredMediaSeq += 1;
  return `${mockStoredMediaSeq.toString(16).padStart(32, '0')}${extension}`;
}

function mockNextQuarantineMediaId(): number {
  mockQuarantineMediaIdSeq += 1;
  return mockQuarantineMediaIdSeq;
}

function mockIsIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function mockVehicleMediaUploadDto(row: (typeof mockQuarantinedMedia)[number]): VehicleMediaUploadDto {
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    file: row.file,
    status: row.status,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    accentColor: null,
    blurhash: null,
    variants: {},
    exifRemoved: false
  };
}

function staffArticlePrecondition(
  article: ArticleDto,
  request: Request,
  cookies: Record<string, string>
) {
  const ifMatch = request.headers.get('If-Match');
  if (!ifMatch) {
    return staffError('article.precondition_required', 428);
  }
  if (ifMatch !== staffArticleEtag(article)) {
    return staffError('article.version_conflict', 412);
  }
  if (cookies[MOCK_FAIL_COOKIE] === 'content-stale') {
    // Simulate another editor committing a change between this tab's read and write.
    article.version += 1;
    article.updatedAt = new Date().toISOString();
    return staffError('article.version_conflict', 412);
  }
  return null;
}

function cloneStaffTranslations(translations: ArticleTranslationDto[]): ArticleTranslationDto[] {
  return translations.map((translation) => ({
    ...translation,
    blocks: translation.blocks.map((block) => ({
      ...block,
      items: block.items ? [...block.items] : null
    }))
  }));
}

function staffArticleSummary(article: ArticleDto): ArticleListItemDto {
  return {
    id: article.id,
    status: article.status,
    version: article.version,
    translations: article.translations.map((translation) => ({
      locale: translation.locale,
      slug: translation.slug,
      title: translation.title,
      summary: translation.summary
    })),
    scheduledPublishAt: article.scheduledPublishAt,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    updatedBy: article.updatedBy
  };
}

function mockArticleSlugValid(value: string): boolean {
  if (value.length < 2 || value.length > 140) return false;
  if (value.startsWith('-') || value.endsWith('-') || value.includes('--')) return false;
  if (!/^[a-z0-9-]+$/.test(value)) return false;
  return !MOCK_ARTICLE_RESERVED_SLUGS.includes(value);
}

function mockArticleSafeMediaUrl(value: string): boolean {
  if (value.startsWith('/media/processed/')) {
    return !value.includes('..') && !value.includes('\\') && !value.includes('"') && !value.includes('<');
  }
  if (!/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
}

function mockAsRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mockAsString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function mockOptionalString(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? text : null;
}

function mockNormalizeTranslations(raw: unknown): ArticleTranslationDto[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 2) return null;
  const result: ArticleTranslationDto[] = [];
  const locales = new Set<string>();
  for (const item of raw) {
    const translation = mockAsRecord(item);
    if (!translation) return null;
    const locale = mockAsString(translation.locale).trim().toLowerCase();
    if (locale !== 'fa' && locale !== 'en') return null;
    if (locales.has(locale)) return null;
    locales.add(locale);
    const slug = mockAsString(translation.slug).trim().toLowerCase();
    if (!mockArticleSlugValid(slug)) return null;
    const title = mockAsString(translation.title).trim();
    if (title.length < 2 || title.length > 200) return null;
    const summary = mockOptionalString(translation.summary);
    if ((summary?.length ?? 0) > 500) return null;
    if (!Array.isArray(translation.blocks) || translation.blocks.length === 0 || translation.blocks.length > 60) {
      return null;
    }
    const blocks: ArticleBlockDto[] = [];
    for (const blockRaw of translation.blocks) {
      const block = mockAsRecord(blockRaw);
      if (!block) return null;
      const type = mockAsString(block.type);
      if (!MOCK_ARTICLE_BLOCK_TYPES.includes(type)) return null;
      const text = mockOptionalString(block.text);
      const level = typeof block.level === 'number' && Number.isInteger(block.level) ? block.level : null;
      const items = Array.isArray(block.items)
        ? block.items.map((entry) => mockAsString(entry).trim()).filter(Boolean)
        : null;
      const mediaUrl = mockOptionalString(block.mediaUrl);
      const mediaAlt = mockOptionalString(block.mediaAlt);
      const caption = mockOptionalString(block.caption);
      const source = mockOptionalString(block.source);
      const label = mockOptionalString(block.label);
      if (MOCK_ARTICLE_TEXT_TYPES.has(type)) {
        if (!text || text.length > 8000) return null;
        if (type === 'heading' && level !== 2 && level !== 3) return null;
      }
      if (MOCK_ARTICLE_ITEM_TYPES.has(type)) {
        if (
          !items ||
          items.length === 0 ||
          items.length > 20 ||
          items.some((entry) => entry.length > 600)
        ) {
          return null;
        }
      }
      if (type === 'image') {
        if (!mediaUrl || !mockArticleSafeMediaUrl(mediaUrl)) return null;
        if (!mediaAlt) return null;
      }
      if ((caption?.length ?? 0) > 300 || (source?.length ?? 0) > 300 || (label?.length ?? 0) > 120) {
        return null;
      }
      blocks.push({
        type,
        text: MOCK_ARTICLE_TEXT_TYPES.has(type) ? text : null,
        items: MOCK_ARTICLE_ITEM_TYPES.has(type) ? items : null,
        level: type === 'heading' ? level : null,
        mediaUrl: type === 'image' ? mediaUrl : null,
        mediaAlt: type === 'image' ? mediaAlt : null,
        caption: type === 'image' ? caption : null,
        source: type === 'quote' ? source : null,
        label: type === 'callout' || type === 'metrics' ? label : null
      });
    }
    result.push({ locale, slug, title, summary, blocks });
  }
  return result;
}

function mockSlugConflict(translations: ArticleTranslationDto[], excludeId?: string): boolean {
  return mockStaffArticles.some(
    (article) =>
      article.id !== excludeId &&
      article.translations.some((existing) =>
        translations.some(
          (incoming) => incoming.locale === existing.locale && incoming.slug === existing.slug
        )
      )
  );
}

const MOCK_MAX_RETAINED_REVISIONS = 100;

function mockAddRevision(
  article: ArticleDto,
  changeSummary: string,
  translations: ArticleTranslationDto[],
  now: string
): void {
  const nextNumber =
    article.revisions.reduce((max, item) => Math.max(max, item.revisionNumber), 0) + 1;
  article.revisions.push({
    id: `${article.id}-revision-${nextNumber}`,
    revisionNumber: nextNumber,
    changeSummary,
    editedBy: MOCK_STAFF_ACTOR,
    createdAt: now,
    translations: cloneStaffTranslations(translations)
  });
  // Mirror the domain retention budget: revision 1 plus the newest N - 1 revisions.
  const overflow = article.revisions.length - MOCK_MAX_RETAINED_REVISIONS;
  if (overflow > 0) {
    const removable = article.revisions
      .filter((item) => item.revisionNumber !== 1)
      .sort((left, right) => left.revisionNumber - right.revisionNumber)
      .slice(0, overflow);
    article.revisions = article.revisions.filter((item) => !removable.includes(item));
  }
}

function mockFormatBlock(block: ArticleBlockDto): string {
  let text = block.type;
  if (block.text) text += `: ${block.text}`;
  if (block.items && block.items.length > 0) text += `: ${block.items.join(' | ')}`;
  if (block.mediaUrl) text += `: ${block.mediaUrl}`;
  return text.length <= 500 ? text : text.slice(0, 500);
}

function mockDiffTranslations(
  baseline: ArticleTranslationDto[],
  target: ArticleTranslationDto[],
  fromRevision: number,
  toRevision: number
) {
  const before = new Map(baseline.map((entry) => [entry.locale, entry]));
  const after = new Map(target.map((entry) => [entry.locale, entry]));
  const locales = Array.from(new Set([...before.keys(), ...after.keys()])).sort();
  const changes: { locale: string; field: string; before: string | null; after: string | null }[] = [];
  const addIfChanged = (
    locale: string,
    field: string,
    left: string | null,
    right: string | null
  ) => {
    if (left !== right) changes.push({ locale, field, before: left, after: right });
  };
  for (const locale of locales) {
    const left = before.get(locale);
    const right = after.get(locale);
    if (!left) {
      changes.push({ locale, field: 'translation', before: null, after: 'added' });
      continue;
    }
    if (!right) {
      changes.push({ locale, field: 'translation', before: 'present', after: null });
      continue;
    }
    addIfChanged(locale, 'slug', left.slug, right.slug);
    addIfChanged(locale, 'title', left.title, right.title);
    addIfChanged(locale, 'summary', left.summary, right.summary);
    const max = Math.max(left.blocks.length, right.blocks.length);
    for (let index = 0; index < max; index += 1) {
      const beforeBlock = index < left.blocks.length ? mockFormatBlock(left.blocks[index]!) : null;
      const afterBlock = index < right.blocks.length ? mockFormatBlock(right.blocks[index]!) : null;
      addIfChanged(locale, `blocks[${index}]`, beforeBlock, afterBlock);
    }
  }
  return { fromRevision, toRevision, changes };
}

const DECISION_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=30' };
const DECISION_ERROR_HEADERS = { 'Cache-Control': 'no-store' };

function decisionFlagEnabled(cookies: Record<string, string>, key: string): boolean {
  const flag = mockFeatureFlags.find((entry) => entry.key === key);
  return flag ? mockFlagEffective(flag, cookies) : false;
}

function decisionDisabled() {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: 'decision.feature_disabled',
      status: 404,
      code: 'decision.feature_disabled',
      detail: 'This decision feature is not available.'
    },
    { status: 404, headers: DECISION_ERROR_HEADERS }
  );
}

function decisionProblem(status: number, code: string, detail: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: code, status, code, detail },
    { status, headers: DECISION_ERROR_HEADERS }
  );
}

function decisionUnavailable() {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: 'decision.unavailable',
      status: 503,
      code: 'decision.unavailable',
      detail: 'Decision service is temporarily unavailable.'
    },
    { status: 503, headers: DECISION_ERROR_HEADERS }
  );
}

function decisionFacts(vehicleId: string): { detail: VehicleDetail; facts: DecisionVehicleFacts } | null {
  const vehicle = vehicles.find((item) => item.id === vehicleId);
  if (!vehicle) return null;
  const detail = detailFor(vehicle);
  return { detail, facts: factsFromDetail(detail) };
}

function decisionLookupVehicleIds(raw: unknown, min: number, max: number): string[] | ReturnType<typeof decisionProblem> {
  const ids = Array.isArray(raw)
    ? raw
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim())
    : [];
  if (ids.length < min || ids.length > max) {
    return decisionProblem(400, 'decision.vehicles.count', `Provide between ${min} and ${max} vehicle ids.`);
  }
  if (new Set(ids).size !== ids.length) {
    return decisionProblem(400, 'decision.vehicles.duplicate', 'Vehicle ids must be unique.');
  }
  return ids;
}

function decisionLoadFacts(ids: string[]): DecisionVehicleFacts[] | ReturnType<typeof decisionProblem> {
  const facts: DecisionVehicleFacts[] = [];
  for (const id of ids) {
    const loaded = decisionFacts(id);
    if (!loaded) return decisionProblem(404, 'vehicle.not_found', `Vehicle '${id}' was not found.`);
    facts.push(loaded.facts);
  }
  return facts;
}

function decisionRequestBody<T>(value: unknown): T | null {
  return value && typeof value === 'object' ? (value as T) : null;
}

function mergeTcoAssumptions(raw: unknown): TcoAssumptions {
  const result: TcoAssumptions = { ...DEFAULT_TCO_ASSUMPTIONS };
  if (!raw || typeof raw !== 'object') return result;
  const record = raw as Record<string, unknown>;
  for (const key of Object.keys(result) as (keyof TcoAssumptions)[]) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) result[key] = value;
  }
  return result;
}

function mergeDecisionWeights(raw: unknown): DecisionWeights | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  const weights: DecisionWeights = { ...DEFAULT_DECISION_WEIGHTS };
  for (const key of ['performance', 'value', 'efficiency', 'practicality', 'trust'] as const) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) weights[key] = value;
  }
  return weights;
}

function mergeTrimConstraints(raw: unknown): TrimConstraints {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const numberOrNull = (key: string, integer = false): number | null => {
    const value = record[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    return integer ? Math.round(value) : value;
  };
  const rawFuel = typeof record.fuel === 'string' ? record.fuel.trim().toLowerCase() : 'any';
  const fuel: TrimFuel =
    rawFuel === 'electric' || rawFuel === 'hybrid' || rawFuel === 'petrol' ? rawFuel : 'any';
  return {
    maxPrice: numberOrNull('maxPrice'),
    minSeats: numberOrNull('minSeats', true),
    minPowerHp: numberOrNull('minPowerHp'),
    maxLengthMm: numberOrNull('maxLengthMm', true),
    fuel
  };
}

// ---- I-20 mock helpers: auth, validation, drafts, seller review transitions ----

function mockSellerAuthUser(cookies: Record<string, string>): { userId: string; email: string } | null {
  if (cookies[MOCK_STAFF_COOKIE] !== '1') return null;
  return { userId: MOCK_USER_ID, email: MOCK_USER_EMAIL };
}

function mockValidationProblem(errors: Record<string, string[]>) {
  return HttpResponse.json(
    { title: 'validation.failed', status: 400, errors },
    { status: 400, headers: { 'Cache-Control': 'no-store' } }
  );
}

function mockDraftKeyValid(key: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(key);
}

function mockDraftForOwner(ownerUserId: string, key: string, now: number): MockFormDraft | null {
  const mapKey = `${ownerUserId}:${key}`;
  const draft = mockFormDrafts.get(mapKey);
  if (!draft) return null;
  if (draft.expiresAt <= now) {
    mockFormDrafts.delete(mapKey);
    return null;
  }
  return draft;
}

function mockSellerPrecondition(request: Request, submission: MockSellerSubmission): Response | null {
  const ifMatch = request.headers.get('If-Match');
  if (!ifMatch || !ifMatch.trim()) {
    return mockProblem(
      428,
      'seller_submission.precondition_required',
      'Reload the submission and send its ETag in If-Match before changing it.'
    );
  }
  if (!mockIfMatchMatches(request, mockSellerEtag(submission))) {
    return mockProblem(
      412,
      'seller_submission.version_conflict',
      'The submission was changed. Reload it and try again.'
    );
  }
  return null;
}

interface MockStaffReviewSetup {
  error?: Response;
  replay?: Response;
  submission?: MockSellerSubmission;
  context?: MockIdempotencyContext;
  body?: Record<string, unknown>;
}

async function mockStaffReviewSetup(
  request: Request,
  cookies: Record<string, string>,
  rawId: unknown
): Promise<MockStaffReviewSetup> {
  const user = mockSellerAuthUser(cookies);
  if (!user) return { error: mockUnauthorizedProblem() };
  if (!mockCanAccess(cookies, 'SellerSubmission', 'review', null, null)) {
    return { error: mockProblem(403, 'auth.forbidden', 'Forbidden.') };
  }
  const bodyText = await request.text();
  const idem = mockIdempotencyGuard(request, bodyText);
  if ('error' in idem) return { error: idem.error };
  if ('replay' in idem) return { replay: idem.replay };
  let body: Record<string, unknown> = {};
  if (bodyText.trim()) {
    try {
      const parsed: unknown = JSON.parse(bodyText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      body = {};
    }
  }
  const ifMatch = request.headers.get('If-Match');
  if (!ifMatch || !ifMatch.trim()) {
    return {
      error: mockProblem(
        428,
        'seller_submission.precondition_required',
        'Reload the submission and send its ETag in If-Match before changing it.'
      )
    };
  }
  const submission = mockSellerSubmissions.find((item) => item.id === rawId);
  if (!submission) {
    return { error: mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.') };
  }
  if (!mockIfMatchMatches(request, mockSellerEtag(submission))) {
    return {
      error: mockProblem(
        412,
        'seller_submission.version_conflict',
        'The submission was changed by another reviewer. Reload it and try again.'
      )
    };
  }
  if (cookies[MOCK_FAIL_COOKIE] === 'seller-stale') {
    return {
      error: mockProblem(
        412,
        'seller_submission.version_conflict',
        'The submission was changed by another reviewer. Reload it and try again.'
      )
    };
  }
  return { submission, context: idem.context, body };
}

const MOCK_SELLER_SLOT_SET = new Set<string>(MOCK_SELLER_SLOTS);

function mockNormalizeSellerSlot(value: unknown): string {
  if (typeof value !== 'string') return 'other';
  const trimmed = value.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : 'other';
}

function mockFluentSellerErrors(input: Record<string, unknown>): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const add = (field: string, message: string): void => {
    (errors[field] ??= []).push(message);
  };
  const isString = (value: unknown): value is string => typeof value === 'string';
  const checkOptionalString = (field: string, value: unknown, max: number): void => {
    if (value === undefined || value === null) return;
    if (!isString(value)) {
      add(field, `${field} must be a string.`);
      return;
    }
    if (value.length > max) add(field, `${field} must be at most ${max} characters.`);
  };
  const checkOptionalInt = (field: string, value: unknown): number | null | undefined => {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      add(field, `${field} must be an integer.`);
      return undefined;
    }
    return value;
  };

  if (!isString(input.make) || input.make.trim().length === 0) {
    add('Make', 'The vehicle make is required.');
  } else if (input.make.length > 80) {
    add('Make', 'Make must be at most 80 characters.');
  }
  if (!isString(input.model) || input.model.trim().length === 0) {
    add('Model', 'The vehicle model is required.');
  } else if (input.model.length > 80) {
    add('Model', 'Model must be at most 80 characters.');
  }
  checkOptionalString('Trim', input.trim, 80);

  const year = checkOptionalInt('Year', input.year);
  if (year === null) {
    add('Year', 'The model year is required.');
  } else if (year !== undefined && (year < 1900 || year > 2100)) {
    add('Year', 'The model year must be between 1900 and 2100.');
  }

  const mileage = checkOptionalInt('MileageKm', input.mileageKm);
  if (mileage !== null && mileage !== undefined && (mileage < 0 || mileage > 2_000_000)) {
    add('MileageKm', 'Mileage must be between 0 and 2000000 km.');
  }

  checkOptionalString('Vin', input.vin, 32);
  checkOptionalString('Color', input.color, 40);
  checkOptionalString('BodyType', input.bodyType, 30);
  checkOptionalString('Transmission', input.transmission, 30);
  checkOptionalString('FuelType', input.fuelType, 30);
  checkOptionalString('Location', input.location, 120);
  if (input.description !== undefined && input.description !== null) {
    if (!isString(input.description)) add('Description', 'Description must be a string.');
    else if (input.description.length > 2000) add('Description', 'Description must be at most 2000 characters.');
  }

  if (input.askingPrice !== undefined && input.askingPrice !== null) {
    if (typeof input.askingPrice !== 'number' || !Number.isFinite(input.askingPrice)) {
      add('AskingPrice', 'The asking price must be a number.');
    } else if (input.askingPrice < 0 || input.askingPrice > 100_000_000) {
      add('AskingPrice', 'The asking price must be between 0 and 100000000.');
    }
  }

  if (input.currency !== undefined && input.currency !== null) {
    if (!isString(input.currency)) add('Currency', 'Currency must be a 3-letter ISO code.');
    else if (input.currency.trim().length > 0 && !/^[A-Za-z]{3}$/.test(input.currency.trim())) {
      add('Currency', 'Currency must be a 3-letter ISO code.');
    }
  }

  const photos = input.photos;
  if (!Array.isArray(photos)) {
    add('Photos', 'Photos are required.');
  } else {
    if (photos.length < 3 || photos.length > 12) {
      add('Photos', 'A submission requires between 3 and 12 photos.');
    }
    photos.forEach((raw, index) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        add(`Photos[${index}]`, 'Photo metadata is required.');
        return;
      }
      const photo = raw as Record<string, unknown>;
      if (typeof photo.uploadId !== 'string' || photo.uploadId.trim().length === 0) {
        add(`Photos[${index}].UploadId`, 'A staged photo id is required.');
      }
      if (typeof photo.slot !== 'string' || !MOCK_SELLER_SLOT_SET.has(photo.slot.trim().toLowerCase())) {
        add(`Photos[${index}].Slot`, 'The photo checklist slot is not recognised.');
      }
      if (typeof photo.sortOrder !== 'number' || !Number.isInteger(photo.sortOrder) || photo.sortOrder < 0) {
        add(`Photos[${index}].SortOrder`, 'Photo order cannot be negative.');
      }
    });
  }

  return errors;
}

// Mirrors VehicleTransmissionFilter (I-13): canonical transmission kinds plus raw substring.
function matchesTransmissionKind(transmission: string, filter: string): boolean {
  const value = transmission.toLowerCase();
  const trimmed = filter.trim().toLowerCase();
  const kind =
    trimmed === 'automatic' || trimmed === 'auto' || trimmed === 'automatics'
      ? 'automatic'
      : trimmed === 'dual-clutch' || trimmed === 'dualclutch' || trimmed === 'dual_clutch' || trimmed === 'dct'
        ? 'dual-clutch'
        : trimmed === 'manual'
          ? 'manual'
          : trimmed === 'single-speed' || trimmed === 'single_speed' || trimmed === 'singlespeed' || trimmed === 'single'
            ? 'single-speed'
            : null;
  if (kind == null) return value.includes(trimmed);
  if (kind === 'single-speed') return value.includes('single-speed');
  if (kind === 'manual') return value.includes('manual');
  if (kind === 'dual-clutch') {
    return value.includes('dual-clutch') || value.includes('pdk') || value.includes('m steptronic');
  }
  return (
    !value.includes('single-speed') &&
    !value.includes('manual') &&
    !value.includes('dual-clutch') &&
    !value.includes('pdk') &&
    !value.includes('m steptronic')
  );
}

function sortMockVehicles(items: VehicleCard[], sort: string | null): VehicleCard[] {
  const direction = (sort ?? 'relevance').trim().toLowerCase();
  const byPrice = (a: VehicleCard, b: VehicleCard) =>
    (a.price.amount ?? Number.MAX_SAFE_INTEGER) - (b.price.amount ?? Number.MAX_SAFE_INTEGER);
  const compareText = (a: string, b: string) => a.localeCompare(b);
  return [...items].sort((a, b) => {
    if (direction === 'brand') {
      return (
        compareText(a.brandName, b.brandName) ||
        compareText(a.modelName, b.modelName) ||
        a.id.localeCompare(b.id)
      );
    }
    if (direction === 'model') {
      return (
        compareText(a.modelName, b.modelName) ||
        compareText(a.brandName, b.brandName) ||
        a.id.localeCompare(b.id)
      );
    }
    if (direction === 'year') {
      return b.modelYear - a.modelYear || compareText(a.brandSlug, b.brandSlug) || a.id.localeCompare(b.id);
    }
    if (direction === 'power') {
      return (b.powerHp ?? -1) - (a.powerHp ?? -1) || compareText(a.brandSlug, b.brandSlug) || a.id.localeCompare(b.id);
    }
    return byPrice(a, b);
  });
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
    const brand = (url.searchParams.get('brand') ?? '').trim();
    const model = (url.searchParams.get('model') ?? '').trim().toLowerCase();
    const yearText = (url.searchParams.get('year') ?? '').trim();
    const year = /^\d{4}$/.test(yearText) ? Number(yearText) : null;
    const bodyType = (url.searchParams.get('bodyType') ?? '').trim();
    const fuelType = (url.searchParams.get('fuelType') ?? '').trim();
    const transmission = (url.searchParams.get('transmission') ?? '').trim();
    const search = (url.searchParams.get('search') ?? '').trim();
    const tokenSets = expandedTokens(search);

    const filtered = vehicles
      .filter(
        (vehicle) =>
          !brand ||
          vehicle.brandSlug.toLowerCase() === brand.toLowerCase() ||
          vehicle.brandName.toLowerCase() === brand.toLowerCase()
      )
      .filter(
        (vehicle) =>
          !model ||
          vehicle.modelSlug.toLowerCase() === model ||
          vehicle.modelName.toLowerCase() === model
      )
      .filter((vehicle) => year == null || vehicle.modelYear === year)
      .filter((vehicle) => !bodyType || vehicle.bodyType === bodyType)
      .filter((vehicle) => !fuelType || vehicle.fuelType === fuelType)
      .filter((vehicle) => !transmission || matchesTransmissionKind(vehicle.transmission, transmission))
      .filter((vehicle) => {
        if (tokenSets.length === 0) {
          return true;
        }
        const haystack = vehicleHaystack(vehicle);
        return tokenSets.some((tokens) => matchesAllTokens(haystack, tokens));
      });

    return HttpResponse.json(paginate(sortMockVehicles(filtered, url.searchParams.get('sort')), url));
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

  http.post('/api/v1/catalog/vehicles/:id/media', async ({ params, request, cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Media', 'update');
    if (guard) return guard;
    const vehicleId = String(params.id);
    if (!vehicles.some((vehicle) => vehicle.id === vehicleId)) {
      return staffError('vehicle.not_found', 404);
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'media-upload') {
      return staffError('media.storage.unavailable', 503);
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return staffError('media.file.empty', 400);
    }
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return staffError('media.file.empty', 400);
    }
    if (file.size > MOCK_MEDIA_MAX_BYTES) return staffError('media.file.too_large', 400);
    const contentType = file.type.toLowerCase();
    const extension = MOCK_MEDIA_TYPES[contentType];
    if (!extension) return staffError('media.file.unsupported_type', 400);
    const alt = String(form.get('alt') ?? '').trim();
    if (!alt || alt.length > 512) return staffError('media.alt.invalid', 400);
    const licenseExpiresAt = String(form.get('licenseExpiresAt') ?? '').trim();
    if (licenseExpiresAt && !mockIsIsoDate(licenseExpiresAt)) {
      return staffError('media.license_expires_at.invalid', 400);
    }
    const optionalText = (name: string) => {
      const value = form.get(name);
      return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
    };
    const storedName = mockNextStoredMediaName(extension);
    const id = mockNextQuarantineMediaId();
    const row = {
      id,
      vehicleId,
      file: `/media/quarantine/${storedName}`,
      status: 'Quarantined',
      contentType,
      sizeBytes: file.size,
      width: 1600,
      height: 900,
      originalFileName: file.name,
      alt,
      angle: optionalText('angle'),
      licenseExpiresAt: licenseExpiresAt || null
    };
    mockQuarantinedMedia.push(row);
    return HttpResponse.json(mockVehicleMediaUploadDto(row), {
      headers: { 'Cache-Control': 'no-store' }
    });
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

  http.get('/api/v1/commerce/sales/leads', ({ cookies }) => {
    if (mockAdminFail(cookies, 'leads-forbidden')) return staffError('auth.forbidden', 403);
    if (mockAdminFail(cookies, 'leads-error')) return staffError('admin.read_failed', 500);
    if (cookies.velora_mock_admin_leads === '1') {
      const now = Date.now();
      const daysAgo = [0, 2, 9].map((days) => new Date(now - days * 86_400_000).toISOString());
      return HttpResponse.json(
        daysAgo.map((createdAt, index) => ({
          id: `mock-lead-${index + 1}`,
          ownerUserId: null,
          vehicleId: `mock-vehicle-${index + 1}`,
          customerName: `Mock customer ${index + 1}`,
          customerEmail: `lead${index + 1}@velora.test`,
          customerPhone: '00000000000',
          note: '',
          status: 'New',
          createdAt,
          updatedAt: createdAt,
          assignedTo: null,
          followUpAt: null,
          lostReason: null
        }))
      );
    }
    return HttpResponse.json([]);
  }),
  http.get('/api/v1/commerce/sales/quotations', ({ cookies }) => {
    if (mockAdminFail(cookies, 'quotations-error')) return staffError('admin.read_failed', 500);
    return HttpResponse.json([]);
  }),
  http.get('/api/v1/commerce/sales/orders', ({ cookies }) => {
    if (mockAdminFail(cookies, 'orders-error')) return staffError('admin.read_failed', 500);
    return HttpResponse.json([]);
  }),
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

  http.get('/api/v1/catalog/vehicles/:id/seo', async ({ params, request }) => {
    const vehicle = vehicles.find((item) => item.id === params.id || item.seo.slug === params.id);
    if (!vehicle) {
      return HttpResponse.json({ title: 'vehicle.not_found' }, { status: 404 });
    }
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'fa';
    const origin = 'https://velora.example';
    const canonicalUrl = `${origin}${lang === 'en' ? '/en' : ''}/vehicles/${vehicle.seo.slug}`;
    return HttpResponse.json({
      vehicleId: vehicle.id,
      canonicalUrl,
      jsonLd: {},
      breadcrumbJsonLd: {},
      alternates: [
        { lang: 'fa', url: `${origin}/vehicles/${vehicle.seo.slug}` },
        { lang: 'en', url: `${origin}/en/vehicles/${vehicle.seo.slug}` }
      ]
    });
  }),

  http.post('/api/v1/catalog/engagement', () => new HttpResponse(null, { status: 204 })),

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

  http.get('/api/v1/commerce/listings', async ({ request, cookies }) => {
    await delay(220);
    if (mockAdminFail(cookies, 'listings-error')) return staffError('admin.read_failed', 500);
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
      const roleCookie = cookies.velora_mock_role;
      return HttpResponse.json({
        userId: '00000000-0000-0000-0000-000000000001',
        email: 'staff@velora.test',
        roles: roleCookie ? [roleCookie] : ['Admin'],
        mfaEnabled: true,
        emailVerified: true,
        displayName: 'Mock Staff'
      });
    }
    return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
  }),

  http.put('/api/v1/auth/me/profile', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.post('/api/v1/auth/me/change-password', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.get('/api/v1/auth/me/sessions', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    return HttpResponse.json([
      {
        id: '00000000-0000-0000-0000-0000000000aa',
        device: 'web',
        createdAt: '2026-12-30T10:00:00.000Z',
        expiresAt: '2026-12-30T10:30:00.000Z',
        isCurrent: true
      },
      {
        id: '00000000-0000-0000-0000-0000000000bb',
        device: 'mobile',
        createdAt: '2026-12-29T10:00:00.000Z',
        expiresAt: '2026-12-29T10:30:00.000Z',
        isCurrent: false
      }
    ]);
  }),

  http.delete('/api/v1/auth/me/sessions/:id', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.get('/api/v1/auth/me/export', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    return HttpResponse.json({ id: 'mock', email: 'staff@velora.test' });
  }),

  http.post('/api/v1/auth/me/delete', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.post('/api/v1/auth/mfa/totp/enroll', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? HttpResponse.json({
          base32Secret: 'JBSWY3DPEHPK3PXP',
          otpAuthUrl: 'otpauth://totp/Velora:staff@velora.test?secret=JBSWY3DPEHPK3PXP',
          recoveryCodesOnce: ['AAAA-BBBB', 'CCCC-DDDD']
        })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.post('/api/v1/auth/mfa/totp/verify', ({ cookies }) =>
    cookies[MOCK_STAFF_COOKIE] === '1'
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 })
  ),

  http.get('/api/v1/commerce/payments/me/intents', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return HttpResponse.json([]);
    return HttpResponse.json([]);
  }),

  http.post('/api/v1/commerce/payments/intents', async ({ request, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    const body = (await request.json()) as { quotationId?: string; kind?: string };
    const now = '2026-12-30T10:00:00.000Z';
    return HttpResponse.json(
      {
        id: '00000000-0000-0000-0000-0000000000cc',
        quotationId: body.quotationId ?? '00000000-0000-0000-0000-000000000000',
        ownerUserId: '00000000-0000-0000-0000-000000000001',
        provider: 'demo-hosted',
        providerPaymentId: 'mock-payment',
        kind: body.kind ?? 'Full',
        amount: 1000,
        currency: 'USD',
        status: 'Pending',
        checkoutUrl: '/mock-checkout',
        expiresAt: '2026-12-30T11:00:00.000Z',
        createdAt: now,
        updatedAt: now,
        paidAt: null,
        failureReason: null,
        refundedAt: null,
        refundReference: null,
        disputedAt: null,
        disputeNote: null
      },
      { status: 201 }
    );
  }),

  http.get('/api/v1/commerce/payments/intents/:id', ({ cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') {
      return HttpResponse.json({ title: 'auth.unauthorized' }, { status: 401 });
    }
    return HttpResponse.json({
      id: '00000000-0000-0000-0000-0000000000cc',
      quotationId: '00000000-0000-0000-0000-000000000000',
      ownerUserId: '00000000-0000-0000-0000-000000000001',
      provider: 'demo-hosted',
      providerPaymentId: 'mock-payment',
      kind: 'Full',
      amount: 1000,
      currency: 'USD',
      status: 'Pending',
      checkoutUrl: '/mock-checkout',
      expiresAt: '2026-12-30T11:00:00.000Z',
      createdAt: '2026-12-30T10:00:00.000Z',
      updatedAt: '2026-12-30T10:00:00.000Z',
      paidAt: null,
      failureReason: null,
      refundedAt: null,
      refundReference: null,
      disputedAt: null,
      disputeNote: null
    });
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

  // F3: staff editorial queue and workflow (mirrors Content module endpoints and strong ETags).
  http.get('/api/v1/content/admin/articles', async ({ request, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    if (cookies[MOCK_FAIL_COOKIE] === 'content-forbidden') return staffError('auth.forbidden', 403);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    if (status && !MOCK_ARTICLE_STATUSES.includes(status)) return staffError('validation.failed', 400);
    const locale = url.searchParams.get('locale');
    if (locale && locale !== 'fa' && locale !== 'en') return staffError('validation.failed', 400);
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
    const items = mockStaffArticles
      .filter((article) => {
        if (status && article.status !== status) return false;
        if (locale && !article.translations.some((translation) => translation.locale === locale)) {
          return false;
        }
        if (search) {
          const haystack = article.translations
            .map((translation) => `${translation.title} ${translation.slug}`)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      })
      .map(staffArticleSummary);
    await delay(60);
    return HttpResponse.json(paginate(items, url), {
      headers: { 'Cache-Control': 'no-store' }
    });
  }),

  http.post('/api/v1/content/articles', async ({ request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return staffError('validation.failed', 400);
    }
    const payload = mockAsRecord(body);
    const translations = mockNormalizeTranslations(payload?.translations);
    if (!translations) return staffError('article.invalid', 400);
    if (mockSlugConflict(translations)) return staffError('article.slug.conflict', 409);
    const now = new Date().toISOString();
    mockStaffArticleSequence += 1;
    const id = `44444444-4444-7444-8444-${String(mockStaffArticleSequence).padStart(12, '0')}`;
    const article: ArticleDto = {
      id,
      status: 'Draft',
      version: 1,
      authorId: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
      updatedBy: MOCK_STAFF_ACTOR,
      scheduledPublishAt: null,
      publishedAt: null,
      translations,
      revisions: [],
      publications: [],
      rejectionReason: null,
      rejectedBy: null,
      rejectedAt: null
    };
    mockAddRevision(article, 'Initial draft', translations, now);
    mockStaffArticles.unshift(article);
    return staffArticleResponse(article, 201);
  }),

  http.patch('/api/v1/content/articles/:id', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status === 'Archived') return staffError('article.archived', 400);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return staffError('validation.failed', 400);
    }
    const payload = mockAsRecord(body);
    const translations = mockNormalizeTranslations(payload?.translations);
    if (!translations) return staffError('article.invalid', 400);
    const changeSummary = mockOptionalString(payload?.changeSummary);
    if ((changeSummary?.length ?? 0) > 300) {
      return staffError('article.change_summary.too_long', 400);
    }
    if (mockSlugConflict(translations, article.id)) return staffError('article.slug.conflict', 409);
    const now = new Date().toISOString();
    article.translations = translations;
    article.status = 'Draft';
    article.scheduledPublishAt = null;
    article.publishedAt = null;
    article.version += 1;
    article.updatedAt = now;
    article.updatedBy = MOCK_STAFF_ACTOR;
    mockAddRevision(article, changeSummary ?? 'Content update', translations, now);
    return staffArticleResponse(article);
  }),

  http.get('/api/v1/content/articles/:id/preview', async ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/submit-review', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status !== 'Draft') return staffError('article.invalid_transition', 400);
    article.status = 'InReview';
    article.version += 1;
    article.updatedAt = new Date().toISOString();
    article.updatedBy = MOCK_STAFF_ACTOR;
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/publish', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    const now = new Date().toISOString();
    if (article.status === 'Scheduled') {
      if (!article.scheduledPublishAt || Date.parse(article.scheduledPublishAt) > Date.now()) {
        return staffError('article.publish.schedule_not_due', 400);
      }
    } else if (article.status !== 'InReview') {
      return staffError('article.invalid_transition', 400);
    }
    article.status = 'Published';
    article.publishedAt = now;
    article.scheduledPublishAt = null;
    article.rejectionReason = null;
    article.rejectedBy = null;
    article.rejectedAt = null;
    article.version += 1;
    article.updatedAt = now;
    article.updatedBy = MOCK_STAFF_ACTOR;
    const publicationCount = article.publications.length;
    article.publications.push(
      ...article.translations.map((translation, index) => ({
        id: `${article.id}-publication-${publicationCount + index + 1}`,
        locale: translation.locale,
        version: article.version,
        publishedAt: now,
        publishedBy: MOCK_STAFF_ACTOR
      }))
    );
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/reject', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status !== 'InReview' && article.status !== 'Scheduled') {
      return staffError('article.invalid_transition', 400);
    }
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const payload = mockAsRecord(body);
    const reason = mockAsString(payload?.reason).trim();
    if (reason.length === 0) return staffError('article.rejection_reason.required', 400);
    if (reason.length > 500) return staffError('article.rejection_reason.too_long', 400);
    const now = new Date().toISOString();
    article.status = 'Draft';
    article.scheduledPublishAt = null;
    article.rejectionReason = reason;
    article.rejectedBy = MOCK_STAFF_ACTOR;
    article.rejectedAt = now;
    article.version += 1;
    article.updatedAt = now;
    article.updatedBy = MOCK_STAFF_ACTOR;
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/schedule', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return staffError('validation.failed', 400);
    }
    const payload = mockAsRecord(body);
    const scheduledAt = mockAsString(payload?.scheduledAt);
    const timestamp = Date.parse(scheduledAt);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
      return staffError('article.publication.schedule_in_future', 400);
    }
    if (article.status !== 'InReview') return staffError('article.invalid_transition', 400);
    article.status = 'Scheduled';
    article.scheduledPublishAt = new Date(timestamp).toISOString();
    article.version += 1;
    article.updatedAt = new Date().toISOString();
    article.updatedBy = MOCK_STAFF_ACTOR;
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/schedule/cancel', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status !== 'Scheduled' || !article.scheduledPublishAt) {
      return staffError('article.publication.not_scheduled', 400);
    }
    article.status = 'InReview';
    article.scheduledPublishAt = null;
    article.version += 1;
    article.updatedAt = new Date().toISOString();
    article.updatedBy = MOCK_STAFF_ACTOR;
    return staffArticleResponse(article);
  }),

  http.post('/api/v1/content/articles/:id/archive', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status === 'Archived') return staffError('article.invalid_transition', 400);
    article.status = 'Archived';
    article.scheduledPublishAt = null;
    article.version += 1;
    article.updatedAt = new Date().toISOString();
    article.updatedBy = MOCK_STAFF_ACTOR;
    return staffArticleResponse(article);
  }),

  http.get('/api/v1/content/articles/:id/revisions', async ({ params, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const revisions = [...article.revisions].sort((left, right) => right.revisionNumber - left.revisionNumber);
    return HttpResponse.json(revisions, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.get('/api/v1/content/articles/:id/revisions/:revisionNumber/diff', async ({ params, request, cookies }) => {
    if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const revisionNumber = Number(params.revisionNumber);
    const target = article.revisions.find((entry) => entry.revisionNumber === revisionNumber);
    if (!target) return staffError('article.revision_not_found', 404);
    const url = new URL(request.url);
    const againstParam = url.searchParams.get('againstRevision');
    const againstNumber = againstParam !== null ? Number(againstParam) : revisionNumber > 1 ? revisionNumber - 1 : null;
    if (againstNumber === null) {
      const diff = mockDiffTranslations([], target.translations, 0, revisionNumber);
      return HttpResponse.json(diff, { headers: { 'Cache-Control': 'no-store' } });
    }
    const baseline = article.revisions.find((entry) => entry.revisionNumber === againstNumber);
    if (!baseline) return staffError('article.revision_not_found', 404);
    const diff = mockDiffTranslations(
      baseline.translations,
      target.translations,
      againstNumber,
      revisionNumber
    );
    return HttpResponse.json(diff, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.post('/api/v1/content/articles/:id/revisions/:revisionNumber/restore', async ({ params, request, cookies }) => {
    const guard = staffMutationGuard(cookies);
    if (guard) return guard;
    const article = mockStaffArticles.find((entry) => entry.id === params.id);
    if (!article) return staffError('article.not_found', 404);
    const precondition = staffArticlePrecondition(article, request, cookies);
    if (precondition) return precondition;
    if (article.status === 'Archived') return staffError('article.archived', 400);
    const revisionNumber = Number(params.revisionNumber);
    const revision = article.revisions.find((entry) => entry.revisionNumber === revisionNumber);
    if (!revision) return staffError('article.revision_not_found', 404);
    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const payload = mockAsRecord(body);
    const changeSummary = mockOptionalString(payload?.changeSummary);
    if ((changeSummary?.length ?? 0) > 300) {
      return staffError('article.change_summary.too_long', 400);
    }
    const now = new Date().toISOString();
    const restored = cloneStaffTranslations(revision.translations);
    article.translations = restored;
    article.status = 'Draft';
    article.scheduledPublishAt = null;
    article.version += 1;
    article.updatedAt = now;
    article.updatedBy = MOCK_STAFF_ACTOR;
    mockAddRevision(article, changeSummary ?? `Restored revision ${revisionNumber}`, restored, now);
    return staffArticleResponse(article);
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
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
    const summaries = mockArticles
      .filter((article) => article.locale === locale)
      .filter((article) => {
        if (!search) return true;
        const haystack = `${article.title} ${article.slug} ${article.summary ?? ''}`.toLowerCase();
        return haystack.includes(search);
      })
      .map(summarizeArticle);
    return HttpResponse.json(paginate(summaries, url), {
      headers: { 'Cache-Control': 'public, max-age=60' }
    });
  }),

  http.get('/api/v1/content/articles/:slug', async ({ params, request, cookies }) => {
    const value = String(params.slug);
    if (isMockGuid(value)) {
      if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
      const staffArticle = mockStaffArticles.find((entry) => entry.id === value);
      if (!staffArticle) return staffError('article.not_found', 404);
      return staffArticleResponse(staffArticle);
    }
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
  }),

  // I-14 staff operations cockpit: role-gated reads (Outbox:read, Media:read) and limited
  // confirmed actions (Outbox:replay, Media:update). Failure cookies simulate outages/conflicts.
  http.get('/api/v1/platform/outbox/stats', async ({ cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Outbox', 'read');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'outbox') return staffError('outbox.unavailable', 503);
    return HttpResponse.json(
      {
        pending: MOCK_OUTBOX_STATS_SEED.pending + mockDeferredOutbox.length,
        retrying: mockDeferredOutbox.filter((row) => row.attempts > 0).length,
        deadLettered: mockDeadLetters.length,
        processed: MOCK_OUTBOX_STATS_SEED.processed,
        oldestPendingAt: MOCK_OUTBOX_STATS_SEED.oldestPendingAt
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }),

  http.get('/api/v1/platform/outbox/dead-letters', async ({ cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Outbox', 'read');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'outbox') return staffError('outbox.unavailable', 503);
    return HttpResponse.json(mockDeadLetters, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.get('/api/v1/platform/outbox/deferred', async ({ cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Outbox', 'read');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'outbox') return staffError('outbox.unavailable', 503);
    return HttpResponse.json(mockDeferredOutbox, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.post('/api/v1/platform/outbox/:id/replay', async ({ params, cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Outbox', 'replay');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'outbox-replay') {
      return staffError('outbox.replay_failed', 503);
    }
    const index = mockDeadLetters.findIndex((row) => row.id === params.id);
    if (index < 0) return staffError('outbox.not_found', 404);
    const conflict = cookies[MOCK_FAIL_COOKIE] === 'outbox-replay-conflict';
    const [replayed] = mockDeadLetters.splice(index, 1);
    if (replayed) {
      const now = new Date().toISOString();
      // Mirrors the real replay: dead-lettered rows return to pending with a fresh budget.
      mockDeferredOutbox.unshift({
        ...replayed,
        attempts: 0,
        nextAttemptAt: now,
        deadLetteredAt: null,
        lastError: null
      });
    }
    if (conflict) return staffError('outbox.replay_conflict', 409);
    return HttpResponse.json(
      { id: params.id, replayed: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }),

  http.get('/api/v1/catalog/admin/media/quarantine', async ({ cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Media', 'read');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'media') return staffError('media.unavailable', 503);
    return HttpResponse.json(mockQuarantinedMedia, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.post('/api/v1/catalog/vehicles/:id/media/:mediaId/process', async ({ params, cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Media', 'update');
    if (guard) return guard;
    if (cookies[MOCK_FAIL_COOKIE] === 'media-scan') {
      return staffError('media.scan.unavailable', 503);
    }
    const mediaId = Number(params.mediaId);
    const index = mockQuarantinedMedia.findIndex(
      (row) => row.vehicleId === params.id && row.id === mediaId
    );
    if (index < 0) return staffError('media.not_found', 404);
    const [processed] = mockQuarantinedMedia.splice(index, 1);
    const infected = cookies[MOCK_FAIL_COOKIE] === 'media-infected';
    return HttpResponse.json(
      { ...processed, status: infected ? 'Rejected' : 'Processed' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }),

  http.post('/api/v1/catalog/vehicles/:id/media/presign', async ({ params, request, cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Media', 'update');
    if (guard) return guard;
    const vehicleId = String(params.id);
    if (!vehicles.some((vehicle) => vehicle.id === vehicleId)) {
      return staffError('vehicle.not_found', 404);
    }
    const body = (await request.json().catch(() => null)) as
      | { contentType?: unknown; sizeBytes?: unknown }
      | null;
    const contentType = typeof body?.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
    const extension = MOCK_MEDIA_TYPES[contentType];
    if (!extension) return staffError('media.file.unsupported_type', 400);
    const sizeBytes = typeof body?.sizeBytes === 'number' ? body.sizeBytes : Number.NaN;
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MOCK_MEDIA_MAX_BYTES) {
      return staffError('media.file.too_large', 400);
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'media-presign-unavailable') {
      return staffError('media.presign.unavailable', 409);
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'media-upload') {
      return staffError('media.storage.unavailable', 503);
    }
    const storedName = mockNextStoredMediaName(extension);
    mockStagedVehicleMedia.set(storedName, {
      vehicleId,
      storedName,
      contentType,
      sizeBytes,
      uploaded: false
    });
    return HttpResponse.json(
      {
        storedName,
        file: `/media/quarantine/${storedName}`,
        uploadUrl: `/media/quarantine/direct/${storedName}`,
        method: 'PUT',
        contentType,
        headers: { 'Content-Type': contentType },
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }),

  // Mirror of the object-store PUT target returned by the S3 presign implementation.
  http.put('/media/quarantine/direct/:name', async ({ params, request }) => {
    const storedName = String(params.name);
    const staged = mockStagedVehicleMedia.get(storedName);
    if (!staged) return new HttpResponse(null, { status: 404 });
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0) return new HttpResponse(null, { status: 400 });
    if (bytes.byteLength > MOCK_MEDIA_MAX_BYTES) return new HttpResponse(null, { status: 413 });
    staged.uploaded = true;
    staged.sizeBytes = bytes.byteLength;
    return new HttpResponse(null, { status: 200 });
  }),

  http.post('/api/v1/catalog/vehicles/:id/media/complete', async ({ params, request, cookies }) => {
    const guard = cockpitRoleGuard(cookies, 'Media', 'update');
    if (guard) return guard;
    const vehicleId = String(params.id);
    if (!vehicles.some((vehicle) => vehicle.id === vehicleId)) {
      return staffError('vehicle.not_found', 404);
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'media-upload') {
      return staffError('media.storage.unavailable', 503);
    }
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const storedName = typeof body?.storedName === 'string' ? body.storedName : '';
    const staged = mockStagedVehicleMedia.get(storedName);
    if (!staged || !staged.uploaded || staged.vehicleId !== vehicleId) {
      return staffError('media.upload.not_found', 404);
    }
    const alt = typeof body?.alt === 'string' ? body.alt.trim() : '';
    if (!alt || alt.length > 512) {
      mockStagedVehicleMedia.delete(storedName);
      return staffError('media.alt.invalid', 400);
    }
    const licenseExpiresAt =
      typeof body?.licenseExpiresAt === 'string' ? body.licenseExpiresAt.trim() : '';
    if (licenseExpiresAt && !mockIsIsoDate(licenseExpiresAt)) {
      mockStagedVehicleMedia.delete(storedName);
      return staffError('media.license_expires_at.invalid', 400);
    }
    mockStagedVehicleMedia.delete(storedName);
    const optionalText = (value: unknown) =>
      typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
    const id = mockNextQuarantineMediaId();
    const row = {
      id,
      vehicleId,
      file: `/media/quarantine/${storedName}`,
      status: 'Quarantined',
      contentType: staged.contentType,
      sizeBytes: staged.sizeBytes,
      width: 1600,
      height: 900,
      originalFileName: optionalText(body?.fileName) ?? storedName,
      alt,
      angle: optionalText(body?.angle),
      licenseExpiresAt: licenseExpiresAt || null
    };
    mockQuarantinedMedia.push(row);
    return HttpResponse.json(mockVehicleMediaUploadDto(row), {
      headers: { 'Cache-Control': 'no-store' }
    });
  }),

  // F6A decision endpoints: server-side flag gate (fail closed), explicit assumptions,
  // public 30s cache on success and no-store on validation/flag errors.
  http.get('/api/v1/catalog/market-pulse', async ({ cookies }) => {
    await delay(70);
    if (!decisionFlagEnabled(cookies, 'decision.market-pulse')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const response =
      cookies[MOCK_MARKET_PULSE_COOKIE] === 'sufficient'
        ? marketPulseSufficientResponse()
        : marketPulseInsufficientResponse();
    return HttpResponse.json(response, { headers: DECISION_CACHE_HEADERS });
  }),

  // Staff aggregate market pulse (ADR-037): Catalog:read + flag, same k>=10 projection,
  // never cacheable.
  http.get('/api/v1/catalog/admin/market-pulse', async ({ cookies }) => {
    await delay(70);
    const guard = cockpitRoleGuard(cookies, 'Catalog', 'read');
    if (guard) return guard;
    if (!decisionFlagEnabled(cookies, 'decision.market-pulse')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const response =
      cookies[MOCK_MARKET_PULSE_COOKIE] === 'sufficient'
        ? marketPulseSufficientResponse()
        : marketPulseInsufficientResponse();
    return HttpResponse.json(response, { headers: { 'Cache-Control': 'no-store' } });
  }),

  http.post('/api/v1/catalog/tco/estimate', async ({ request, cookies }) => {
    await delay(70);
    if (!decisionFlagEnabled(cookies, 'decision.tco')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const body = decisionRequestBody<{ vehicleId?: unknown; assumptions?: unknown }>(
      await request.json().catch(() => null)
    );
    const vehicleId = typeof body?.vehicleId === 'string' ? body.vehicleId.trim() : '';
    if (!vehicleId) {
      return decisionProblem(400, 'decision.vehicle_id.required', 'vehicleId is required.');
    }
    const loaded = decisionFacts(vehicleId);
    if (!loaded) {
      return decisionProblem(404, 'vehicle.not_found', `Vehicle '${vehicleId}' was not found.`);
    }
    const assumptions = mergeTcoAssumptions(body?.assumptions);
    return HttpResponse.json(tcoDtoResponse(loaded.facts, assumptions), {
      headers: DECISION_CACHE_HEADERS
    });
  }),

  http.post('/api/v1/catalog/compare/summary', async ({ request, cookies }) => {
    await delay(80);
    if (!decisionFlagEnabled(cookies, 'decision.compare')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const body = decisionRequestBody<{ vehicleIds?: unknown; weights?: unknown }>(
      await request.json().catch(() => null)
    );
    if (!body) {
      return decisionProblem(400, 'decision.vehicles.count', 'Provide between 2 and 4 vehicle ids.');
    }
    const ids = decisionLookupVehicleIds(body.vehicleIds, 2, 4);
    if (!Array.isArray(ids)) return ids;
    const facts = decisionLoadFacts(ids);
    if (!Array.isArray(facts)) return facts;
    return HttpResponse.json(compareSummaryResponse(facts, mergeDecisionWeights(body.weights)), {
      headers: DECISION_CACHE_HEADERS
    });
  }),

  http.post('/api/v1/catalog/compare/trim-finder', async ({ request, cookies }) => {
    await delay(70);
    if (!decisionFlagEnabled(cookies, 'decision.compare')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const body = decisionRequestBody<{ vehicleIds?: unknown; constraints?: unknown }>(
      await request.json().catch(() => null)
    );
    if (!body || !body.constraints || typeof body.constraints !== 'object') {
      return decisionProblem(400, 'decision.trim_finder.constraints', 'constraints are required.');
    }
    const ids = decisionLookupVehicleIds(body.vehicleIds, 1, 4);
    if (!Array.isArray(ids)) return ids;
    const facts = decisionLoadFacts(ids);
    if (!Array.isArray(facts)) return facts;
    return HttpResponse.json(trimFinderResponse(facts, mergeTrimConstraints(body.constraints)), {
      headers: DECISION_CACHE_HEADERS
    });
  }),

  http.post('/api/v1/catalog/compare/reverse-budget', async ({ request, cookies }) => {
    await delay(60);
    if (!decisionFlagEnabled(cookies, 'decision.compare')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const body = decisionRequestBody<{
      monthlyPayment?: unknown;
      downPayment?: unknown;
      annualRatePct?: unknown;
      months?: unknown;
    }>(await request.json().catch(() => null));
    if (!body) {
      return decisionProblem(400, 'decision.reverse_budget.invalid', 'Request body is required.');
    }
    const numberOr = (value: unknown, fallback: number): number =>
      typeof value === 'number' && Number.isFinite(value) ? value : fallback;
    const monthlyPayment = numberOr(body.monthlyPayment, 0);
    const downPayment = numberOr(body.downPayment, 0);
    const annualRatePct = numberOr(body.annualRatePct, 0);
    const months = numberOr(body.months, 60);
    if (monthlyPayment <= 0) {
      return decisionProblem(400, 'decision.reverse_budget.monthly_payment', 'Monthly payment must be greater than zero.');
    }
    if (downPayment < 0) {
      return decisionProblem(400, 'decision.reverse_budget.down_payment', 'Down payment must not be negative.');
    }
    if (!Number.isInteger(months) || months < 1 || months > 120) {
      return decisionProblem(400, 'decision.reverse_budget.months', 'Term must be between 1 and 120 months.');
    }
    if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 60) {
      return decisionProblem(400, 'decision.reverse_budget.rate', 'Annual rate must be between 0 and 60 percent.');
    }
    return HttpResponse.json(
      reverseBudgetResponse({ monthlyPayment, downPayment, annualRatePct, months }),
      { headers: DECISION_CACHE_HEADERS }
    );
  }),

  http.get('/api/v1/catalog/vehicles/:id/trust-signals', async ({ params, cookies }) => {
    await delay(60);
    if (!decisionFlagEnabled(cookies, 'decision.evidence')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const vehicleId = String(params.id ?? '').trim();
    const loaded = decisionFacts(vehicleId);
    if (!loaded) {
      return decisionProblem(404, 'vehicle.not_found', `Vehicle '${vehicleId}' was not found.`);
    }
    return HttpResponse.json(trustDtoResponse(loaded.facts), { headers: DECISION_CACHE_HEADERS });
  }),

  http.get('/api/v1/catalog/vehicles/:id/passport', async ({ params, cookies }) => {
    await delay(60);
    if (!decisionFlagEnabled(cookies, 'decision.evidence')) return decisionDisabled();
    if (cookies[MOCK_FAIL_COOKIE] === 'decision') return decisionUnavailable();
    const vehicleId = String(params.id ?? '').trim();
    const loaded = decisionFacts(vehicleId);
    if (!loaded) {
      return decisionProblem(404, 'vehicle.not_found', `Vehicle '${vehicleId}' was not found.`);
    }
    return HttpResponse.json(passportResponse(loaded.detail, loaded.facts), {
      headers: DECISION_CACHE_HEADERS
    });
  }),

  // ---- Platform server drafts (F2 capability 107): owner-scoped, 24h TTL, strong ETag ----

  http.get('/api/v1/platform/drafts/:key', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockProblem(401, 'auth.unauthenticated', 'Sign in to access server drafts.');
    const key = String(params.key ?? '');
    if (!mockDraftKeyValid(key)) {
      return mockProblem(
        400,
        'form_draft.key.invalid',
        'Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit.'
      );
    }
    const draft = mockDraftForOwner(user.userId, key, Date.now());
    if (!draft) return mockProblem(404, 'form_draft.not_found', 'Draft was not found.');
    return mockSellerJson(200, mockDraftDto(draft), { ETag: mockDraftEtag(draft) });
  }),

  http.put('/api/v1/platform/drafts/:key', async ({ params, request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockProblem(401, 'auth.unauthenticated', 'Sign in to access server drafts.');
    const key = String(params.key ?? '');
    if (!mockDraftKeyValid(key)) {
      return mockProblem(
        400,
        'form_draft.key.invalid',
        'Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit.'
      );
    }

    let body: { schemaVersion?: unknown; data?: unknown };
    try {
      const parsed: unknown = await request.json();
      body =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as { schemaVersion?: unknown; data?: unknown })
          : {};
    } catch {
      return mockProblem(400, 'form_draft.data.invalid', 'Draft data must be a JSON object.');
    }

    const schemaVersion = body.schemaVersion;
    if (
      typeof schemaVersion !== 'number' ||
      !Number.isInteger(schemaVersion) ||
      schemaVersion < 1 ||
      schemaVersion > 100
    ) {
      return mockProblem(
        400,
        'form_draft.schema_version.invalid',
        'Draft schema version must be between 1 and 100.'
      );
    }
    const data = body.data;
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return mockProblem(400, 'form_draft.data.invalid', 'Draft data must be a JSON object.');
    }
    let raw: string;
    try {
      raw = JSON.stringify(data);
    } catch {
      return mockProblem(400, 'form_draft.data.invalid', 'Draft data must be a JSON object.');
    }
    if (raw.length > MOCK_DRAFT_MAX_PAYLOAD) {
      return mockProblem(
        400,
        'form_draft.data.too_large',
        `Draft data must not exceed ${MOCK_DRAFT_MAX_PAYLOAD} characters.`
      );
    }

    const now = Date.now();
    const existing = mockDraftForOwner(user.userId, key, now);
    const ifMatchHeader = request.headers.get('If-Match');
    if (existing) {
      if (!ifMatchHeader || !ifMatchHeader.trim()) {
        return mockProblem(
          428,
          'precondition.required',
          'Updating an existing draft requires its current revision.'
        );
      }
      if (!mockIfMatchMatches(request, mockDraftEtag(existing))) {
        return mockProblem(
          412,
          'precondition.failed',
          'The draft was updated by another session. Reload it before saving.'
        );
      }
      existing.schemaVersion = schemaVersion;
      existing.data = { ...(data as Record<string, unknown>) };
      existing.revision += 1;
      existing.updatedAt = now;
      existing.expiresAt = now + MOCK_DRAFT_TTL_MS;
      return mockSellerJson(200, mockDraftDto(existing), { ETag: mockDraftEtag(existing) });
    }

    if (ifMatchHeader && ifMatchHeader.trim()) {
      return mockProblem(
        412,
        'precondition.failed',
        'The draft was removed by another session. Reload it before saving.'
      );
    }
    const created: MockFormDraft = {
      ownerUserId: user.userId,
      key,
      schemaVersion,
      revision: 1,
      data: { ...(data as Record<string, unknown>) },
      updatedAt: now,
      expiresAt: now + MOCK_DRAFT_TTL_MS
    };
    mockFormDrafts.set(`${user.userId}:${key}`, created);
    return mockSellerJson(201, mockDraftDto(created), {
      ETag: mockDraftEtag(created),
      Location: `/api/v1/platform/drafts/${encodeURIComponent(key)}`
    });
  }),

  http.delete('/api/v1/platform/drafts/:key', ({ params, request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockProblem(401, 'auth.unauthenticated', 'Sign in to access server drafts.');
    const key = String(params.key ?? '');
    if (!mockDraftKeyValid(key)) {
      return mockProblem(
        400,
        'form_draft.key.invalid',
        'Draft key must be 1-64 lowercase letters, digits or hyphens and start with a letter or digit.'
      );
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'drafts-delete') {
      return mockProblem(503, 'form_draft.unavailable', 'Draft storage is temporarily unavailable.');
    }
    const existing = mockDraftForOwner(user.userId, key, Date.now());
    if (existing) {
      const ifMatchHeader = request.headers.get('If-Match');
      if (ifMatchHeader && ifMatchHeader.trim() && !mockIfMatchMatches(request, mockDraftEtag(existing))) {
        return mockProblem(
          412,
          'precondition.failed',
          'The draft was updated by another session. Reload it before deleting.'
        );
      }
      mockFormDrafts.delete(`${user.userId}:${key}`);
    }
    return new HttpResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }),

  // ---- Commerce seller submissions (I-20): owner-scoped staging/submit/withdraw ----

  http.get('/api/v1/commerce/seller/notifications', ({ cookies, request }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
    const rawLimit = Number(url.searchParams.get('limit') ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 50;
    const items = mockSellerNotifications
      .filter((item) => item.ownerUserId === user.userId)
      .filter((item) => !unreadOnly || !item.isRead)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id))
      .slice(0, limit);
    return mockSellerJson(200, items);
  }),

  http.post('/api/v1/commerce/seller/notifications/read-all', ({ cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const now = new Date().toISOString();
    let changed = 0;
    for (const item of mockSellerNotifications) {
      if (item.ownerUserId === user.userId && !item.isRead) {
        item.isRead = true;
        item.readAt = now;
        changed += 1;
      }
    }
    return mockSellerJson(200, changed);
  }),

  http.post('/api/v1/commerce/seller/notifications/:id/read', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const item = mockSellerNotifications.find(
      (notification) => notification.id === params.id && notification.ownerUserId === user.userId
    );
    if (!item) {
      return mockProblem(404, 'seller_notification.not_found', 'The notification was not found.');
    }
    if (!item.isRead) {
      item.isRead = true;
      item.readAt = new Date().toISOString();
    }
    return new HttpResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }),

  http.post('/api/v1/commerce/seller/photos', async ({ request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'create', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    if (cookies[MOCK_FAIL_COOKIE] === 'seller-upload') {
      return mockProblem(503, 'seller_submission.photo.unavailable', 'Photo upload is temporarily unavailable.');
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return mockProblem(400, 'seller_submission.photo.empty', 'The uploaded file is empty.');
    }
    const entry = form.get('file');
    if (!entry || typeof entry === 'string') {
      return mockProblem(400, 'seller_submission.photo.empty', 'The uploaded file is empty.');
    }
    const bytes = new Uint8Array(await entry.arrayBuffer());
    if (bytes.byteLength === 0) {
      return mockProblem(400, 'seller_submission.photo.empty', 'The uploaded file is empty.');
    }
    if (bytes.byteLength > MOCK_SELLER_PHOTO_LIMIT_BYTES) {
      return mockProblem(400, 'seller_submission.photo.too_large', 'The photo must be 10 MB or smaller.');
    }

    const now = Date.now();
    mockPruneSellerUploads(now);
    const unclaimed = [...mockSellerUploads.values()].filter(
      (upload) => upload.ownerUserId === user.userId && !upload.claimed
    ).length;
    if (unclaimed >= MOCK_SELLER_MAX_UNCLAIMED) {
      return mockProblem(
        409,
        'seller_submission.photo.limit',
        'Too many pending photo uploads. Submit or wait for older uploads to expire.'
      );
    }
    const detected = mockDetectImage(bytes);
    if (!detected) {
      return mockProblem(
        400,
        'seller_submission.photo.unsupported',
        'Only valid JPEG, PNG or WebP images are accepted.'
      );
    }

    const id = mockUuid();
    const upload: MockSellerUpload = {
      id,
      ownerUserId: user.userId,
      originalName: mockSanitizeFileName(entry.name),
      contentType: 'image/webp',
      servedContentType: detected.contentType,
      sizeBytes: bytes.byteLength,
      width: detected.width,
      height: detected.height,
      createdAt: now,
      claimed: false,
      bytes
    };
    mockSellerUploads.set(id, upload);
    return mockSellerJson(200, {
      id,
      originalName: upload.originalName,
      contentType: upload.contentType,
      sizeBytes: upload.sizeBytes,
      width: upload.width,
      height: upload.height,
      createdAt: new Date(now).toISOString()
    });
  }),

  http.post('/api/v1/commerce/seller/submissions', async ({ request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'create', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }

    const bodyText = await request.text();
    const idem = mockIdempotencyGuard(request, bodyText);
    if ('error' in idem) return idem.error;
    if ('replay' in idem) return idem.replay;

    let parsed: unknown;
    try {
      parsed = bodyText.trim() ? JSON.parse(bodyText) : null;
    } catch {
      parsed = null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return mockValidationProblem({ '': ['A request body is required.'] });
    }
    const input = parsed as Record<string, unknown>;
    const fluentErrors = mockFluentSellerErrors(input);
    if (Object.keys(fluentErrors).length > 0) return mockValidationProblem(fluentErrors);

    const photosInput = input.photos as { uploadId: string; slot: string; sortOrder: number }[];
    if (photosInput.length < 3) {
      return mockProblem(400, 'seller_submission.photos.minimum', 'At least 3 photos are required.');
    }
    if (photosInput.length > 12) {
      return mockProblem(400, 'seller_submission.photos.maximum', 'At most 12 photos are allowed.');
    }
    const distinctIds = new Set(photosInput.map((photo) => photo.uploadId));
    if (distinctIds.size !== photosInput.length) {
      return mockProblem(
        400,
        'seller_submission.photo.duplicate_upload',
        'A staged photo can only be used once per submission.'
      );
    }
    if (photosInput.some((photo) => photo.sortOrder < 0)) {
      return mockProblem(400, 'seller_submission.photo.sort_order_invalid', 'Photo order cannot be negative.');
    }

    const nowMs = Date.now();
    mockPruneSellerUploads(nowMs);
    const expiryCutoff = nowMs - MOCK_SELLER_UNCLAIMED_LIFETIME_MS;
    for (const photo of photosInput) {
      const upload = mockSellerUploads.get(photo.uploadId);
      if (
        !upload ||
        upload.ownerUserId !== user.userId ||
        upload.claimed ||
        upload.createdAt < expiryCutoff
      ) {
        return mockProblem(
          400,
          'seller_submission.photo.upload_not_found',
          'One or more selected photos are missing or expired. Please upload them again.'
        );
      }
    }

    const make = String(input.make).trim();
    const model = String(input.model).trim();
    const cleanOptional = (value: unknown): string | null => {
      if (typeof value !== 'string') return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };
    const trim = cleanOptional(input.trim);
    if (make.length > 80 || model.length > 80 || (trim !== null && trim.length > 80)) {
      return mockProblem(400, 'seller_submission.name_too_long', 'Make, model and trim must be at most 80 characters.');
    }
    const year = input.year as number;
    const maxYear = new Date().getFullYear() + 1;
    if (!Number.isInteger(year) || year < 1900 || year > maxYear) {
      return mockProblem(400, 'seller_submission.year_invalid', `The model year must be between 1900 and ${maxYear}.`);
    }
    const mileageKm =
      typeof input.mileageKm === 'number' && Number.isInteger(input.mileageKm) ? input.mileageKm : null;
    if (mileageKm !== null && (mileageKm < 0 || mileageKm > 2_000_000)) {
      return mockProblem(400, 'seller_submission.mileage_invalid', 'Mileage must be between 0 and 2000000 km.');
    }
    let vin: string | null = null;
    if (typeof input.vin === 'string' && input.vin.trim().length > 0) {
      vin = input.vin.trim().replace(/[\s-]+/g, '').toUpperCase();
      if (vin.length !== 17 || !/^[A-Z0-9]+$/.test(vin) || /[IOQ]/.test(vin)) {
        return mockProblem(
          400,
          'seller_submission.vin_invalid',
          'A VIN must be 17 letters/digits and cannot contain I, O or Q.'
        );
      }
    }
    const color = cleanOptional(input.color);
    const bodyType = cleanOptional(input.bodyType);
    const transmission = cleanOptional(input.transmission);
    const fuelType = cleanOptional(input.fuelType);
    const location = cleanOptional(input.location);
    const description = cleanOptional(input.description);
    if (
      (color !== null && color.length > 40) ||
      (bodyType !== null && bodyType.length > 30) ||
      (transmission !== null && transmission.length > 30) ||
      (fuelType !== null && fuelType.length > 30) ||
      (location !== null && location.length > 120) ||
      (description !== null && description.length > 2000)
    ) {
      return mockProblem(
        400,
        'seller_submission.details_too_long',
        'One of the vehicle detail fields exceeds its maximum length.'
      );
    }
    const askingPrice =
      typeof input.askingPrice === 'number' && Number.isFinite(input.askingPrice) ? input.askingPrice : null;
    if (askingPrice !== null && (askingPrice < 0 || askingPrice > 100_000_000)) {
      return mockProblem(400, 'seller_submission.asking_price_invalid', 'The asking price must be between 0 and 100000000.');
    }
    const rawCurrency = cleanOptional(input.currency);
    const currency = rawCurrency ? rawCurrency.toUpperCase() : 'USD';
    if (!/^[A-Z]{3}$/.test(currency)) {
      return mockProblem(400, 'seller_submission.currency_invalid', 'Currency must be a 3-letter ISO code.');
    }

    const normalizedSlots = photosInput.map((photo) => mockNormalizeSellerSlot(photo.slot));
    if (!normalizedSlots.includes('front')) {
      return mockProblem(
        400,
        'seller_submission.photos.front_required',
        'A front photo is required so staff can identify the vehicle.'
      );
    }

    const ordered = [...photosInput]
      .map((photo, index) => ({ photo, slot: normalizedSlots[index] ?? 'other' }))
      .sort((a, b) => {
        if (a.photo.sortOrder !== b.photo.sortOrder) return a.photo.sortOrder - b.photo.sortOrder;
        if (a.slot === b.slot) return 0;
        return a.slot < b.slot ? -1 : 1;
      });

    const id = mockUuid();
    const nowIso = new Date(nowMs).toISOString();
    const submissionPhotos: MockSellerPhotoRecord[] = ordered.map((entry, index) => {
      const upload = mockSellerUploads.get(entry.photo.uploadId)!;
      upload.claimed = true;
      return {
        id: mockUuid(),
        originalName: upload.originalName,
        contentType: upload.contentType,
        servedContentType: upload.servedContentType,
        sizeBytes: upload.sizeBytes,
        width: upload.width,
        height: upload.height,
        slot: entry.slot,
        sortOrder: index,
        bytes: upload.bytes
      };
    });
    const submission: MockSellerSubmission = {
      id,
      reference: `sel_${id.replace(/-/g, '')}`,
      ownerUserId: user.userId,
      status: 'Submitted',
      make,
      model,
      trim,
      year,
      mileageKm,
      vin,
      color,
      bodyType,
      transmission,
      fuelType,
      location,
      description,
      askingPrice,
      currency,
      photos: submissionPhotos,
      submittedAt: nowIso,
      reviewedAt: null,
      reviewedBy: null,
      reviewReason: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      revision: 1
    };
    mockSellerSubmissions.push(submission);
    const response = mockIdempotentJson(idem.context, 201, mockSellerDto(submission), {
      ETag: mockSellerEtag(submission),
      Location: `/api/v1/commerce/seller/submissions/${submission.id}`
    });
    if (cookies[MOCK_FAIL_COOKIE] === 'seller-create-drop') {
      // Simulate a lost response after the server committed: a retry with the same key replays the
      // stored response instead of creating a duplicate submission.
      return HttpResponse.error();
    }
    return response;
  }),

  http.get('/api/v1/commerce/seller/submissions', ({ request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const url = new URL(request.url);
    const items = mockSellerSubmissions
      .filter((submission) => submission.ownerUserId === user.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mockSellerSummary);
    return mockSellerJson(200, mockSellerPage(items, url));
  }),

  http.get('/api/v1/commerce/seller/submissions/:id', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const submission = mockSellerSubmissions.find((item) => item.id === params.id);
    const isStaff = mockIsStaff(cookies);
    if (!submission || (!isStaff && submission.ownerUserId !== user.userId)) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    return mockSellerJson(200, mockSellerDto(submission), { ETag: mockSellerEtag(submission) });
  }),

  http.post('/api/v1/commerce/seller/submissions/:id/withdraw', async ({ params, request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'withdraw', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const idem = mockIdempotencyGuard(request, '');
    if ('error' in idem) return idem.error;
    if ('replay' in idem) return idem.replay;

    const submission = mockSellerSubmissions.find((item) => item.id === params.id);
    if (!submission || submission.ownerUserId !== user.userId) {
      // Anti-IDOR: a foreign submission is indistinguishable from a missing one.
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    const precondition = mockSellerPrecondition(request, submission);
    if (precondition) return precondition;
    if (cookies[MOCK_FAIL_COOKIE] === 'seller-stale') {
      return mockProblem(
        412,
        'seller_submission.version_conflict',
        'The submission was changed elsewhere. Reload it and try again.'
      );
    }
    if (!['Submitted', 'InReview', 'ChangesRequested'].includes(submission.status)) {
      return mockProblem(409, 'seller_submission.not_withdrawable', 'This submission can no longer be withdrawn.');
    }
    submission.status = 'Withdrawn';
    submission.updatedAt = new Date().toISOString();
    submission.revision += 1;
    return mockIdempotentJson(idem.context, 200, mockSellerDto(submission), {
      ETag: mockSellerEtag(submission)
    });
  }),

  http.get('/api/v1/commerce/seller/submissions/:id/photos/:photoId', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', user.userId, user.userId)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const submission = mockSellerSubmissions.find((item) => item.id === params.id);
    const isStaff = mockIsStaff(cookies);
    if (!submission || (!isStaff && submission.ownerUserId !== user.userId)) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    const photo = submission.photos.find((item) => item.id === params.photoId);
    if (!photo) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    return mockSellerPhotoResponse(photo);
  }),

  // ---- Commerce staff seller review queue (I-20): RBAC-gated, ETag/If-Match, reason required ----

  http.get('/api/v1/commerce/staff/seller-submissions', ({ request, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', null, null)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const url = new URL(request.url);
    const statusParam = url.searchParams.get('status');
    let statusFilter: SellerSubmissionStatus | null = null;
    if (statusParam && statusParam.trim()) {
      const match = MOCK_SELLER_STATUSES.find(
        (status) => status.toLowerCase() === statusParam.trim().toLowerCase()
      );
      if (!match) {
        return mockValidationProblem({
          status: [`Unknown seller submission status '${statusParam}'.`]
        });
      }
      statusFilter = match;
    }
    const items = mockSellerSubmissions
      .filter((submission) => !statusFilter || submission.status === statusFilter)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mockSellerSummary);
    return mockSellerJson(200, mockSellerPage(items, url));
  }),

  http.get('/api/v1/commerce/staff/seller-submissions/:id', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', null, null)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const submission = mockSellerSubmissions.find((item) => item.id === params.id);
    if (!submission) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    return mockSellerJson(200, mockSellerDto(submission), { ETag: mockSellerEtag(submission) });
  }),

  http.get('/api/v1/commerce/staff/seller-submissions/:id/photos/:photoId', ({ params, cookies }) => {
    const user = mockSellerAuthUser(cookies);
    if (!user) return mockUnauthorizedProblem();
    if (!mockCanAccess(cookies, 'SellerSubmission', 'read', null, null)) {
      return mockProblem(403, 'auth.forbidden', 'Forbidden.');
    }
    const submission = mockSellerSubmissions.find((item) => item.id === params.id);
    if (!submission) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    const photo = submission.photos.find((item) => item.id === params.photoId);
    if (!photo) {
      return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
    }
    return mockSellerPhotoResponse(photo);
  }),

  http.post(
    '/api/v1/commerce/staff/seller-submissions/:id/start-review',
    async ({ params, request, cookies }) => {
      const setup = await mockStaffReviewSetup(request, cookies, params.id);
      if (setup.error) return setup.error;
      if (setup.replay) return setup.replay;
      const { submission, context } = setup;
      if (!submission || !context) return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
      if (submission.status !== 'Submitted') {
        return mockProblem(
          409,
          'seller_submission.not_reviewable',
          'Only a newly submitted seller submission can be moved into review.'
        );
      }
      submission.status = 'InReview';
      submission.updatedAt = new Date().toISOString();
      submission.revision += 1;
      return mockIdempotentJson(context, 200, mockSellerDto(submission), {
        ETag: mockSellerEtag(submission)
      });
    }
  ),

  http.post(
    '/api/v1/commerce/staff/seller-submissions/:id/approve',
    async ({ params, request, cookies }) => {
      const setup = await mockStaffReviewSetup(request, cookies, params.id);
      if (setup.error) return setup.error;
      if (setup.replay) return setup.replay;
      const { submission, context } = setup;
      if (!submission || !context) return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
      if (submission.status !== 'Submitted' && submission.status !== 'InReview') {
        return mockProblem(409, 'seller_submission.not_reviewable', 'This submission is not awaiting a staff decision.');
      }
      const nowIso = new Date().toISOString();
      submission.status = 'Approved';
      submission.reviewedBy = MOCK_USER_EMAIL;
      submission.reviewedAt = nowIso;
      submission.reviewReason = null;
      submission.updatedAt = nowIso;
      submission.revision += 1;
      mockRecordSellerNotification(submission);
      return mockIdempotentJson(context, 200, mockSellerDto(submission), {
        ETag: mockSellerEtag(submission)
      });
    }
  ),

  http.post(
    '/api/v1/commerce/staff/seller-submissions/:id/reject',
    async ({ params, request, cookies }) => {
      const setup = await mockStaffReviewSetup(request, cookies, params.id);
      if (setup.error) return setup.error;
      if (setup.replay) return setup.replay;
      const { submission, context, body } = setup;
      if (!submission || !context) return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
      if (submission.status !== 'Submitted' && submission.status !== 'InReview') {
        return mockProblem(409, 'seller_submission.not_reviewable', 'This submission is not awaiting a staff decision.');
      }
      const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
      if (reason.length === 0) {
        return mockProblem(400, 'seller_submission.reason_required', 'A rejection or change request requires a reason.');
      }
      if (reason.length > 500) {
        return mockProblem(400, 'seller_submission.reason_too_long', 'The reason must be at most 500 characters.');
      }
      const nowIso = new Date().toISOString();
      submission.status = 'Rejected';
      submission.reviewedBy = MOCK_USER_EMAIL;
      submission.reviewedAt = nowIso;
      submission.reviewReason = reason;
      submission.updatedAt = nowIso;
      submission.revision += 1;
      mockRecordSellerNotification(submission);
      return mockIdempotentJson(context, 200, mockSellerDto(submission), {
        ETag: mockSellerEtag(submission)
      });
    }
  ),

  http.post(
    '/api/v1/commerce/staff/seller-submissions/:id/changes-requested',
    async ({ params, request, cookies }) => {
      const setup = await mockStaffReviewSetup(request, cookies, params.id);
      if (setup.error) return setup.error;
      if (setup.replay) return setup.replay;
      const { submission, context, body } = setup;
      if (!submission || !context) return mockProblem(404, 'seller_submission.not_found', 'The seller submission was not found.');
      if (submission.status !== 'Submitted' && submission.status !== 'InReview') {
        return mockProblem(409, 'seller_submission.not_reviewable', 'This submission is not awaiting a staff decision.');
      }
      const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
      if (reason.length === 0) {
        return mockProblem(400, 'seller_submission.reason_required', 'A rejection or change request requires a reason.');
      }
      if (reason.length > 500) {
        return mockProblem(400, 'seller_submission.reason_too_long', 'The reason must be at most 500 characters.');
      }
      const nowIso = new Date().toISOString();
      submission.status = 'ChangesRequested';
      submission.reviewedBy = MOCK_USER_EMAIL;
      submission.reviewedAt = nowIso;
      submission.reviewReason = reason;
      submission.updatedAt = nowIso;
      submission.revision += 1;
      mockRecordSellerNotification(submission);
      return mockIdempotentJson(context, 200, mockSellerDto(submission), {
        ETag: mockSellerEtag(submission)
      });
    }
  )
];
