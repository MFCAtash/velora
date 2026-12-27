import { useSyncExternalStore } from 'react';

function subscribe(): () => void {
  return () => undefined;
}

/**
 * `false` during SSR and the hydration render, then `true` on the client after hydration.
 * Backed by `useSyncExternalStore` so the switch happens through React's own hydration
 * boundary without a manual `setState` inside an effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
