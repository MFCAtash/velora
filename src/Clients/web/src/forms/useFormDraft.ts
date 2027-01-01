import { useCallback, useEffect, useRef, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import {
  DRAFT_DEBOUNCE_MS,
  DRAFT_TTL_MS,
  DRAFT_VERSION,
  pickDraftFields,
  sameDraftFields,
  sanitizeDraftData,
  type DraftEnvelope,
  type DraftStore,
  type ServerDraftTransport
} from './formDraft';

export type DraftStatus = 'idle' | 'saving' | 'saved' | 'restored' | 'blocked' | 'error';

export interface UseFormDraftOptions<T extends Record<string, unknown>> {
  draftKey: string;
  /** Authenticated user id or `guest`; drafts are never shared across owners. */
  owner: string;
  version?: number;
  ttlMs?: number;
  /** Allowlisted form fields; nothing outside this list is stored or restored. */
  fields: readonly (keyof T & string)[];
  /**
   * Optional full-value sanitizer for nested form state (e.g. the editorial article
   * editor). When provided it replaces the flat `sanitizeDraftData` allowlist and must
   * return the complete sanitized value or `null` to reject the draft.
   */
  sanitize?: (raw: unknown) => T | null;
  /** Opaque session identifier; include it to force a fresh load on each editor open. */
  scope?: string;
  values: T;
  /** Must be referentially stable (module-level constant). */
  initialValues: T;
  /** Applies restored/reset values to the form state. */
  onRestore: (values: T) => void;
  store: DraftStore;
  /** Optional authenticated server persistence (Platform drafts API, owner-scoped with ETag). */
  transport?: ServerDraftTransport<T>;
  enabled?: boolean;
  debounceMs?: number;
  /** Blocks persistence when values contain card numbers, secrets or prohibited data. */
  hasSensitiveContent?: (values: T) => boolean;
}

export interface FormDraftController {
  status: DraftStatus;
  savedAt: number | null;
  messageKey: MessageKey | null;
  /** Persists the current values immediately (e.g. before a submit attempt). */
  flush: () => Promise<boolean>;
  /** Clears the stored draft without touching the current values (after submit/cancel). */
  clear: () => void;
  /** Clears the stored draft and resets the form to `initialValues`. */
  discard: () => void;
}

const statusMessageKeys: Record<DraftStatus, MessageKey | null> = {
  idle: null,
  saving: 'form.draft.saving',
  saved: 'form.draft.saved',
  restored: 'form.draft.restored',
  blocked: 'form.draft.blocked',
  error: 'form.draft.saveFailed'
};

function valuesSignature<T extends Record<string, unknown>>(
  values: T,
  fields: readonly (keyof T & string)[]
): string {
  return JSON.stringify(pickDraftFields(values, fields));
}

/**
 * Form draft controller. Loads once per owner/key, auto-restores a valid draft,
 * saves with a debounce, blocks sensitive content before persistence, and keeps
 * the draft on submit failure so it can be restored after a reload or SPA return.
 */
export function useFormDraft<T extends Record<string, unknown>>(
  options: UseFormDraftOptions<T>
): FormDraftController {
  const {
    draftKey,
    owner,
    version = DRAFT_VERSION,
    ttlMs = DRAFT_TTL_MS,
    fields,
    sanitize,
    scope,
    values,
    initialValues,
    onRestore,
    store,
    transport,
    enabled = true,
    debounceMs = DRAFT_DEBOUNCE_MS,
    hasSensitiveContent
  } = options;

  const [status, setStatus] = useState<DraftStatus>('idle');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const token = `${draftKey}:${owner}:${version}:${scope ?? ''}`;
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loaded = enabled && loadedFor === token;

  const onRestoreRef = useRef(onRestore);
  const mountedRef = useRef(true);
  const lastSignatureRef = useRef<string | null>(null);
  const previousTokenRef = useRef<string | null>(null);
  const valuesRef = useRef(values);
  const pendingRef = useRef(false);
  const latestPersistRef = useRef<() => Promise<boolean>>(() => Promise.resolve(false));

  useEffect(() => {
    onRestoreRef.current = onRestore;
  }, [onRestore]);

  useEffect(() => {
    valuesRef.current = values;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Load/restore when the owner, key or version changes.
  useEffect(() => {
    if (!enabled) {
      previousTokenRef.current = null;
      return undefined;
    }
    let cancelled = false;

    // Never carry one owner's in-progress values into another owner's session.
    const previous = previousTokenRef.current;
    previousTokenRef.current = token;
    if (previous !== token && !sameDraftFields(valuesRef.current, initialValues, fields)) {
      onRestoreRef.current(initialValues);
    }

    lastSignatureRef.current = null;

    const applyFound = (data: unknown, updatedAt: number): 'applied' | 'unchanged' | 'rejected' => {
      let next: T;
      if (sanitize) {
        const restored = sanitize(data);
        if (!restored) return 'rejected';
        next = restored;
      } else {
        const sanitized = sanitizeDraftData(initialValues, data, fields);
        if (!sanitized) return 'rejected';
        next = { ...initialValues, ...sanitized } as T;
      }
      if (sameDraftFields(next, initialValues, fields)) return 'unchanged';
      lastSignatureRef.current = valuesSignature(next, fields);
      onRestoreRef.current(next);
      setSavedAt(updatedAt);
      setStatus('restored');
      return 'applied';
    };

    // A stored draft that belongs to another scope (for example another article's editor
    // session) is rejected by the sanitizer. Preserve it instead of treating the empty
    // current form as an explicit clear, which would delete the other session's draft.
    const preserveRejectedDraft = (): void => {
      lastSignatureRef.current = valuesSignature(valuesRef.current, fields);
    };

    const load = (): void => {
      if (cancelled) return;
      setStatus('idle');
      setSavedAt(null);
      setErrorKey(null);

      const loadLocalFallback = (): { found: boolean; rejected: boolean } => {
        const outcome = store.load<unknown>({ key: draftKey, owner, version, now: Date.now() });
        if (outcome.status === 'found') {
          const applied = applyFound(outcome.data, outcome.updatedAt);
          if (applied === 'rejected') return { found: false, rejected: true };
          return { found: true, rejected: false };
        }
        return { found: false, rejected: false };
      };

      if (transport) {
        void transport
          .load({ key: draftKey, owner, version })
          .then((result) => {
            if (cancelled) return;
            let rejected = false;
            if (result.status === 'found') {
              const applied = applyFound(result.data, result.updatedAt);
              if (applied === 'rejected') {
                rejected = true;
              } else {
                // Server draft is authoritative once loaded; drop any stale local backup.
                store.clear({ key: draftKey, owner });
              }
            } else {
              const local = loadLocalFallback();
              rejected = local.rejected;
              if (!local.found && result.status === 'error') {
                setErrorKey('form.draft.loadFailed');
                setStatus('error');
              }
            }
            if (rejected) preserveRejectedDraft();
            setLoadedFor(token);
          })
          .catch(() => {
            if (cancelled) return;
            const local = loadLocalFallback();
            if (!local.found) {
              setErrorKey('form.draft.loadFailed');
              setStatus('error');
            }
            if (local.rejected) preserveRejectedDraft();
            setLoadedFor(token);
          });
        return;
      }

      const local = loadLocalFallback();
      if (local.rejected) preserveRejectedDraft();
      setLoadedFor(token);
    };

    // Defer to a microtask so the effect itself only subscribes; state updates
    // happen in the async callback instead of synchronously during the effect.
    void Promise.resolve().then(load);
    return () => {
      cancelled = true;
    };
  }, [draftKey, owner, version, store, transport, enabled, initialValues, fields, sanitize, token]);

  const signature = valuesSignature(values, fields);

  const persist = useCallback(async (): Promise<boolean> => {
    if (!enabled || !loaded) return false;
    // Nothing changed since the last load/save (or since a draft belonging to another
    // editor scope was rejected). In particular, a flushed close must not treat that
    // other scope's draft as an explicit clear of the current empty form.
    if (signature === lastSignatureRef.current) return true;
    if (sameDraftFields(values, initialValues, fields)) {
      lastSignatureRef.current = signature;
      if (transport) void transport.clear({ key: draftKey, owner });
      store.clear({ key: draftKey, owner });
      if (mountedRef.current) {
        setSavedAt(null);
        setErrorKey(null);
        setStatus('idle');
      }
      return true;
    }

    if (hasSensitiveContent?.(values)) {
      lastSignatureRef.current = signature;
      if (transport) void transport.clear({ key: draftKey, owner });
      store.clear({ key: draftKey, owner });
      if (mountedRef.current) {
        setSavedAt(null);
        setErrorKey(null);
        setStatus('blocked');
      }
      return false;
    }

    const now = Date.now();
    const envelope: DraftEnvelope<Partial<T>> = {
      version,
      key: draftKey,
      owner,
      updatedAt: now,
      expiresAt: now + ttlMs,
      data: pickDraftFields(values, fields)
    };
    if (mountedRef.current) {
      setErrorKey(null);
      setStatus('saving');
    }
    let ok = false;
    if (transport) {
      try {
        ok = await transport.save(envelope as DraftEnvelope<T>);
      } catch {
        ok = false;
      }
      if (ok) {
        // The server copy is now canonical; never keep a duplicate local backup.
        store.clear({ key: draftKey, owner });
      } else {
        // Offline/resilient fallback: keep an allowlisted local backup (non-sensitive cookie
        // or memory store for PII forms) so the user does not lose in-progress input.
        ok = store.save(envelope);
      }
    } else {
      ok = store.save(envelope);
    }
    if (!mountedRef.current) return ok;
    lastSignatureRef.current = signature;
    if (ok) {
      setSavedAt(now);
      setStatus('saved');
    } else {
      setErrorKey('form.draft.saveFailed');
      setStatus('error');
    }
    return ok;
  }, [
    enabled,
    loaded,
    values,
    initialValues,
    fields,
    signature,
    hasSensitiveContent,
    transport,
    store,
    draftKey,
    owner,
    version,
    ttlMs
  ]);

  useEffect(() => {
    latestPersistRef.current = persist;
  }, [persist]);

  // Flush a pending debounced draft on unmount so navigating away right after
  // typing does not lose the last change.
  useEffect(
    () => () => {
      if (!pendingRef.current) return;
      pendingRef.current = false;
      void latestPersistRef.current();
    },
    []
  );

  // Debounced autosave; empty forms and sensitive content clear the stored draft.
  useEffect(() => {
    if (!loaded || !enabled) {
      pendingRef.current = false;
      return undefined;
    }
    if (signature === lastSignatureRef.current) {
      pendingRef.current = false;
      return undefined;
    }

    if (sameDraftFields(values, initialValues, fields) || hasSensitiveContent?.(values)) {
      const blocked = !sameDraftFields(values, initialValues, fields);
      pendingRef.current = false;
      lastSignatureRef.current = signature;
      if (transport) void transport.clear({ key: draftKey, owner });
      store.clear({ key: draftKey, owner });
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (cancelled || !mountedRef.current) return;
        setStatus(blocked ? 'blocked' : 'idle');
        setSavedAt(null);
        setErrorKey(null);
      });
      return () => {
        cancelled = true;
      };
    }

    if (debounceMs <= 0) {
      pendingRef.current = false;
      void Promise.resolve().then(() => {
        void persist();
      });
      return undefined;
    }
    pendingRef.current = true;
    const timer = window.setTimeout(() => {
      pendingRef.current = false;
      void persist();
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [
    loaded,
    enabled,
    signature,
    values,
    initialValues,
    fields,
    hasSensitiveContent,
    transport,
    store,
    draftKey,
    owner,
    debounceMs,
    persist
  ]);

  const clear = useCallback(() => {
    pendingRef.current = false;
    lastSignatureRef.current = signature;
    if (transport) void transport.clear({ key: draftKey, owner });
    store.clear({ key: draftKey, owner });
    setStatus('idle');
    setSavedAt(null);
    setErrorKey(null);
  }, [signature, transport, store, draftKey, owner]);

  const discard = useCallback(() => {
    clear();
    onRestoreRef.current(initialValues);
  }, [clear, initialValues]);

  const messageKey =
    status === 'error' ? (errorKey ?? 'form.draft.saveFailed') : statusMessageKeys[status];

  return { status, savedAt, messageKey, flush: persist, clear, discard };
}
