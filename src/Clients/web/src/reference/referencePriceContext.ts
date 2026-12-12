import { createContext } from 'react';
import type { ReferencePriceMap } from './prices';

export interface ReferencePriceValue {
  prices: ReferencePriceMap;
  loading: boolean;
  failed: boolean;
}

/** Default is empty: components render «price on request» until the map loads. */
export const ReferencePriceContext = createContext<ReferencePriceValue>({
  prices: {},
  loading: false,
  failed: false,
});
