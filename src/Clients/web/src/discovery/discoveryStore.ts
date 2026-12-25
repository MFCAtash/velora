import { useSyncExternalStore } from 'react';
import { api } from '../api/sdk';
import { invalidateToastsForDiscoverySlices } from '../experience/toastInvalidation';

/**
 * Phase 4 discovery state: compare (≤4), favorites, recently viewed, recent searches, saved
 * searches. Persisted in first-party cookies (no web-storage; see security lint). No PII,
 * no price/listing/VIN; only public catalog ids + user-entered local notes/names
 * stored in the user's own browser — never sent to the server except event types.
 */

export const MAX_COMPARE = 4;
export const MAX_RECENT_SEARCHES = 8;
export const MAX_SAVED_SEARCHES = 20;
export const MAX_RECENT_VIEWS = 8;

export interface SavedSearch {
  id: string;
  name: string;
  params: Record<string, string>;
  createdAt: number;
}

export interface DiscoveryState {
  compareIds: string[];
  favoriteIds: string[];
  recentIds: string[];
  recentSearches: string[];
  savedSearches: SavedSearch[];
}

export type DiscoverySlice = keyof DiscoveryState;

const cookieNames: Record<DiscoverySlice, string> = {
  compareIds: 'velora_compare',
  favoriteIds: 'velora_favorites',
  recentIds: 'velora_recent_views',
  recentSearches: 'velora_recent_searches',
  savedSearches: 'velora_saved_searches',
};

/** Read-only cookie names for the local Privacy Center inventory. */
export const discoveryCookieNames: Readonly<Record<DiscoverySlice, string>> = cookieNames;

