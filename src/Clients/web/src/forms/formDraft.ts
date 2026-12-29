/**
 * Shared secure form-draft foundation (F2 capability 107).
 *
 * Drafts are versioned, owner-scoped envelopes with a hard TTL (24h by default).
 * - Cookie storage is only for non-sensitive, allowlisted fields; the caller
 *   supplies a sensitive-content guard and oversized envelopes are rejected.
 * - Memory storage is for PII-bearing forms (e.g. purchase requests) so that
 *   personal data is never written to a cookie or any web storage.
 * - Authenticated forms use the async `ServerDraftTransport` backed by the
 *   owner-scoped Platform drafts API (24h server TTL, strong ETag/If-Match).
 *   The local cookie/memory store is only the offline fallback and the
 *   guest/memory scope, so a successful server save never leaves a duplicate
 *   local copy behind.
 * - No browser storage APIs are used beyond first-party cookies and in-memory maps.
 */

export const DRAFT_VERSION = 1;
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export const DRAFT_DEBOUNCE_MS = 500;
export const DRAFT_COOKIE_MAX_LENGTH = 3600;
export const DRAFT_MEMORY_MAX_LENGTH = 20_000;
export const DRAFT_OWNER_GUEST = 'guest';

export const ALERT_RULE_DRAFT_KEY = 'alert-rule';
export const ALERT_RULE_DRAFT_COOKIE = 'velora_draft_alert_rule';
export const PURCHASE_REQUEST_DRAFT_KEY = 'purchase-request';
export const SELLER_DRAFT_KEY = 'seller-submission';
export const ADMIN_CONTENT_DRAFT_KEY = 'admin-content-article';

/** Every server-backed form draft; Privacy Center clears all of them together. */
export const SERVER_DRAFT_KEYS = [
  ALERT_RULE_DRAFT_KEY,
  PURCHASE_REQUEST_DRAFT_KEY,
  SELLER_DRAFT_KEY,
  ADMIN_CONTENT_DRAFT_KEY
] as const;

export interface DraftEnvelope<T> {
  version: number;
  key: string;
  owner: string;
  updatedAt: number;
  expiresAt: number;
  data: T;
}

export interface DraftExpectation {
  key: string;
  owner: string;
  version: number;
  now: number;
}

export type DraftLoadOutcome<T> =
  | { status: 'found'; data: T; updatedAt: number; expiresAt: number }
  | { status: 'none' }
  | { status: 'expired' }
  | { status: 'invalid' }
  | { status: 'versionMismatch' }
  | { status: 'ownerMismatch' };

export interface DraftStore {
  load<T>(expected: DraftExpectation): DraftLoadOutcome<T>;
  save<T>(envelope: DraftEnvelope<T>): boolean;
  clear(target: { key: string; owner: string }): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isDraftEnvelope(value: unknown): value is DraftEnvelope<unknown> {
  if (!isRecord(value)) return false;
  return (
    typeof value.version === 'number' &&
    Number.isFinite(value.version) &&
    typeof value.key === 'string' &&
    typeof value.owner === 'string' &&
    typeof value.updatedAt === 'number' &&
    Number.isFinite(value.updatedAt) &&
    typeof value.expiresAt === 'number' &&
    Number.isFinite(value.expiresAt) &&
    'data' in value
  );
}

export function serializeDraftEnvelope<T>(envelope: DraftEnvelope<T>): string {
  return encodeURIComponent(JSON.stringify(envelope));
}

export function parseDraftEnvelope<T>(
  raw: string,
  expected: DraftExpectation
): DraftLoadOutcome<T> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeURIComponent(raw));
  } catch {
    return { status: 'invalid' };
  }
  if (!isDraftEnvelope(parsed)) return { status: 'invalid' };
  if (parsed.key !== expected.key) return { status: 'invalid' };
  if (parsed.version !== expected.version) return { status: 'versionMismatch' };
  if (parsed.owner !== expected.owner) return { status: 'ownerMismatch' };
  if (expected.now >= parsed.expiresAt) return { status: 'expired' };
  if (parsed.updatedAt > expected.now + 5 * 60 * 1000) return { status: 'invalid' };
  return {
    status: 'found',
    data: parsed.data as T,
    updatedAt: parsed.updatedAt,
    expiresAt: parsed.expiresAt
  };
}

/**
 * Keeps only allowlisted fields with the same primitive type as the form template.
 * Rejects wrong types, unknown/extra fields and oversized strings from a restored draft.
 */
export function sanitizeDraftData<T extends Record<string, unknown>>(
  template: T,
  raw: unknown,
  fields: readonly (keyof T & string)[]
): Partial<T> | null {
  if (!isRecord(raw)) return null;
  const output: Record<string, unknown> = {};
  for (const field of fields) {
    const expected = template[field];
    const value = raw[field];
    if (typeof expected === 'string') {
      if (typeof value !== 'string' || value.length > 4000) return null;
      output[field] = value;
    } else if (typeof expected === 'boolean') {
      if (typeof value !== 'boolean') return null;
      output[field] = value;
    } else {
      return null;
    }
  }
  return output as Partial<T>;
}

