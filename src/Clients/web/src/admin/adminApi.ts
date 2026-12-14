import { api, type PagedResultOfListingDto } from '../api/sdk';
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