const emptyState: DiscoveryState = {
  compareIds: [],
  favoriteIds: [],
  recentIds: [],
  recentSearches: [],
  savedSearches: [],
};

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? (match[1] ?? null) : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function readJson<T>(name: string, fallback: T, isValid: (value: unknown) => value is T): T {
  try {
    const raw = readCookie(name);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(name: string, value: unknown): void {
  try {
    writeCookie(name, encodeURIComponent(JSON.stringify(value)));
  } catch {
    /* Cookie too large / blocked: in-memory still works for this session. */
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isSavedSearchArray(value: unknown): value is SavedSearch[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as SavedSearch).id === 'string' &&
        typeof (item as SavedSearch).name === 'string' &&
        typeof (item as SavedSearch).createdAt === 'number' &&
        typeof (item as SavedSearch).params === 'object' &&
        (item as SavedSearch).params !== null &&
        Object.values((item as SavedSearch).params).every((v) => typeof v === 'string'),
    )
  );
}

function persist(slice: DiscoverySlice, value: DiscoveryState[DiscoverySlice]): void {
  writeJson(cookieNames[slice], value);
}

function load(): DiscoveryState {
  return {
    compareIds: readJson(cookieNames.compareIds, [], isStringArray).slice(0, MAX_COMPARE),
    favoriteIds: readJson(cookieNames.favoriteIds, [], isStringArray).slice(0, 50),
    recentIds: readJson(cookieNames.recentIds, [], isStringArray).slice(0, MAX_RECENT_VIEWS),
    recentSearches: readJson(cookieNames.recentSearches, [], isStringArray).slice(0, MAX_RECENT_SEARCHES),
    savedSearches: readJson(cookieNames.savedSearches, [], isSavedSearchArray).slice(0, MAX_SAVED_SEARCHES),
  };
}

let state: DiscoveryState = typeof document === 'undefined' ? { ...emptyState } : load();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function setSlice<K extends DiscoverySlice>(slice: K, value: DiscoveryState[K]): void {
  state = { ...state, [slice]: value };
  persist(slice, value);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): DiscoveryState {
  return state;
}

function serverSnapshot(): DiscoveryState {
  return emptyState;
}

// ---------------- safe restore helpers ----------------

function insertUniqueAt(
  current: readonly string[],
  rawId: string,
  index: number,
  max: number
): string[] {
  const clean = rawId.trim();
  if (!clean || current.includes(clean) || current.length >= max) return [...current];
  const bounded = Math.max(0, Math.min(index, current.length));
  return [...current.slice(0, bounded), clean, ...current.slice(bounded)].slice(0, max);
}

/** Merge a restored snapshot without dropping items added after the clear. */
function mergeUnique(current: readonly string[], restored: readonly string[], max: number): string[] {
  const next = [...current];
  for (const raw of restored) {
    const clean = raw.trim();
    if (!clean || next.includes(clean)) continue;
    if (next.length >= max) break;
    next.push(clean);
  }
  return next;
}

function sameStringArray(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function sanitizeSavedSearch(saved: SavedSearch): SavedSearch {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(saved.params)) {
    if (typeof value === 'string' && value.trim()) params[key] = value.trim().slice(0, 120);
  }
  return {
    id: saved.id,
    name: saved.name.trim().slice(0, 80),
    params,
    createdAt: saved.createdAt,
  };
}

// ---------------- actions ----------------

export type ToggleResult = 'added' | 'removed' | 'full' | 'unchanged';

export function toggleCompare(id: string): ToggleResult {
  const clean = id.trim();
  if (!clean) return 'unchanged';

  if (state.compareIds.includes(clean)) {
    setSlice('compareIds', state.compareIds.filter((value) => value !== clean));
    return 'removed';
  }

  if (state.compareIds.length >= MAX_COMPARE) return 'full';   // max 4, no silent replace
  setSlice('compareIds', [...state.compareIds, clean]);
  return 'added';
}

export function removeCompare(id: string): boolean {
  if (!state.compareIds.includes(id)) return false;
  setSlice('compareIds', state.compareIds.filter((value) => value !== id));
  return true;
}

/** Clears compare and returns the previous snapshot so a safe undo can restore it. */
export function clearCompare(): string[] {
  const previous = [...state.compareIds];
  if (previous.length === 0) return previous;
  setSlice('compareIds', []);
  return previous;
}

/** Restore one compare item at its previous position, respecting the four-item cap. */
export function restoreCompareAt(id: string, index = 0): void {
  const next = insertUniqueAt(state.compareIds, id, index, MAX_COMPARE);
  if (sameStringArray(next, state.compareIds)) return;
  setSlice('compareIds', next);
}

/** Restore a cleared compare snapshot by merging with current selections, capped at four. */
export function restoreCompareSnapshot(ids: readonly string[]): void {
  const next = mergeUnique(state.compareIds, ids, MAX_COMPARE);
  if (sameStringArray(next, state.compareIds)) return;
  setSlice('compareIds', next);
}

export function toggleFavorite(id: string): ToggleResult {
  const clean = id.trim();
  if (!clean) return 'unchanged';

  if (state.favoriteIds.includes(clean)) {
    setSlice('favoriteIds', state.favoriteIds.filter((value) => value !== clean));
    return 'removed';
  }
  setSlice('favoriteIds', [clean, ...state.favoriteIds].slice(0, 50));
  return 'added';
}

export function removeFavorite(id: string): boolean {
  if (!state.favoriteIds.includes(id)) return false;
  setSlice('favoriteIds', state.favoriteIds.filter((value) => value !== id));
  return true;
}

/** Clears favorites and returns the previous snapshot for safe undo. */
export function clearFavorites(): string[] {
  const previous = [...state.favoriteIds];
  if (previous.length === 0) return previous;
  setSlice('favoriteIds', []);
  return previous;
}

/** Restore one favorite at its previous position, respecting the 50-item cap. */
export function restoreFavoriteAt(id: string, index = 0): void {
  const next = insertUniqueAt(state.favoriteIds, id, index, 50);
  if (sameStringArray(next, state.favoriteIds)) return;
  setSlice('favoriteIds', next);
}

/** Restore cleared favorites by merging with newer favorites, capped at 50. */
export function restoreFavoritesSnapshot(ids: readonly string[]): void {
  const next = mergeUnique(state.favoriteIds, ids, 50);
  if (sameStringArray(next, state.favoriteIds)) return;
  setSlice('favoriteIds', next);
}

/**
 * Records a viewed vehicle id (most recent first, de-duplicated). Only the public catalog id
 * is persisted — never price, listing or VIN. The rails resolve names/covers from the catalog.
 */
export function markViewed(id: string): void {
  const clean = id.trim();
  if (!clean) return;
  if (state.recentIds[0] === clean) return;   // already the most recent: nothing changed

  const next = [clean, ...state.recentIds.filter((value) => value !== clean)].slice(0, MAX_RECENT_VIEWS);
  setSlice('recentIds', next);
}

export function clearRecentlyViewed(): void {
  setSlice('recentIds', []);
}

export function addRecentSearch(query: string): void {
  const clean = query.trim().slice(0, 120);
  if (clean.length < 2) return;

  const next = [clean, ...state.recentSearches.filter((value) => value.toLowerCase() !== clean.toLowerCase())].slice(
    0,
    MAX_RECENT_SEARCHES,
  );
  setSlice('recentSearches', next);
}

export function clearRecentSearches(): void {
  setSlice('recentSearches', []);
}

export function saveSearch(name: string, params: Record<string, string>): SavedSearch | null {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return null;

  const safeParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value.trim()) safeParams[key] = value.trim().slice(0, 120);
  }

  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `s_${Date.now()}`;
  const saved: SavedSearch = { id, name: cleanName, params: safeParams, createdAt: Date.now() };
  setSlice('savedSearches', [saved, ...state.savedSearches].slice(0, MAX_SAVED_SEARCHES));
  return saved;
}