export function pickDraftFields<T extends Record<string, unknown>>(
  values: T,
  fields: readonly (keyof T & string)[]
): Partial<T> {
  const output: Record<string, unknown> = {};
  for (const field of fields) {
    output[field] = values[field];
  }
  return output as Partial<T>;
}

export function sameDraftFields<T extends Record<string, unknown>>(
  a: T,
  b: T,
  fields: readonly (keyof T & string)[]
): boolean {
  for (const field of fields) {
    if (a[field] !== b[field]) return false;
  }
  return true;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return trimmed.slice(prefix.length);
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

/** Cookie-backed draft store for non-sensitive allowlisted fields only. */
export function createCookieDraftStore(cookieName: string): DraftStore {
  return {
    load<T>(expected: DraftExpectation): DraftLoadOutcome<T> {
      const raw = readCookie(cookieName);
      if (raw === null || raw === '') return { status: 'none' };
      const outcome = parseDraftEnvelope<T>(raw, expected);
      // Expired, malformed or stale-version drafts are removed on read. A draft
      // owned by another user is left untouched (never restored, never leaked,
      // and not cleared on that other user's behalf).
      if (
        outcome.status === 'expired' ||
        outcome.status === 'invalid' ||
        outcome.status === 'versionMismatch'
      ) {
        deleteCookie(cookieName);
      }
      return outcome;
    },
    save<T>(envelope: DraftEnvelope<T>): boolean {
      const encoded = serializeDraftEnvelope(envelope);
      if (encoded.length > DRAFT_COOKIE_MAX_LENGTH) return false;
      const remainingMs = envelope.expiresAt - Date.now();
      if (remainingMs <= 0) {
        deleteCookie(cookieName);
        return false;
      }
      writeCookie(cookieName, encoded, Math.ceil(remainingMs / 1000));
      return true;
    },
    clear(target: { key: string; owner: string }): void {
      const raw = readCookie(cookieName);
      if (raw !== null && raw !== '') {
        try {
          const parsed: unknown = JSON.parse(decodeURIComponent(raw));
          // Never clear another owner's draft (e.g. an empty form resetting on
          // load must not delete the previous user's cookie).
          if (
            isDraftEnvelope(parsed) &&
            parsed.key === target.key &&
            parsed.owner !== target.owner
          ) {
            return;
          }
        } catch {
          // Malformed cookies are safe to remove.
        }
      }
      deleteCookie(cookieName);
    }
  };
}

const sharedMemoryDrafts = new Map<string, string>();

function memoryKey(key: string, owner: string): string {
  return `${key}::${owner}`;
}

/** Memory-backed draft store (PII forms; never persists across reloads). */
export function createMemoryDraftStore(backing: Map<string, string> = new Map()): DraftStore {
  return {
    load<T>(expected: DraftExpectation): DraftLoadOutcome<T> {
      const storageKey = memoryKey(expected.key, expected.owner);
      const raw = backing.get(storageKey);
      if (raw === undefined) return { status: 'none' };
      const outcome = parseDraftEnvelope<T>(raw, expected);
      if (outcome.status !== 'found') backing.delete(storageKey);
      return outcome;
    },
    save<T>(envelope: DraftEnvelope<T>): boolean {
      const encoded = serializeDraftEnvelope(envelope);
      if (encoded.length > DRAFT_MEMORY_MAX_LENGTH) return false;
      if (envelope.expiresAt <= Date.now()) {
        backing.delete(memoryKey(envelope.key, envelope.owner));
        return false;
      }
      backing.set(memoryKey(envelope.key, envelope.owner), encoded);
      return true;
    },
    clear(target: { key: string; owner: string }): void {
      backing.delete(memoryKey(target.key, target.owner));
    }
  };
}

export const memoryDraftStore: DraftStore = createMemoryDraftStore(sharedMemoryDrafts);

export const alertRuleDraftStore: DraftStore = createCookieDraftStore(ALERT_RULE_DRAFT_COOKIE);

/** Clears in-memory drafts (called by Privacy Center category reset / tests). */
export function resetDraftPreferences(): void {
  sharedMemoryDrafts.clear();
}

/** Async server transport contract for authenticated server drafts. */
export interface ServerDraftTransport<T> {
  load(input: {
    key: string;
    owner: string;
    version: number;
  }): Promise<
    | { status: 'found'; data: T; updatedAt: number }
    | { status: 'none' }
    | { status: 'error' }
  >;
  save(input: DraftEnvelope<T>): Promise<boolean>;
  clear(input: { key: string; owner: string }): Promise<void>;
}
