/**
 * VELORA typed API SDK.
 *
 * Hand-aligned to the backend OpenAPI contract in `docs/api/openapi.json`
 * (regenerate with `pnpm openapi:export`; verify drift with `pnpm openapi:check`).
 * Catalog owns no price/listing/VIN (ADR-006); price shown is reference-only;
 * Commerce listings are Draft until every readiness gate passes.
 *
 * There is no code generator wired in the repo; this module mirrors the generated
 * schema names exactly so it can be swapped for `openapi-typescript` output later
 * without changing call sites. Unknown JSON is typed `unknown`, never `any`.
 */

export type JsonElement = unknown;

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Stable machine-readable error code, e.g. `brand.not_found` (ADR-020). */
  code?: string;
  /** Request correlation id (OpenTelemetry trace id). */
  traceId?: string;
  /** Field-level validation errors on a 400 (`errors` per RFC 9457 validation problem). */
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ProblemDetails,
  ) {
    super(problem.detail ?? problem.title ?? `Request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

/** `BrandStatus` serialized as an integer (Draft=0, Published=1, Archived=2). */
export const BrandStatus = { Draft: 0, Published: 1, Archived: 2 } as const;
export type BrandStatus = (typeof BrandStatus)[keyof typeof BrandStatus] | number;

export interface BrandDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  status: BrandStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages?: number;
  hasPrevious?: boolean;
  hasNext?: boolean;
  totalCapped?: boolean;
}

export type PagedResultOfBrandDto = Paged<BrandDto>;

export interface ReferencePriceDto {
  amount: number | string | null;
  currency: string;
  referenceOnly: boolean;
  verified: boolean;
  source: string;
}

export interface VehicleMediaVariantDto {
  src: string;
  width: number;
  height: number;
}

export interface VehicleImageDto {
  src: string;
  alt: string;
  verified: boolean;
  accentColor?: string | null;
  blurhash?: string | null;
  variants?: Record<string, VehicleMediaVariantDto> | null;
  exifRemoved?: boolean;
}

export interface SeoDto {
  title: string;
  description: string;
  slug: string;
}

export interface VehicleCardDto {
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
  price: ReferencePriceDto;
  availability: string;
  location: string | null;
  image: VehicleImageDto | null;
  seo: SeoDto;
  verificationStatus: string;
  isConcept: boolean;
}

/** Autocomplete suggestion (brand/model/trim/vehicle). No price/listing/VIN. */
export interface VehicleSuggestionDto {
  kind: string;
  label: string;
  subtitle: string;
  value: string;
  brandSlug: string;
  modelSlug: string | null;
}

export interface VehicleDetailDto {
  card: VehicleCardDto;
  specs: JsonElement;
  provenance: JsonElement;
  media: VehicleImageDto[];
}

export type PagedResultOfVehicleCardDto = Paged<VehicleCardDto>;

export interface ActivationDto {
  canActivate: boolean;
  reasons: string[];
}

export type ListingStatus = 'Draft' | 'Active' | 'Paused' | 'Archived' | string;
export type ListingType = 'Sale' | 'Concept' | string;

export interface ListingImageDto {
  file: string;
  originalName: string;
  angle: string;
  source: string;
  license: string;
  verified: boolean;
  verifiedBy: string | null;
}

export interface ListingPriceDto {
  amount: number | string | null;
  basePrice: number | string | null;
  marketPrice: number | string | null;
  estimatedLandedPrice: number | string | null;
  finalPriceUsd: number | string | null;
  currency: string;
  verified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  source: string | null;
  updatedAt: string | null;
  isEstimated: boolean;
  sellable: boolean;
  destinationCountry: string | null;
  fxRate: number | string | null;
  fxFrom: string | null;
  fxTo: string | null;
  fxDate: string | null;
  costs: JsonElement;
  variants: JsonElement;
}

export interface ListingDto {
  id: string;
  reference: string;
  vehicleId: string;
  type: ListingType;
  status: ListingStatus;
  concept: boolean;
  sellable: boolean;
  currency: string;
  markets: string[];
  price: ListingPriceDto | null;
  images: ListingImageDto[];
  legalApproved: boolean;
  legalApprovedBy: string | null;
  legalApprovedAt: string | null;
  activation: ActivationDto;
  createdAt: string;
  updatedAt: string;
  /** Joined read-only from Catalog vehicle; empty string / null when no match. Never invented. */
  brandName: string;
  modelName: string;
  modelYear: number | null;
}

export type PagedResultOfListingDto = Paged<ListingDto>;

/** Public feature flags (allowlisted keys only; evaluated server-side for the caller). */
export interface PublicFeatureFlagsDto {
  flags: Record<string, boolean>;
}

/** Owner-scoped server form draft (authenticated only; 24h server TTL; ETag/If-Match). */
export interface FormDraftDto {
  key: string;
  schemaVersion: number;
  revision: number;
  data: unknown;
  updatedAt: string;
  expiresAt: string;
}

/** Seller-submitted vehicle offer (I-20), never a public listing (ADR-006). */
export type SellerSubmissionStatus =
  | 'Draft'
  | 'Submitted'
  | 'InReview'
  | 'ChangesRequested'
  | 'Approved'
  | 'Rejected'
  | 'Withdrawn';

export type SellerPhotoSlot = 'front' | 'rear' | 'side' | 'interior' | 'dashboard' | 'other';

export interface SellerSubmissionPhotoDto {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  slot: string;
  sortOrder: number;
}

export interface SellerSubmissionDto {
  id: string;
  reference: string;
  ownerUserId: string;
  status: SellerSubmissionStatus | string;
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
  photos: SellerSubmissionPhotoDto[];
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}

export interface SellerSubmissionSummaryDto {
  id: string;
  reference: string;
  ownerUserId: string;
  status: SellerSubmissionStatus | string;
  make: string;
  model: string;
  trim: string | null;
  year: number;
  mileageKm: number | null;
  askingPrice: number | null;
  currency: string;
  photoCount: number;
  coverPhotoId: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}

export interface SellerPhotoUploadDto {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export interface SellerSubmissionPhotoInput {
  uploadId: string;
  slot: SellerPhotoSlot;
  sortOrder: number;
}

export interface CreateSellerSubmissionInput {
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
  photos: SellerSubmissionPhotoInput[];
}

export interface ArticleBlockDto {
  type: string;
  text: string | null;
  items: string[] | null;
  level: number | null;
  mediaUrl: string | null;
  mediaAlt: string | null;
  caption: string | null;
  source: string | null;
  label: string | null;
}

export interface PublicArticleSummaryDto {
  id: string;
  locale: string;
  slug: string;
  title: string;
  summary: string | null;
  wordCount: number;
  readingMinutes: number;
  readingDepth: string;
  availableLocales: string[];
  publishedAt: string;
  updatedAt: string;
  version: number;
}

export interface PublicArticleDto {
  id: string;
  locale: string;
  slug: string;
  title: string;
  summary: string | null;
  blocks: ArticleBlockDto[];
  wordCount: number;
  readingMinutes: number;
  readingDepth: string;
  availableLocales: string[];
  publishedAt: string;
  updatedAt: string;
  version: number;
  authorId: string | null;
}

export interface OfflinePackDto {
  version: string;
  locale: string;
  generatedAt: string;
  expiresAt: string;
  articles: PublicArticleDto[];
}

export type PagedResultOfPublicArticleSummaryDto = Paged<PublicArticleSummaryDto>;

/**
 * Server-side session summary (Identity). The browser never sees the HttpOnly session cookie;
 * `GET /api/v1/auth/me` is the only source of truth for who is signed in.
 */
export interface AuthUser {
  userId: string;
  email: string;
  roles: string[];
  mfaEnabled: boolean;
  emailVerified: boolean;
  displayName?: string;
}

export interface SessionInfo {
  id: string;
  device: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface MfaEnrollmentResult {
  base32Secret: string;
  otpAuthUrl: string;
  recoveryCodesOnce: string[];
}

export interface PaymentIntentDto {
  id: string;
  quotationId: string;
  ownerUserId: string | null;
  provider: string;
  providerPaymentId: string;
  kind: string;
  amount: number;
  currency: string;
  status: string;
  checkoutUrl: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  failureReason: string | null;
  refundedAt: string | null;
  refundReference: string | null;
  disputedAt: string | null;
  disputeNote: string | null;
}

/**
 * Safe login summary. Session/refresh tokens are HttpOnly cookie material; they are never
 * returned to scripts. `mfaRequired` responses set no cookie and ask for a second step.
 */
export interface LoginResult {
  userId: string;
  email: string;
  mfaRequired: boolean;
  roles: string[];
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

const CSRF_HEADER = 'X-CSRF-TOKEN';
const IDEMPOTENCY_HEADER = 'Idempotency-Key';

/** Client-generated idempotency key (ADR-022); no web storage, no secrets. */
export function createIdempotencyKey(): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export interface UnsafeRequestOptions {
  /**
   * Stable key for retrying the exact same payload (ADR-022). The server replays
   * a completed response, rejects a different body with 409 and releases 5xx
   * reservations so the same key can be retried safely.
   */
  idempotencyKey?: string;
  /** Optimistic-concurrency precondition for update endpoints that require `If-Match`. */
  ifMatch?: string;
}

/** Response body plus status/headers for endpoints whose ETag is part of the contract. */
export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
}

function joinUrl(base: string, path: string): string {
  if (!base) return path;
  return base.replace(/\/$/, '') + path;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = options.baseUrl ?? '';
  const fetchFn = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

  async function requestWithMeta<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    const response = await fetchFn(joinUrl(baseUrl, path), {
      credentials: 'same-origin',
      ...init,
      headers,
    });

    if (!response.ok) {
      let problem: ProblemDetails = { status: response.status };
      try {
        const body = (await response.json()) as ProblemDetails;
        if (body && typeof body === 'object') problem = { status: response.status, ...body };
      } catch {
        // Non-JSON error body; keep the status-only problem.
      }
      throw new ApiError(response.status, problem);
    }

    if (response.status === 204) {
      return { data: undefined as T, status: response.status, headers: response.headers };
    }
    return { data: (await response.json()) as T, status: response.status, headers: response.headers };
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    return (await requestWithMeta<T>(path, init)).data;
  }

  async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
    return request<T>(path, { method: 'GET', signal });
  }

  async function getWithMeta<T>(path: string, signal?: AbortSignal): Promise<ApiResponse<T>> {
    return requestWithMeta<T>(path, { method: 'GET', signal });
  }

  async function getBlob(path: string, signal?: AbortSignal): Promise<Blob> {
    const response = await fetchFn(joinUrl(baseUrl, path), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      let problem: ProblemDetails = { status: response.status };
      try {
        const body = (await response.json()) as ProblemDetails;
        if (body && typeof body === 'object') problem = { status: response.status, ...body };
      } catch {
        // Non-JSON error body; keep the status-only problem.
      }
      throw new ApiError(response.status, problem);
    }
    return response.blob();
  }

  /** Unsafe verb with CSRF: fetch `/api/v1/auth/antiforgery`, send `X-CSRF-TOKEN`. */
  async function sendWithMeta<T>(
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
    options?: UnsafeRequestOptions,
  ): Promise<ApiResponse<T>> {
    const tokenResponse = await fetchFn(joinUrl(baseUrl, '/api/v1/auth/antiforgery'), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!tokenResponse.ok) throw new ApiError(tokenResponse.status, { status: tokenResponse.status });
    const token = (await tokenResponse.json()) as { token: string; headerName?: string };

    const headers = new Headers({ Accept: 'application/json', 'Content-Type': 'application/json' });
    headers.set(token.headerName ?? CSRF_HEADER, token.token);
    // Sent on every unsafe verb; the server enforces it only where idempotency is required (ADR-022).
    headers.set(IDEMPOTENCY_HEADER, options?.idempotencyKey ?? createIdempotencyKey());
    if (options?.ifMatch) headers.set('If-Match', options.ifMatch);

    return requestWithMeta<T>(path, {
      method,
      signal,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function send<T>(
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
    options?: UnsafeRequestOptions,
  ): Promise<T> {
    return (await sendWithMeta<T>(method, path, body, signal, options)).data;
  }

  /** Multipart upload with CSRF + idempotency; no `Content-Type` header (browser sets boundary). */
  async function postForm<T>(
    path: string,
    formData: FormData,
    signal?: AbortSignal,
    options?: UnsafeRequestOptions,
  ): Promise<T> {
    const tokenResponse = await fetchFn(joinUrl(baseUrl, '/api/v1/auth/antiforgery'), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!tokenResponse.ok) throw new ApiError(tokenResponse.status, { status: tokenResponse.status });
    const token = (await tokenResponse.json()) as { token: string; headerName?: string };

    const headers = new Headers({ Accept: 'application/json' });
    headers.set(token.headerName ?? CSRF_HEADER, token.token);
    headers.set(IDEMPOTENCY_HEADER, options?.idempotencyKey ?? createIdempotencyKey());

    return request<T>(path, {
      method: 'POST',
      signal,
      headers,
      body: formData,
    });
  }

  const api = {
    // Catalog (read-only; no price/listing/VIN in Catalog per ADR-006).
    listBrands(signal?: AbortSignal, page = 1, pageSize = 50): Promise<PagedResultOfBrandDto> {
      return get(`/api/v1/catalog/brands?page=${page}&pageSize=${pageSize}`, signal);
    },
    getBrand(id: string, signal?: AbortSignal): Promise<BrandDto> {
      return get(`/api/v1/catalog/brands/${encodeURIComponent(id)}`, signal);
    },
    listVehicles(
      query: {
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
      } = {},
      signal?: AbortSignal,
    ): Promise<PagedResultOfVehicleCardDto> {
      const params = new URLSearchParams();
      params.set('page', String(query.page ?? 1));
      params.set('pageSize', String(query.pageSize ?? 24));
      if (query.brand) params.set('brand', query.brand);
      if (query.model) params.set('model', query.model);
      if (query.year != null) params.set('year', String(query.year));
      if (query.search?.trim()) params.set('search', query.search.trim());
      if (query.bodyType) params.set('bodyType', query.bodyType);
      if (query.fuelType) params.set('fuelType', query.fuelType);
      if (query.transmission) params.set('transmission', query.transmission);
      if (query.sort) params.set('sort', query.sort);
      return get(`/api/v1/catalog/vehicles?${params.toString()}`, signal);
    },
    listVehicleSuggestions(q: string, limit = 8, signal?: AbortSignal): Promise<VehicleSuggestionDto[]> {
      const params = new URLSearchParams({ q: q.trim(), limit: String(limit) });
      return get(`/api/v1/catalog/vehicles/search/suggestions?${params.toString()}`, signal);
    },
    listVehicleFacets(signal?: AbortSignal): Promise<unknown> {
      return get('/api/v1/catalog/facets', signal);
    },
    listSimilarVehicles(id: string, limit = 6, signal?: AbortSignal): Promise<unknown[]> {
      const query = `?limit=${encodeURIComponent(String(limit))}`;
      return get(`/api/v1/catalog/vehicles/${encodeURIComponent(id)}/similar${query}`, signal);
    },
    getVehicle(id: string, signal?: AbortSignal): Promise<VehicleDetailDto> {
      return get(`/api/v1/catalog/vehicles/${encodeURIComponent(id)}`, signal);
    },
    getVehicleBySlug(slug: string, signal?: AbortSignal): Promise<VehicleDetailDto> {
      return get(`/api/v1/catalog/vehicles/by-slug/${encodeURIComponent(slug)}`, signal);
    },
    getVehicleSeo(id: string, lang?: string, signal?: AbortSignal): Promise<unknown> {
      const query = lang ? `?lang=${encodeURIComponent(lang)}` : '';
      return get(`/api/v1/catalog/vehicles/${encodeURIComponent(id)}/seo${query}`, signal);
    },

    // Commerce (public reads; drafts require staff; publish is gated server-side, 409 otherwise).
    listListings(
      query: { page?: number; pageSize?: number; status?: string; vehicleId?: string } = {},
      signal?: AbortSignal,
    ): Promise<PagedResultOfListingDto> {
      const params = new URLSearchParams();
      params.set('page', String(query.page ?? 1));
      params.set('pageSize', String(query.pageSize ?? 20));
      if (query.status) params.set('status', query.status);
      if (query.vehicleId) params.set('vehicleId', query.vehicleId);
      return get(`/api/v1/commerce/listings/?${params.toString()}`, signal);
    },
    getListing(id: string, signal?: AbortSignal): Promise<ListingDto> {
      return get(`/api/v1/commerce/listings/${encodeURIComponent(id)}`, signal);
    },
    getListingByVehicle(vehicleId: string, signal?: AbortSignal): Promise<ListingDto> {
      return get(`/api/v1/commerce/listings/by-vehicle/${encodeURIComponent(vehicleId)}`, signal);
    },
    getListingByReference(reference: string, signal?: AbortSignal): Promise<ListingDto> {
      return get(`/api/v1/commerce/listings/by-reference/${encodeURIComponent(reference)}`, signal);
    },

    // Platform (public allowlist only; private/6C flags are never exposed).
    getPublicFeatureFlags(signal?: AbortSignal): Promise<PublicFeatureFlagsDto> {
      return get('/api/v1/platform/feature-flags', signal);
    },

    // Content (published public reading only; offline pack is cached only after explicit opt-in).
    listPublicArticles(
      query: { locale?: string; search?: string; page?: number; pageSize?: number } = {},
      signal?: AbortSignal,
    ): Promise<PagedResultOfPublicArticleSummaryDto> {
      const params = new URLSearchParams();
      if (query.locale) params.set('locale', query.locale);
      if (query.search?.trim()) params.set('search', query.search.trim());
      params.set('page', String(query.page ?? 1));
      params.set('pageSize', String(query.pageSize ?? 20));
      return get(`/api/v1/content/articles?${params.toString()}`, signal);
    },
    getPublicArticle(slug: string, locale?: string, signal?: AbortSignal): Promise<PublicArticleDto> {
      const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
      return get(`/api/v1/content/articles/${encodeURIComponent(slug)}${query}`, signal);
    },
    getOfflinePack(locale?: string, signal?: AbortSignal): Promise<OfflinePackDto> {
      const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
      return get(`/api/v1/content/offline-pack${query}`, signal);
    },

    // Platform server drafts (signed-in user only; one owner per session; ETag/If-Match).
    getDraft(key: string, signal?: AbortSignal): Promise<ApiResponse<FormDraftDto>> {
      return getWithMeta<FormDraftDto>(`/api/v1/platform/drafts/${encodeURIComponent(key)}`, signal);
    },
    saveDraft(
      key: string,
      body: { schemaVersion: number; data: unknown },
      ifMatch?: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<FormDraftDto>> {
      return sendWithMeta<FormDraftDto>(
        'PUT',
        `/api/v1/platform/drafts/${encodeURIComponent(key)}`,
        body,
        signal,
        { ifMatch },
      );
    },
    deleteDraft(key: string, signal?: AbortSignal): Promise<void> {
      return send<void>('DELETE', `/api/v1/platform/drafts/${encodeURIComponent(key)}`, undefined, signal);
    },

    // Commerce seller submissions (I-20): owner-scoped staging + submit + withdraw, and the
    // RBAC-gated staff review queue. Approval is a review outcome only and never publishes.
    uploadSellerPhoto(file: File, signal?: AbortSignal): Promise<SellerPhotoUploadDto> {
      const formData = new FormData();
      formData.append('file', file);
      return postForm<SellerPhotoUploadDto>('/api/v1/commerce/seller/photos', formData, signal);
    },
    createSellerSubmission(
      input: CreateSellerSubmissionInput,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        '/api/v1/commerce/seller/submissions',
        input,
        signal,
        { idempotencyKey },
      );
    },
    listMySellerSubmissions(
      query: { page?: number; pageSize?: number } = {},
      signal?: AbortSignal,
    ): Promise<Paged<SellerSubmissionSummaryDto>> {
      const params = new URLSearchParams();
      params.set('page', String(query.page ?? 1));
      params.set('pageSize', String(query.pageSize ?? 20));
      return get(`/api/v1/commerce/seller/submissions?${params.toString()}`, signal);
    },
    getSellerSubmission(id: string, signal?: AbortSignal): Promise<ApiResponse<SellerSubmissionDto>> {
      return getWithMeta<SellerSubmissionDto>(
        `/api/v1/commerce/seller/submissions/${encodeURIComponent(id)}`,
        signal,
      );
    },
    withdrawSellerSubmission(
      id: string,
      ifMatch: string,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        `/api/v1/commerce/seller/submissions/${encodeURIComponent(id)}/withdraw`,
        undefined,
        signal,
        { ifMatch, idempotencyKey },
      );
    },
    sellerSubmissionPhotoUrl(submissionId: string, photoId: string): string {
      return `/api/v1/commerce/seller/submissions/${encodeURIComponent(submissionId)}/photos/${encodeURIComponent(photoId)}`;
    },
    listStaffSellerSubmissions(
      query: { status?: string; page?: number; pageSize?: number } = {},
      signal?: AbortSignal,
    ): Promise<Paged<SellerSubmissionSummaryDto>> {
      const params = new URLSearchParams();
      if (query.status) params.set('status', query.status);
      params.set('page', String(query.page ?? 1));
      params.set('pageSize', String(query.pageSize ?? 20));
      return get(`/api/v1/commerce/staff/seller-submissions?${params.toString()}`, signal);
    },
    getStaffSellerSubmission(id: string, signal?: AbortSignal): Promise<ApiResponse<SellerSubmissionDto>> {
      return getWithMeta<SellerSubmissionDto>(
        `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(id)}`,
        signal,
      );
    },
    startSellerSubmissionReview(
      id: string,
      ifMatch: string,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(id)}/start-review`,
        undefined,
        signal,
        { ifMatch, idempotencyKey },
      );
    },
    approveSellerSubmission(
      id: string,
      ifMatch: string,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(id)}/approve`,
        undefined,
        signal,
        { ifMatch, idempotencyKey },
      );
    },
    rejectSellerSubmission(
      id: string,
      reason: string,
      ifMatch: string,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(id)}/reject`,
        { reason },
        signal,
        { ifMatch, idempotencyKey },
      );
    },
    requestSellerSubmissionChanges(
      id: string,
      reason: string,
      ifMatch: string,
      idempotencyKey: string,
      signal?: AbortSignal,
    ): Promise<ApiResponse<SellerSubmissionDto>> {
      return sendWithMeta<SellerSubmissionDto>(
        'POST',
        `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(id)}/changes-requested`,
        { reason },
        signal,
        { ifMatch, idempotencyKey },
      );
    },
    staffSellerSubmissionPhotoUrl(submissionId: string, photoId: string): string {
      return `/api/v1/commerce/staff/seller-submissions/${encodeURIComponent(submissionId)}/photos/${encodeURIComponent(photoId)}`;
    },

    // Identity (cookie session; CSRF on every unsafe verb; uniform error bodies).
    me(signal?: AbortSignal): Promise<AuthUser> {
      return get('/api/v1/auth/me', signal);
    },
    login(email: string, password: string, mfaCode?: string, signal?: AbortSignal): Promise<LoginResult> {
      return send<LoginResult>('POST', '/api/v1/auth/login', {
        email,
        password,
        mfaCode: mfaCode ?? null,
        device: 'web',
      }, signal);
    },
    async logout(sessionId?: string, signal?: AbortSignal): Promise<void> {
      const path = sessionId ? `/api/v1/auth/logout?sessionId=${encodeURIComponent(sessionId)}` : '/api/v1/auth/logout';
      await send<void>('POST', path, undefined, signal);
    },
    register(email: string, password: string, signal?: AbortSignal): Promise<{ id: string; verificationEmailQueued: boolean }> {
      return send<{ id: string; verificationEmailQueued: boolean }>('POST', '/api/v1/auth/register', { email, password }, signal);
    },
    resendVerificationEmail(email: string, signal?: AbortSignal): Promise<{ status: string }> {
      return send<{ status: string }>('POST', '/api/v1/auth/email/resend', { email }, signal);
    },
    verifyEmail(token: string, signal?: AbortSignal): Promise<void> {
      return send('POST', '/api/v1/auth/email/verify', { token }, signal);
    },
    forgotPassword(email: string, signal?: AbortSignal): Promise<{ status: string }> {
      return send<{ status: string }>('POST', '/api/v1/auth/forgot-password', { email }, signal);
    },
    resetPassword(token: string, newPassword: string, signal?: AbortSignal): Promise<void> {
      return send('POST', '/api/v1/auth/reset-password', { token, newPassword }, signal);
    },
    updateProfile(displayName: string, signal?: AbortSignal): Promise<void> {
      return send('PUT', '/api/v1/auth/me/profile', { displayName }, signal);
    },
    changePassword(currentPassword: string, newPassword: string, signal?: AbortSignal): Promise<void> {
      return send('POST', '/api/v1/auth/me/change-password', { currentPassword, newPassword }, signal);
    },
    listSessions(signal?: AbortSignal): Promise<SessionInfo[]> {
      return get('/api/v1/auth/me/sessions', signal);
    },
    revokeSession(id: string, signal?: AbortSignal): Promise<void> {
      return send('DELETE', `/api/v1/auth/me/sessions/${encodeURIComponent(id)}`, undefined, signal);
    },
    exportAccountData(signal?: AbortSignal): Promise<Blob> {
      return getBlob('/api/v1/auth/me/export', signal);
    },
    deleteAccount(password: string, signal?: AbortSignal): Promise<void> {
      return send('POST', '/api/v1/auth/me/delete', { password }, signal);
    },
    enrollMfaTotp(userId: string, signal?: AbortSignal): Promise<MfaEnrollmentResult> {
      return send('POST', `/api/v1/auth/mfa/totp/enroll?userId=${encodeURIComponent(userId)}`, undefined, signal);
    },
    verifyMfaTotp(userId: string, code: string, signal?: AbortSignal): Promise<void> {
      return send('POST', `/api/v1/auth/mfa/totp/verify?userId=${encodeURIComponent(userId)}`, { code }, signal);
    },
    stepUp(password: string, mfaCode?: string, signal?: AbortSignal): Promise<void> {
      return send('POST', '/api/v1/auth/step-up', { password, mfaCode: mfaCode ?? null }, signal);
    },
    /**
     * Development-only mail substitute (`Identity:ExposeDevTokens`). Returns a token only when the
     * API runs in Development with the flag enabled; production rejects the route with 404.
     */
    devEmailVerificationToken(userId: string, signal?: AbortSignal): Promise<{ token: string }> {
      return send<{ token: string }>('POST', `/api/v1/auth/dev/email-verification-token?userId=${encodeURIComponent(userId)}`, undefined, signal);
    },
    devPasswordResetToken(email: string, signal?: AbortSignal): Promise<{ token: string | null }> {
      return send<{ token: string | null }>('POST', '/api/v1/auth/dev/password-reset-token', { email }, signal);
    },

    // Unsafe verbs require an authenticated session + CSRF (enforced server-side).
    get<T>(path: string, signal?: AbortSignal): Promise<T> {
      return get<T>(path, signal);
    },
    getWithMeta<T>(path: string, signal?: AbortSignal): Promise<ApiResponse<T>> {
      return getWithMeta<T>(path, signal);
    },
    post<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<T> {
      return send<T>('POST', path, body, signal, options);
    },
    postWithMeta<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<ApiResponse<T>> {
      return sendWithMeta<T>('POST', path, body, signal, options);
    },
    /**
     * JSON POST without CSRF/idempotency for anonymous, side-effect-free computation endpoints
     * whose backend routes are `AllowAnonymous()` and create no state (F6A decision calculators).
     * Never use for writes or authenticated mutations; those go through `post`/`put`/`patch`.
     */
    postComputation<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
      return request<T>(path, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    },
    postForm<T>(path: string, formData: FormData, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<T> {
      return postForm<T>(path, formData, signal, options);
    },
    patch<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<T> {
      return send<T>('PATCH', path, body, signal, options);
    },
    patchWithMeta<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<ApiResponse<T>> {
      return sendWithMeta<T>('PATCH', path, body, signal, options);
    },
    put<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<T> {
      return send<T>('PUT', path, body, signal, options);
    },
    putWithMeta<T>(path: string, body?: unknown, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<ApiResponse<T>> {
      return sendWithMeta<T>('PUT', path, body, signal, options);
    },
    delete<T>(path: string, signal?: AbortSignal, options?: UnsafeRequestOptions): Promise<T> {
      return send<T>('DELETE', path, undefined, signal, options);
    },
  };

  return api;
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * Default client. `VITE_API_BASE_URL` overrides the base; otherwise empty (Vite dev proxy `/api`
 * -> localhost:5080, or a same-origin production reverse proxy). No secrets in client env.
 */
const viteEnv = (import.meta.env ?? {}) as { VITE_API_BASE_URL?: string; VITE_ENABLE_MOCKS?: string };
export const api: ApiClient = createApiClient({ baseUrl: viteEnv.VITE_API_BASE_URL ?? '' });