export function removeSavedSearch(id: string): SavedSearch | null {
  const removed = state.savedSearches.find((value) => value.id === id) ?? null;
  if (!removed) return null;
  setSlice('savedSearches', state.savedSearches.filter((value) => value.id !== id));
  return removed;
}

/** Clears saved searches and returns the previous snapshot for safe undo. */
export function clearSavedSearches(): SavedSearch[] {
  const previous = [...state.savedSearches];
  if (previous.length === 0) return previous;
  setSlice('savedSearches', []);
  return previous;
}

/** Restore one saved search at its previous position, respecting the 20-item cap. */
export function restoreSavedSearchAt(saved: SavedSearch, index = 0): void {
  const clean = sanitizeSavedSearch(saved);
  if (!clean.id || !clean.name || state.savedSearches.some((value) => value.id === clean.id)) return;
  if (state.savedSearches.length >= MAX_SAVED_SEARCHES) return;
  const bounded = Math.max(0, Math.min(index, state.savedSearches.length));
  setSlice('savedSearches', [
    ...state.savedSearches.slice(0, bounded),
    clean,
    ...state.savedSearches.slice(bounded),
  ].slice(0, MAX_SAVED_SEARCHES));
}

/** Restore cleared saved searches by id, keeping newer saved searches first. */
export function restoreSavedSearchesSnapshot(items: readonly SavedSearch[]): void {
  const next = [...state.savedSearches];
  const seen = new Set(next.map((item) => item.id));
  for (const item of items) {
    if (next.length >= MAX_SAVED_SEARCHES) break;
    const clean = sanitizeSavedSearch(item);
    if (!clean.id || !clean.name || seen.has(clean.id)) continue;
    next.push(clean);
    seen.add(clean.id);
  }
  if (next.length === state.savedSearches.length) return;
  setSlice('savedSearches', next);
}

/**
 * Privacy Center reset: delete the selected discovery cookies and clear the
 * matching in-memory slices in one emit. Other slices are left untouched.
 */
export function resetDiscoverySlices(slices: readonly DiscoverySlice[]): void {
  if (slices.length === 0) return;
  const next: DiscoveryState = { ...state };
  for (const slice of slices) {
    deleteCookie(cookieNames[slice]);
    switch (slice) {
      case 'compareIds':
        next.compareIds = [];
        break;
      case 'favoriteIds':
        next.favoriteIds = [];
        break;
      case 'recentIds':
        next.recentIds = [];
        break;
      case 'recentSearches':
        next.recentSearches = [];
        break;
      case 'savedSearches':
        next.savedSearches = [];
        break;
    }
  }
  state = next;
  emit();
  // Cleared discovery data must never be resurrected by an older toast's Undo.
  invalidateToastsForDiscoverySlices(slices);
}

/** Fire-and-forget anonymous engagement event; never breaks UI; no PII/query content. */
export function trackEngagement(eventType: string, vehicleId?: string, resultCount?: number): void {
  if (typeof window === 'undefined') return;

  void (async () => {
    try {
      await api.post<void>('/api/v1/catalog/engagement', {
        eventType,
        vehicleId: vehicleId ?? null,
        resultCount: resultCount ?? null,
      });
    } catch {
      /* Engagement is best-effort; UI never depends on it. */
    }
  })();
}

export function useDiscovery(): DiscoveryState {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

export function getDiscoveryState(): DiscoveryState {
  return state;
}
