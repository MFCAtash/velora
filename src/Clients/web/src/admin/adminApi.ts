import { api, type Paged, type PagedResultOfListingDto } from '../api/sdk';
import type { OrderDto } from '../orders/ordersApi';

/**
 * Staff reads used by the admin console. All four endpoints already exist and are gated
 * server-side by RBAC; the client only renders what they return and treats 401/403 as
 * "not permitted" rather than inventing numbers.
 *
 * - listings: `Listing:read` sees drafts/paused/archived; other callers get active/reference only.
 * - leads:    `Lead:read`    (SalesAgent, SalesManager, Support, Admin).
 * - quotations: `Quotation:read` (SalesAgent, SalesManager, Admin).
 * - orders:   `Lead:read` proxy (customer reads use `/sales/me/orders` instead).
 */
const salesBase = '/api/v1/commerce/sales';

/** Mirrors Commerce `PurchaseRequestDto` (CRM lead, including contact PII for staff views). */
export interface LeadDto {
  id: string;
  ownerUserId: string | null;
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  note: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  assignedTo: string | null;
  followUpAt: string | null;
  lostReason: string | null;
}

/** Mirrors Commerce `QuotationDto`; the console uses the reference, status and timestamps. */
export interface StaffQuotationDto {
  id: string;
  reference: string;
  status: string;
  createdAt: string;
  expiresAt: string;
  financeConfirmedAt: string | null;
  snapshot: { brandName: string; modelName: string; currency: string; total: number };
}

export function fetchStaffListings(signal?: AbortSignal): Promise<PagedResultOfListingDto> {
  return api.listListings({ page: 1, pageSize: 100 }, signal);
}

export function fetchLeads(signal?: AbortSignal): Promise<LeadDto[]> {
  return api.get<LeadDto[]>(`${salesBase}/leads`, signal);
}

export function fetchStaffQuotations(signal?: AbortSignal): Promise<StaffQuotationDto[]> {
  return api.get<StaffQuotationDto[]>(`${salesBase}/quotations`, signal);
}

export function fetchStaffOrders(signal?: AbortSignal): Promise<OrderDto[]> {
  return api.get<OrderDto[]>(`${salesBase}/orders`, signal);
}

/**
 * CRM stage moves. Each call hits the matching Commerce transition endpoint; the server enforces
 * the allowed state machine and answers 409 for an illegal move, which the page surfaces honestly.
 */
export function markLeadContacted(leadId: string, signal?: AbortSignal): Promise<LeadDto> {
  return api.post<LeadDto>(`${salesBase}/leads/${encodeURIComponent(leadId)}/contacted`, {}, signal);
}

export function markLeadLost(leadId: string, reason: string | null, signal?: AbortSignal): Promise<LeadDto> {
  return api.post<LeadDto>(`${salesBase}/leads/${encodeURIComponent(leadId)}/lost`, { reason }, signal);
}

export function markLeadClosed(leadId: string, signal?: AbortSignal): Promise<LeadDto> {
  return api.post<LeadDto>(`${salesBase}/leads/${encodeURIComponent(leadId)}/closed`, {}, signal);
}

/** A lead reaches `Quoted` only by creating a staff-verified quotation (`Quotation:create`). */
export interface CreateQuotationInput {
  brandName: string;
  modelName: string;
  modelYear: number | null;
  trimName: string;
  currency: string;
  basePrice: number;
  additionalPrice: number;
  tax: number;
  priceVerifiedBy: string;
  notes: string;
}

export function createLeadQuotation(
  leadId: string,
  input: CreateQuotationInput,
  signal?: AbortSignal,
): Promise<unknown> {
  return api.post(`${salesBase}/leads/${encodeURIComponent(leadId)}/quotations`, input, signal);
}

/**
 * Staff publication workflow (B-05). Reads require `Catalog:read`; transitions require
 * `Catalog:update` (submit/reject) or `Catalog:publish` (publish/archive). The API enforces
 * both RBAC and the domain state machine; the console mirrors the allowed transitions as
 * a convenience and surfaces 403/409/400 responses honestly.
 */
const catalogBase = '/api/v1/catalog/vehicles';

