import { useEffect, useMemo, useState } from 'react';
import { fetchSimilarVehicles, fetchVehicles, type VehicleCard } from '../api/catalog';
import { useReferencePrices } from '../reference/useReferencePrice';

export interface SimilarQuery {
  /** The vehicle being viewed; never suggested back to the user. */
  excludeId: string;
  /** Same body class is the first signal for "similar". */
  bodyType: string;
  /** Reference price used to keep suggestions inside a comparable range. */
  priceAmount: number | null;
  limit?: number;
  /** Fetch only once the rail is near the viewport (default true). */
  enabled?: boolean;
}

/** How far (relative) a suggestion's price may drift from the current vehicle. */
const PRICE_WINDOW = 0.4;

/**
 * Ranks same-body candidates for the "similar vehicles" rail: closest price first, then
 * everything else that still has a price, then unpriced cars. Nothing is invented — a car
 * with no price is simply listed last instead of being given an estimate.
 */
function rank(
  pool: VehicleCard[],
  amount: number | null,
  limit: number,
  priceOf: (card: VehicleCard) => number | null,
): VehicleCard[] {
  if (amount == null) return pool.slice(0, limit);

  const priced: { card: VehicleCard; value: number }[] = [];
  const unpriced: VehicleCard[] = [];
  for (const card of pool) {
    const value = priceOf(card);
    if (value == null) unpriced.push(card);
    else priced.push({ card, value });
  }

  const distance = (value: number): number => Math.abs(value - amount);
  const byDistance = (a: { value: number }, b: { value: number }): number => distance(a.value) - distance(b.value);
  const inRange = priced
    .filter((entry) => distance(entry.value) / amount <= PRICE_WINDOW)
    .sort(byDistance)
    .map((entry) => entry.card);
  const outOfRange = priced
    .filter((entry) => distance(entry.value) / amount > PRICE_WINDOW)
    .sort(byDistance)
    .map((entry) => entry.card);

  return [...inRange, ...outOfRange, ...unpriced].slice(0, limit);
}

/**
 * Real "similar vehicles" for the discovery rails, fetched from the catalog read path by body
 * type and ranked by reference-price proximity. Returns an empty list while loading or when the
 * catalog has no other vehicle in the same class — the rail simply hides.
 */
export function useSimilarVehicles({
  excludeId,
  bodyType,
  priceAmount,
  limit = 6,
  enabled = true,
}: SimilarQuery): VehicleCard[] {
  const { prices } = useReferencePrices();
  const [state, setState] = useState<{ key: string; items: VehicleCard[] }>({ key: '', items: [] });

  useEffect(() => {
    if (!excludeId || !bodyType || !enabled) return;

    const controller = new AbortController();
    // Prefer the server-side taxonomy ranking (body/fuel/brand/drivetrain, no price/VIN). If it
    // fails or returns nothing, fall back to the existing same-body catalog query so the rail
    // keeps working during a partial backend rollout.
    async function load(): Promise<VehicleCard[]> {
      try {
        const similar = await fetchSimilarVehicles(excludeId, Math.max(limit, 12), controller.signal);
        if (similar.length > 0) return similar;
      } catch {
        if (controller.signal.aborted) return [];
      }
      const page = await fetchVehicles({ bodyType, pageSize: 24, sort: 'relevance' }, controller.signal);
      return page.items;
    }

    load()
      .then((items) => {
        if (!controller.signal.aborted) setState({ key: bodyType, items });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key: bodyType, items: [] });
      });

    return () => controller.abort();
  }, [bodyType, enabled, excludeId, limit]);

  return useMemo(() => {
    const pool = state.key === bodyType ? state.items : [];
    return rank(
      pool.filter((card) => card.id !== excludeId),
      priceAmount,
      limit,
      (card) => prices[card.id]?.amount ?? card.price.amount ?? null,
    );
  }, [state, bodyType, excludeId, priceAmount, limit, prices]);
}
