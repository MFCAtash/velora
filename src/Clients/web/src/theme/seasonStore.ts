import { useSyncExternalStore } from 'react';

export const seasonIds = ['off', 'spring', 'summer', 'autumn', 'winter'] as const;
export type SeasonId = (typeof seasonIds)[number];

export const seasonCookieName = 'velora_season';
export const defaultSeason: SeasonId = 'off';

export function isSeasonId(value: unknown): value is SeasonId {
  return typeof value === 'string' && (seasonIds as readonly string[]).includes(value);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1] ?? '') : null;
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function applySeason(season: SeasonId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (season === 'off') delete root.dataset.season;
  else root.dataset.season = season;
}

const listeners = new Set<() => void>();

let currentSeason: SeasonId =
  typeof document === 'undefined' ? defaultSeason : (() => {
    const stored = readCookie(seasonCookieName);
    return isSeasonId(stored) ? stored : defaultSeason;
  })();

if (typeof document !== 'undefined') applySeason(currentSeason);

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSeason(): SeasonId {
  return currentSeason;
}

/** Opt-in seasonal accent, stored in a first-party preference cookie only. */
export function setSeason(next: SeasonId): void {
  if (!isSeasonId(next) || next === currentSeason) return;
  currentSeason = next;
  if (next === 'off') deleteCookie(seasonCookieName);
  else writeCookie(seasonCookieName, next, 31_536_000);
  applySeason(next);
  notify();
}

export function resetSeasonPreference(): void {
  deleteCookie(seasonCookieName);
  currentSeason = defaultSeason;
  applySeason(defaultSeason);
  notify();
}

export function useSeason(): { season: SeasonId; setSeason: (next: SeasonId) => void } {
  const season = useSyncExternalStore(subscribe, getSeason, () => defaultSeason);
  return { season, setSeason };
}