export interface PublicationQueueItemDto {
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

export interface PublicationChecklistItemDto {
  code: string;
  isBlocker: boolean;
  satisfied: boolean;
  detail: string;
}

export interface VehiclePublicationChecklistDto {
  vehicleId: string;
  publicationStatus: string;
  canPublish: boolean;
  items: PublicationChecklistItemDto[];
  version: number;
  scheduledPublishAt: string | null;
}

/** Checklist payload plus the strong ETag required by optimistic-concurrency checks. */
export interface VehiclePublicationChecklistResource {
  checklist: VehiclePublicationChecklistDto;
  etag: string;
}

export function fetchPublicationQueue(signal?: AbortSignal): Promise<Paged<PublicationQueueItemDto>> {
  return api.get<Paged<PublicationQueueItemDto>>(`${catalogBase}/publication-queue?page=1&pageSize=100`, signal);
}

export async function fetchPublicationChecklist(
  vehicleId: string,
  signal?: AbortSignal,
): Promise<VehiclePublicationChecklistResource> {
  const response = await api.getWithMeta<VehiclePublicationChecklistDto>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/publication-checklist`,
    signal,
  );
  return { checklist: response.data, etag: response.headers.get('ETag') ?? '' };
}

/**
 * Publication transitions send the strong ETag read with the checklist as `If-Match`, so a stale
 * tab gets 412 instead of overwriting another editor. Scheduling and cancellation require it
 * server-side; the editor sends it on every transition for consistent optimistic concurrency.
 */
export function submitVehicleForReview(vehicleId: string, etag: string, signal?: AbortSignal): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/submit-review`,
    undefined,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

export function publishVehicle(vehicleId: string, etag: string, signal?: AbortSignal): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/publish`,
    undefined,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

export function rejectVehicle(vehicleId: string, etag: string, signal?: AbortSignal): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/reject`,
    undefined,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

export function archiveVehicle(vehicleId: string, etag: string, signal?: AbortSignal): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/archive`,
    undefined,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

export function scheduleVehiclePublish(
  vehicleId: string,
  scheduledAt: string,
  etag: string,
  signal?: AbortSignal,
): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/schedule`,
    { scheduledAt },
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

export function cancelScheduledVehiclePublish(
  vehicleId: string,
  etag: string,
  signal?: AbortSignal,
): Promise<void> {
  return api.post<void>(
    `${catalogBase}/${encodeURIComponent(vehicleId)}/schedule/cancel`,
    undefined,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
}

/**
 * Feature flags (P2). The admin API only exposes the code-owned public allowlist; private 6C
 * flags are never listed or addressable here. Updates send `If-Match` with the strong ETag
 * read from the detail endpoint, so concurrent edits surface as 412/428/409 instead of
 * silently overwriting someone else's change.
 */
const flagsBase = '/api/v1/platform/admin/feature-flags';

export interface AdminFeatureFlagDto {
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

export interface AdminFeatureFlagResource {
  flag: AdminFeatureFlagDto;
  etag: string;
}

export interface UpdateFeatureFlagInput {
  enabled: boolean;
  rolloutPercentage: number;
  allowedRoles: string[];
  killSwitch: boolean;
  description: string | null;
}

export async function fetchAdminFeatureFlags(signal?: AbortSignal): Promise<AdminFeatureFlagResource[]> {
  const list = await api.get<AdminFeatureFlagDto[]>(flagsBase, signal);
  return Promise.all(
    list.map(async (listed) => {
      const detail = await api.getWithMeta<AdminFeatureFlagDto>(
        `${flagsBase}/${encodeURIComponent(listed.key)}`,
        signal,
      );
      return { flag: detail.data, etag: detail.headers.get('ETag') ?? '' };
    }),
  );
}

export async function updateAdminFeatureFlag(
  key: string,
  input: UpdateFeatureFlagInput,
  etag: string,
  signal?: AbortSignal,
): Promise<AdminFeatureFlagResource> {
  const response = await api.putWithMeta<AdminFeatureFlagDto>(
    `${flagsBase}/${encodeURIComponent(key)}`,
    input,
    signal,
    etag ? { ifMatch: etag } : undefined,
  );
  return { flag: response.data, etag: response.headers.get('ETag') ?? '' };
}
