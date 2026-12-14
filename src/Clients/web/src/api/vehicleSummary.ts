import { fetchVehicle, type VehicleCard } from './catalog';

/**
 * Small in-memory cache of catalog summaries (id -> name/slug/cover) so the compare tray and
 * other id-based surfaces can show real vehicles instead of raw ids without refetching.
 * Nothing is stored in the browser: the cache lives for the page session only.
 */
export interface VehicleSummary {
  id: string;
  label: string;
  slug: string;
  image: string | null;
  modelYear: number | null;
}

const cache = new Map<string, VehicleSummary>();
const inflight = new Map<string, Promise<VehicleSummary>>();

function toSummary(card: VehicleCard): VehicleSummary {
  const parts = [card.brandName, card.modelName, card.trimName].filter(Boolean);
  const label = parts.filter((part, index) => parts.indexOf(part) === index).join(' ');

  return {
    id: card.id,
    label,
    slug: card.seo?.slug ?? '',
    image: card.image?.src ?? null,
    modelYear: typeof card.modelYear === 'number' ? card.modelYear : null,
  };
}

export function peekVehicleSummary(id: string): VehicleSummary | undefined {
  return cache.get(id);
}

export function loadVehicleSummary(id: string, signal?: AbortSignal): Promise<VehicleSummary> {
  const cached = cache.get(id);
  if (cached) return Promise.resolve(cached);

  const pending = inflight.get(id);
  if (pending) return pending;

  const request = fetchVehicle(id, signal)
    .then((detail) => {
      const summary = toSummary(detail.card);
      cache.set(id, summary);
      return summary;
    })
    .finally(() => {
      inflight.delete(id);
    });

  inflight.set(id, request);
  return request;
}
