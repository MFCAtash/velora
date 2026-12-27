import { useSyncExternalStore } from 'react';
import type { OfflinePackDto, PublicArticleDto } from '../api/sdk';

/**
 * Explicit opt-in Offline Public Pack storage (ADR-035, C3).
 *
 * Only the public pack returned by `GET /api/v1/content/offline-pack` is stored, and only
 * after a user click. The payload lives in a versioned Cache Storage bucket with its own
 * `velora-offline-pack-` prefix, completely separate from the shell cache. No API response
 * is cached under `/api/` and no Web Storage or IndexedDB is touched.
 *
 * Read-only browser CacheStorage is accessed through this module so the page and tests can
 * verify expiry/version/delete without leaking private data.
 */
export const OFFLINE_PACK_CACHE_PREFIX = 'velora-offline-pack-';
export const OFFLINE_PACK_META_PATH = '/__velora_offline_pack__/meta.json';
const OFFLINE_PACK_ARTICLE_PREFIX = '/__velora_offline_pack__/article/';
const MAX_PACK_BYTES = 5 * 1024 * 1024;

export interface SavedOfflinePackMeta {
  version: string;
  locale: string;
  generatedAt: string;
  expiresAt: string;
  articleCount: number;
  sizeBytes: number;
  savedAt: string;
}

export interface SavedOfflineArticle {
  article: PublicArticleDto;
  meta: SavedOfflinePackMeta;
  expired: boolean;
}

export interface OfflinePackState {
  status: 'idle' | 'ready' | 'unsupported';
  meta: SavedOfflinePackMeta | null;
}

function cacheStorage(): CacheStorage | null {
  if (typeof caches === 'undefined') return null;
  return caches;
}

function safeVersion(version: string): string {
  return version.replace(/[^A-Za-z0-9._-]/g, '-');
}

export function offlinePackCacheName(version: string): string {
  return `${OFFLINE_PACK_CACHE_PREFIX}${safeVersion(version)}`;
}

function articlePath(locale: string, slug: string): string {
  return `${OFFLINE_PACK_ARTICLE_PREFIX}${encodeURIComponent(locale)}/${encodeURIComponent(slug)}.json`;
}

export function isPackExpired(meta: Pick<SavedOfflinePackMeta, 'expiresAt'>, now = Date.now()): boolean {
  const expires = Date.parse(meta.expiresAt);
  return Number.isNaN(expires) || expires <= now;
}

function isMeta(value: unknown): value is SavedOfflinePackMeta {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.version === 'string' &&
    typeof candidate.locale === 'string' &&
    typeof candidate.generatedAt === 'string' &&
    typeof candidate.expiresAt === 'string' &&
    typeof candidate.articleCount === 'number' &&
    typeof candidate.sizeBytes === 'number' &&
    typeof candidate.savedAt === 'string'
  );
}

