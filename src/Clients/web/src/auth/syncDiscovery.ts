import { api } from '../api/sdk';
import { getDiscoveryState } from '../discovery/discoveryStore';

/**
 * One-way, idempotent import of the anonymous browser state into the signed-in garage.
 *
 * Compare is intentionally ephemeral (a short-lived decision aid, not durable data). Favorites
 * and saved searches are the pieces users expect to find on a second device, so on the first
 * successful sign-in on a browser we copy them into the server-side garage. Existing server
 * entries win: an import never deletes or overwrites anything.
 */

interface ServerCollectionVehicle {
  vehicleId: string;
}

interface ServerCollection {
  id: string;
  name: string;
  vehicles: ServerCollectionVehicle[];
}

interface ServerSavedSearch {
  id: string;
  name: string;
  params: Record<string, string>;
}

const collectionsPath = '/api/v1/catalog/me/collections';
const savedSearchesPath = '/api/v1/catalog/me/saved-searches';
const FAVORITES_COLLECTION = 'Favorites';

function searchKey(name: string, params: Record<string, string>): string {
  const ordered = Object.keys(params)
    .sort()
    .map((key) => [key, params[key]]);
  return `${name}::${JSON.stringify(ordered)}`;
}

export async function syncLocalDiscovery(): Promise<void> {
  const { favoriteIds, savedSearches } = getDiscoveryState();
  if (favoriteIds.length === 0 && savedSearches.length === 0) return;

  try {
    const [collections, serverSearches] = await Promise.all([
      api.get<ServerCollection[]>(collectionsPath),
      api.get<ServerSavedSearch[]>(savedSearchesPath),
    ]);

    if (favoriteIds.length > 0) {
      const knownVehicles = new Set(collections.flatMap((collection) => collection.vehicles.map((vehicle) => vehicle.vehicleId)));
      const missing = favoriteIds.filter((id) => !knownVehicles.has(id));

      if (missing.length > 0) {
        let target = collections.find((collection) => collection.name === FAVORITES_COLLECTION);
        if (!target) {
          target = await api.post<ServerCollection>(collectionsPath, { name: FAVORITES_COLLECTION });
        }

        for (const vehicleId of missing) {
          try {
            await api.post(`${collectionsPath}/${target.id}/vehicles/${encodeURIComponent(vehicleId)}`, { note: null });
          } catch {
            // A stale local id (vehicle removed from the catalog) must not abort the whole import.
          }
        }
      }
    }

    const knownSearches = new Set(serverSearches.map((search) => searchKey(search.name, search.params)));
    for (const search of savedSearches) {
      const key = searchKey(search.name, search.params);
      if (knownSearches.has(key)) continue;

      try {
        await api.post(savedSearchesPath, { name: search.name, params: search.params });
        knownSearches.add(key);
      } catch {
        // Ignore invalid/duplicate entries; the local copy is still available in the browser.
      }
    }
  } catch (error) {
    console.error('Failed to sync local discovery state with the server', error);
  }
}
