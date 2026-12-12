import { useEffect, useState } from 'react';
import { fetchVehicles, type VehicleCard } from '../api/catalog';

/**
 * Resolves the display data for cart lines. The cart itself only stores vehicle ids
 * (server-side, cookie-scoped); details always come from the catalog read model.
 */
export function useCartVehicles(vehicleIds: string[]) {
  const [vehicles, setVehicles] = useState<Record<string, VehicleCard>>({});
  const [loading, setLoading] = useState(vehicleIds.length > 0);
  const [failed, setFailed] = useState(false);
  const key = vehicleIds.join('|');

  useEffect(() => {
    if (!key) return;

    const controller = new AbortController();
    fetchVehicles({ pageSize: 100 }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        const map: Record<string, VehicleCard> = {};
        for (const vehicle of page.items) map[vehicle.id] = vehicle;
        setVehicles(map);
        setFailed(false);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailed(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [key]);

  return { vehicles, loading, failed };
}