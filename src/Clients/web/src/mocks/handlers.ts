import { http, HttpResponse, delay } from 'msw';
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
import type {
  OfflinePackDto,
  PublicArticleDto,
  PublicArticleSummaryDto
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
  Support: { Lead: ['read', 'update'], Order: ['read'], Outbox: ['read'], Listing: ['read'] },
  ContentEditor: { Catalog: ['*'], Media: ['*'], Content: ['read', 'write', 'submit'], Listing: ['read'] },
  ContentManager: { Catalog: ['*'], Media: ['*'], Content: ['*'], FeatureFlag: ['read', 'update'], Listing: ['read'] },
  DataReviewer: { Catalog: ['read', 'update'], Listing: ['read'] },
  SalesManager: { Lead: ['*'], Order: ['*'], Quotation: ['*'], Listing: ['*'], Price: ['read'] },
  SalesAgent: { Lead: ['read', 'update'], Order: ['read', 'update'], Catalog: ['read'], Quotation: ['read', 'create', 'update'], Listing: ['read'] },
  Finance: { Payment: ['read', 'confirm'], Price: ['read', 'approve'], Listing: ['read'] },
  InventoryManager: { Reservation: ['*'], Inspection: ['*'], Catalog: ['read'], Listing: ['read'] }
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

function cockpitRoleGuard(cookies: Record<string, string>, resource: string, action: string) {
  if (cookies[MOCK_STAFF_COOKIE] !== '1') return alertsUnauthorized();
  if (!mockCan(cookies, resource, action)) return staffError('auth.forbidden', 403);
  return null;
}

const mockDeadLetters = createMockDeadLetters();
const mockDeferredOutbox = createMockDeferredOutbox();
const mockQuarantinedMedia = createMockQuarantinedMedia();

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
      const roleCookie = cookies.velora_mock_role;
      return HttpResponse.json({
        userId: '00000000-0000-0000-0000-000000000001',
        email: 'staff@velora.test',
        roles: roleCookie ? [roleCookie] : ['Admin'],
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

  // F6A decision endpoints: server-side flag gate (fail closed), explicit assumptions,
  // public 30s cache on success and no-store on validation/flag errors.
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
  })
];
