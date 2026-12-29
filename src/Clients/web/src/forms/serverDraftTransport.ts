import { ApiError, type ApiClient, type FormDraftDto } from '../api/sdk';
import { SERVER_DRAFT_KEYS, type DraftEnvelope, type ServerDraftTransport } from './formDraft';

type DraftApi = Pick<ApiClient, 'getDraft' | 'saveDraft' | 'deleteDraft'>;

export interface ClearServerDraftsResult {
  ok: boolean;
  failedKeys: string[];
}

/**
 * Clears every server-backed form draft for the signed-in owner (used by the
 * Privacy Center drafts category and "clear all"). Deletions run in parallel and
 * a single failure is reported instead of claiming the drafts were cleared.
 */
export async function clearServerDrafts(
  client: Pick<ApiClient, 'deleteDraft'>,
  keys: readonly string[] = SERVER_DRAFT_KEYS,
): Promise<ClearServerDraftsResult> {
  const settled = await Promise.allSettled(keys.map((key) => client.deleteDraft(key)));
  const failedKeys: string[] = [];
  settled.forEach((result, index) => {
    if (result.status === 'rejected') failedKeys.push(keys[index]!);
  });
  return { ok: failedKeys.length === 0, failedKeys };
}

function parseServerTime(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Date.now();
}

/**
 * Authenticated server draft transport (Wave 1.2).
 *
 * Server drafts are owner-scoped by the session, bounded by a 24h server TTL and guarded by
 * strong ETags (If-Match). The ETag cache lives only in closure memory, never in web storage.
 * A 412 conflict or network failure reports `false`/`error` so the form keeps its local values
 * and never silently overwrites another session's draft.
 */
export function createServerDraftTransport<T extends Record<string, unknown>>(
  client: DraftApi,
): ServerDraftTransport<T> {
  const etags = new Map<string, string>();

  return {
    async load(input: { key: string; owner: string; version: number }) {
      try {
        const response = await client.getDraft(input.key);
        const draft = response.data;
        if (draft.schemaVersion !== input.version) {
          return { status: 'error' as const };
        }
        const etag = response.headers.get('etag');
        if (etag) etags.set(input.key, etag);
        else etags.delete(input.key);
        if (typeof draft.data !== 'object' || draft.data === null || Array.isArray(draft.data)) {
          return { status: 'error' as const };
        }
        return {
          status: 'found' as const,
          data: { ...(draft.data as Record<string, unknown>) } as T,
          updatedAt: parseServerTime(draft.updatedAt),
        };
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          etags.delete(input.key);
          return { status: 'none' as const };
        }
        return { status: 'error' as const };
      }
    },

    async save(envelope: DraftEnvelope<T>): Promise<boolean> {
      try {
        const ifMatch = etags.get(envelope.key);
        const response = await client.saveDraft(
          envelope.key,
          { schemaVersion: envelope.version, data: envelope.data },
          ifMatch,
        );
        const nextEtag = response.headers.get('etag');
        if (nextEtag) etags.set(envelope.key, nextEtag);
        return true;
      } catch (error) {
        if (error instanceof ApiError && (error.status === 412 || error.status === 409 || error.status === 428)) {
          // Stale concurrency token: drop it so the next explicit load can re-sync.
          etags.delete(envelope.key);
        }
        return false;
      }
    },

    async clear(input: { key: string; owner: string }): Promise<void> {
      try {
        await client.deleteDraft(input.key);
      } catch {
        // Clearing is best-effort; the server TTL removes abandoned drafts anyway.
      } finally {
        etags.delete(input.key);
      }
    },
  };
}

export type { FormDraftDto };
