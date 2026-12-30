import { useSyncExternalStore } from 'react';
import { api } from '../api/sdk';

/**
 * Public feature-flag store (P1). The server owns the code-owned allowlist and evaluates
 * rollout/roles per caller; the browser only mirrors the boolean snapshot. There is no Web
 * Storage persistence: the cached snapshot lives in memory with the same short TTL as the
 * `Cache-Control: private, max-age=15` response. Missing/failed responses fail closed (off).
 */
export const PUBLIC_FLAG_KEYS = [
  'decision.compare',
  'decision.tco',
  'decision.evidence',
  'decision.market-pulse',
  'content.reading',
  'content.offline-pack',
  'content.articles'
] as const;

export type PublicFlagKey = (typeof PUBLIC_FLAG_KEYS)[number];

export type PublicFlagMap = Record<PublicFlagKey, boolean>;

export interface FeatureFlagsState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  flags: PublicFlagMap;
  /** Epoch ms of the last successful response; 0 means nothing has loaded yet. */
  fetchedAt: number;
}

const FLAG_TTL_MS = 15_000;

const allowlist: ReadonlySet<string> = new Set(PUBLIC_FLAG_KEYS);

function emptyFlags(): PublicFlagMap {
  return {
    'decision.compare': false,
    'decision.tco': false,
    'decision.evidence': false,
    'decision.market-pulse': false,
    'content.reading': false,
    'content.offline-pack': false,
    'content.articles': false
  };
}

function idleState(): FeatureFlagsState {
  return { status: 'idle', flags: emptyFlags(), fetchedAt: 0 };
}

let state: FeatureFlagsState = idleState();
let serverSnapshotState: FeatureFlagsState = idleState();
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function setState(next: FeatureFlagsState): void {
  state = next;
  emit();
}

function sanitizeFlags(payload: unknown): PublicFlagMap {
  const flags = emptyFlags();
  if (!payload || typeof payload !== 'object') return flags;
  const record = payload as Record<string, unknown>;
  for (const key of PUBLIC_FLAG_KEYS) {
    if (allowlist.has(key) && record[key] === true) flags[key] = true;
  }
  return flags;
}

/**
 * Seeds the in-memory store from the SSG payload so the first hydrated render matches the
 * prerendered markup (including the feature-gated content pages and header nav). The seed is
 * deliberately marked stale (`fetchedAt: 0`), so `FeatureFlagsBoot` revalidates it against
 * the live endpoint right after hydration; a failed revalidation still fails closed.
 */
export function seedFeatureFlagsFromServer(flags: unknown): void {
  if (!flags || typeof flags !== 'object') return;
  const seeded: FeatureFlagsState = { status: 'ready', flags: sanitizeFlags(flags), fetchedAt: 0 };
  state = seeded;
  serverSnapshotState = seeded;
}

/**
 * SSR only: sets the snapshot `useSyncExternalStore` reads while rendering a route on the
 * server. Each render calls this with the flags included in that route's hydration payload.
 */
export function setServerFeatureFlagsSnapshot(flags: unknown): void {
  serverSnapshotState =
    flags && typeof flags === 'object'
      ? { status: 'ready', flags: sanitizeFlags(flags), fetchedAt: 0 }
      : idleState();
}

/** Loads flags if never loaded or the short in-memory TTL has elapsed. */
export function ensureFeatureFlags(): Promise<void> {
  if (inFlight) return inFlight;
  if (state.status === 'ready' && Date.now() - state.fetchedAt < FLAG_TTL_MS) {
    return Promise.resolve();
  }
  // Keep an existing snapshot on screen while revalidating (stale-while-revalidate) so a
  // runtime recheck never replaces prerendered content with a loading placeholder (CLS).
  if (state.status !== 'ready') setState({ ...state, status: 'loading' });
  inFlight = api
    .getPublicFeatureFlags()
    .then((payload) => {
      const flags = sanitizeFlags(payload?.flags);
      setState({ status: 'ready', flags, fetchedAt: Date.now() });
    })
    .catch(() => {
      // Fail closed: an unavailable flag service never enables a gated capability.
      setState({ status: 'error', flags: emptyFlags(), fetchedAt: 0 });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Forces a fresh check (kill switch / post-admin-update). */
export function refreshFeatureFlags(): Promise<void> {
  inFlight = null;
  setState({ ...state, status: 'loading', fetchedAt: 0 });
  return ensureFeatureFlags();
}

/** Drops the cached snapshot so the next read/visit asks the server again. */
export function invalidateFeatureFlags(): void {
  inFlight = null;
  serverSnapshotState = idleState();
  setState(idleState());
}

/** Test-only reset; no persistence is involved. */
export function resetFeatureFlagsForTests(): void {
  invalidateFeatureFlags();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): FeatureFlagsState {
  return state;
}

function serverSnapshot(): FeatureFlagsState {
  return serverSnapshotState;
}

export function useFeatureFlags(): FeatureFlagsState {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

export function useFeatureFlag(key: PublicFlagKey): boolean {
  return useFeatureFlags().flags[key] === true;
}

/** Whether a flag has been evaluated at least once (success or fail-closed error). */
export function isFlagSettled(stateValue: FeatureFlagsState): boolean {
  return stateValue.status === 'ready' || stateValue.status === 'error';
}
