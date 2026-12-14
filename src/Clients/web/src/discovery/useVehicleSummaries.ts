import { useEffect, useState } from 'react';
import { loadVehicleSummary, peekVehicleSummary, type VehicleSummary } from '../api/vehicleSummary';

function collect(key: string): Record<string, VehicleSummary | undefined> {
  const summaries: Record<string, VehicleSummary | undefined> = {};
  for (const id of key.split(',').filter(Boolean)) summaries[id] = peekVehicleSummary(id);
  return summaries;
}

/**
 * Resolves catalog ids (compare/favorites cookies) to names and covers through the shared
 * `vehicleSummary` cache. Unresolved ids stay `undefined` so callers can show a loading label.
 */
export function useVehicleSummaries(ids: string[]): Record<string, VehicleSummary | undefined> {
  const key = ids.join(',');
  const [state, setState] = useState(() => ({ key, summaries: collect(key) }));

  // Ids can change while the cache is cold; fall back to a fresh read until the effect lands.
  const summaries = state.key === key ? state.summaries : collect(key);

  useEffect(() => {
    const missing = key.split(',').filter(Boolean).filter((id) => !peekVehicleSummary(id));
    if (missing.length === 0) return;

    let active = true;
    void Promise.allSettled(missing.map((id) => loadVehicleSummary(id))).then(() => {
      if (active) setState({ key, summaries: collect(key) });
    });

    return () => {
      active = false;
    };
  }, [key]);

  return summaries;
}
