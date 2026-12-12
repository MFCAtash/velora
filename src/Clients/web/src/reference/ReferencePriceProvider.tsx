import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ReferencePriceContext } from './referencePriceContext';
import { fetchReferencePriceMap, type ReferencePriceMap } from './prices';

interface State {
  prices: ReferencePriceMap;
  status: 'loading' | 'ready' | 'failed';
}

const INITIAL: State = { prices: {}, status: 'loading' };

/**
 * Loads the public reference-price index once for the whole app, so cards, the
 * detail page and the cart resolve the same reference price. Client-side only:
 * the server render shows «price on request» and hydration fills it in.
 */
export function ReferencePriceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(INITIAL);

  useEffect(() => {
    const controller = new AbortController();

    fetchReferencePriceMap(controller.signal)
      .then((prices) => {
        if (!controller.signal.aborted) setState({ prices, status: 'ready' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ prices: {}, status: 'failed' });
      });

    return () => controller.abort();
  }, []);

  const value = useMemo(
    () => ({ prices: state.prices, loading: state.status === 'loading', failed: state.status === 'failed' }),
    [state],
  );

  return <ReferencePriceContext.Provider value={value}>{children}</ReferencePriceContext.Provider>;
}
