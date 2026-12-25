import type { DiscoverySlice } from '../discovery/discoveryStore';
import type { ToastScope } from './toastPolicy';
import { dismissToastsForScopes } from './toastStore';

const sliceScopes: Partial<Record<DiscoverySlice, ToastScope>> = {
  compareIds: 'compare',
  favoriteIds: 'favorites',
  savedSearches: 'savedSearches'
};

/**
 * Map a Privacy Center discovery reset to the matching toast scopes. Server
 * Garage saved searches are not part of the browser preference inventory, so
 * they keep their own scope and are never touched by local clears.
 */
export function invalidateToastsForDiscoverySlices(slices: readonly DiscoverySlice[]): void {
  const scopes: ToastScope[] = [];
  for (const slice of slices) {
    const scope = sliceScopes[slice];
    if (scope) scopes.push(scope);
  }
  if (scopes.length > 0) dismissToastsForScopes(scopes);
}
