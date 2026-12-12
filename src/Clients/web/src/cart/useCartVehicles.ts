import { useEffect, useState } from 'react';
import { fetchVehicles, type VehicleCard } from '../api/catalog';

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
    fetchVehicles({ pageSize: 100 }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        const vehicles: Record<string, VehicleCard> = {};
        for (const vehicle of page.items) vehicles[vehicle.id] = vehicle;
        setState({ key, vehicles, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, vehicles: {}, failed: true });
      });

    return () => controller.abort();
  }, [key]);

  const loading = key !== '' && state.key !== key;

  return { vehicles: state.vehicles, loading, failed: state.failed && state.key === key };
}