async function readMetaFromCache(cache: Cache): Promise<SavedOfflinePackMeta | null> {
  try {
    const response = await cache.match(OFFLINE_PACK_META_PATH);
    if (!response) return null;
    const parsed: unknown = await response.json();
    return isMeta(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function packCacheNames(storage: CacheStorage): Promise<string[]> {
  const names = await storage.keys();
  return names.filter((name) => name.startsWith(OFFLINE_PACK_CACHE_PREFIX));
}

async function readAllMetas(storage: CacheStorage): Promise<Array<{ name: string; meta: SavedOfflinePackMeta }>> {
  const names = await packCacheNames(storage);
  const entries: Array<{ name: string; meta: SavedOfflinePackMeta }> = [];
  for (const name of names) {
    const cache = await storage.open(name);
    const meta = await readMetaFromCache(cache);
    if (meta) entries.push({ name, meta });
  }
  return entries.sort((left, right) => Date.parse(right.meta.savedAt) - Date.parse(left.meta.savedAt));
}

let state: OfflinePackState = { status: 'idle', meta: null };
let loaded = false;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function setState(next: OfflinePackState): void {
  state = next;
  emit();
}

/** Reads the current Cache Storage metadata once (and after save/delete). */
export function ensureOfflinePackLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (inFlight) return inFlight;
  const storage = cacheStorage();
  if (!storage) {
    loaded = true;
    setState({ status: 'unsupported', meta: null });
    return Promise.resolve();
  }
  inFlight = readAllMetas(storage)
    .then((entries) => {
      loaded = true;
      setState({ status: 'ready', meta: entries[0]?.meta ?? null });
    })
    .catch(() => {
      loaded = true;
      setState({ status: 'ready', meta: null });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Forces a fresh metadata read from Cache Storage. */
export function refreshOfflinePackMeta(): Promise<void> {
  loaded = false;
  inFlight = null;
  return ensureOfflinePackLoaded();
}

export function isOfflinePackSupported(): boolean {
  return cacheStorage() !== null;
}

export async function deleteSavedOfflinePack(): Promise<void> {
  const storage = cacheStorage();
  if (!storage) {
    loaded = true;
    setState({ status: 'unsupported', meta: null });
    return;
  }
  const names = await packCacheNames(storage);
  await Promise.all(names.map((name) => storage.delete(name)));
  loaded = true;
  setState({ status: 'ready', meta: null });
}

export function packSizeBytes(pack: OfflinePackDto): number {
  const serialized = JSON.stringify(pack);
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).length;
  }
  return serialized.length;
}

/** Stores an explicitly requested public pack, replacing any previous version. */
export async function saveOfflinePack(pack: OfflinePackDto): Promise<SavedOfflinePackMeta> {
  const storage = cacheStorage();
  if (!storage) throw new Error('offline.unsupported');
  const sizeBytes = packSizeBytes(pack);
  if (sizeBytes > MAX_PACK_BYTES) throw new Error('offline.tooLarge');

  const existing = await packCacheNames(storage);
  await Promise.all(existing.map((name) => storage.delete(name)));

  const now = new Date();
  const meta: SavedOfflinePackMeta = {
    version: pack.version,
    locale: pack.locale,
    generatedAt: pack.generatedAt,
    expiresAt: pack.expiresAt,
    articleCount: pack.articles.length,
    sizeBytes,
    savedAt: now.toISOString(),
  };

  const cache = await storage.open(offlinePackCacheName(pack.version));
  await cache.put(
    OFFLINE_PACK_META_PATH,
    new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }),
  );
  for (const article of pack.articles) {
    await cache.put(
      articlePath(article.locale, article.slug),
      new Response(JSON.stringify(article), { headers: { 'Content-Type': 'application/json' } }),
    );
  }

  loaded = true;
  setState({ status: 'ready', meta });
  return meta;
}

/** Reads one saved article when a non-expired opt-in pack contains it. */
export async function readSavedArticle(
  locale: string,
  slug: string,
  now = Date.now(),
): Promise<SavedOfflineArticle | null> {
  const storage = cacheStorage();
  if (!storage) return null;
  try {
    const entries = await readAllMetas(storage);
    for (const entry of entries) {
      if (isPackExpired(entry.meta, now)) continue;
      const cache = await storage.open(entry.name);
      const response = await cache.match(articlePath(locale, slug));
      if (!response) continue;
      const parsed = (await response.json()) as PublicArticleDto;
      if (!parsed || typeof parsed.slug !== 'string' || !Array.isArray(parsed.blocks)) continue;
      return { article: parsed, meta: entry.meta, expired: false };
    }
  } catch {
    return null;
  }
  return null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): OfflinePackState {
  return state;
}

// Matches the client's pre-hydration state (`idle`, no metadata read yet) so server markup and
// the first hydrated render agree; metadata is read from Cache Storage after mount.
const serverState: OfflinePackState = { status: 'idle', meta: null };

function serverSnapshot(): OfflinePackState {
  return serverState;
}

export function useOfflinePack(): OfflinePackState {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Test helper: reset the in-memory metadata mirror without touching Cache Storage. */
export function resetOfflinePackMirrorForTests(): void {
  loaded = false;
  inFlight = null;
  state = { status: 'idle', meta: null };
  emit();
}
