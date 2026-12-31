import { useEffect, useState } from 'react';
import { fetchVehicle, type VehicleCard } from '../api/catalog';

interface VehicleMapState {
  key: string;
  vehicles: Record<string, VehicleCard>;
  failed: boolean;
}

const INITIAL: VehicleMapState = { key: '', vehicles: {}, failed: false };

/**
 * Resolves the display data for cart lines. The cart itself only stores vehicle ids
 * (server-side, cookie-scoped); details always come from the catalog read model.
 * `loading` is derived from the requested key versus the resolved key, so no state
 * is written synchronously inside the effect.
 */
export function useCartVehicles(vehicleIds: string[]) {
  const key = vehicleIds.join('|');
  const [state, setState] = useState<VehicleMapState>(INITIAL);

  useEffect(() => {
    if (!key) return;

    const controller = new AbortController();
    const ids = vehicleIds;
    // Resolve each cart line directly by id: the old first-page fetch missed vehicles beyond
    // the first 100 and those without images.
    void Promise.allSettled(ids.map((id) => fetchVehicle(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;
      const vehicles: Record<string, VehicleCard> = {};
      let anyFailed = false;
      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          vehicles[result.value.card.id] = result.value.card;
        } else {
          anyFailed = true;
        }
      });
      setState({ key, vehicles, failed: anyFailed });
    });

    return () => controller.abort();
    // idsKey is derived from vehicleIds; key captures membership.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = key !== '' && state.key !== key;

  return { vehicles: state.vehicles, loading, failed: state.failed && state.key === key };
}
