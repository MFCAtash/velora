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

/** Mirrors Commerce `PurchaseRequestDto`; only the fields the console derives counts from. */
export interface LeadDto {
  id: string;
  vehicleId: string;
  customerName: string;
  status: string;
  createdAt: string;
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
