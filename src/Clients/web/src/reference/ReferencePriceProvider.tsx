import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useServerData } from '../ssr/serverData';
import { ReferencePriceContext } from './referencePriceContext';
import { fetchReferencePriceMap, type ReferencePriceMap } from './prices';

interface State {
  prices: ReferencePriceMap;
  status: 'loading' | 'ready' | 'failed';
}

const INITIAL: State = { prices: {}, status: 'loading' };

/**
 * Resolves the public reference-price index once for the whole app, so cards, the
 * detail page and the cart resolve the same reference price.
 *
 * Pre-rendered routes carry the index in the hydration payload (fetched at build
 * time from the same public Commerce listings), so the first load makes no listings
 * request and shows the reference price in the server markup. Routes without that
 * slice (client-side navigation, unprerendered pages) fetch it on mount as before.
 */
export function ReferencePriceProvider({ children }: { children: ReactNode }) {
  const serverPrices = useServerData()?.referencePrices;
  const [state, setState] = useState<State>(() =>
    serverPrices ? { prices: serverPrices, status: 'ready' } : INITIAL,
  );

  useEffect(() => {
    if (serverPrices) return;

    const controller = new AbortController();

    fetchReferencePriceMap(controller.signal)
      .then((prices) => {
        if (!controller.signal.aborted) setState({ prices, status: 'ready' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ prices: {}, status: 'failed' });
      });

    return () => controller.abort();
  }, [serverPrices]);

  const value = useMemo(
    () => ({ prices: state.prices, loading: state.status === 'loading', failed: state.status === 'failed' }),
    [state],
  );

  return <ReferencePriceContext.Provider value={value}>{children}</ReferencePriceContext.Provider>;
}
