import { api } from './sdk';

export interface CartLine {
  vehicleId: string;
  quantity: number;
}

export interface CartResponse {
  items: CartLine[];
  count: number;
}

const base = '/api/v1/commerce/cart';

export function fetchCart(signal?: AbortSignal): Promise<CartResponse> {
  return api.get<CartResponse>(base, signal);
}

export function addCartItem(vehicleId: string, signal?: AbortSignal): Promise<CartResponse> {
  return api.post<CartResponse>(`${base}/items`, { vehicleId }, signal);
}

export function removeCartItem(vehicleId: string, signal?: AbortSignal): Promise<CartResponse> {
  return api.delete<CartResponse>(`${base}/items/${encodeURIComponent(vehicleId)}`, signal);
}

export function clearCart(signal?: AbortSignal): Promise<CartResponse> {
  return api.delete<CartResponse>(base, signal);
}