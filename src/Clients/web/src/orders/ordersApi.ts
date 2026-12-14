import { api } from '../api/sdk';

/**
 * Customer-facing order reads from the existing Commerce endpoints:
 * `GET /api/v1/commerce/sales/me/orders` (owner-scoped list) and the per-order status history
 * `GET /api/v1/commerce/sales/orders/{id}/timeline` (owner-scoped for customers, staff for any).
 * Both require a cookie session; anonymous callers get 401.
 *
 * The shapes mirror the backend `OrderDto` / `OrderTimelineItemDto`. The client shows only what the
 * API returns — there is no ETA or destination field, so none is ever invented.
 */
export interface OrderDto {
  id: string;
  orderNumber: string;
  quotationId: string;
  purchaseRequestId: string;
  ownerUserId: string | null;
  vehicleId: string;
  brandName: string;
  modelName: string;
  modelYear: number;
  trimName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  currency: string;
  totalAmount: number;
  quotationReference: string;
  bankTransferReference: string | null;
  status: string;
  sagaStep: string;
  vehicleReservedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTimelineItemDto {
  id: string;
  orderId: string;
  kind: string;
  fromStatus: string | null;
  toStatus: string | null;
  actor: string;
  note: string | null;
  createdAt: string;
}

const salesBase = '/api/v1/commerce/sales';

export function fetchMyOrders(signal?: AbortSignal): Promise<OrderDto[]> {
  return api.get<OrderDto[]>(`${salesBase}/me/orders`, signal);
}

export function fetchOrderTimeline(orderId: string, signal?: AbortSignal): Promise<OrderTimelineItemDto[]> {
  return api.get<OrderTimelineItemDto[]>(`${salesBase}/orders/${encodeURIComponent(orderId)}/timeline`, signal);
}
