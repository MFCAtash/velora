import { useContext } from 'react';
import { ReferencePriceContext, type ReferencePriceValue } from './referencePriceContext';
import type { ReferencePrice } from './prices';

/** The whole reference-price index (for lists that resolve many vehicles at once). */
export function useReferencePrices(): ReferencePriceValue {
  return useContext(ReferencePriceContext);
}

/** The reference price for one vehicle id, or null when none is published. */
export function useReferencePrice(vehicleId: string | null | undefined): ReferencePrice | null {
  const { prices } = useContext(ReferencePriceContext);
  return vehicleId ? prices[vehicleId] ?? null : null;
}
