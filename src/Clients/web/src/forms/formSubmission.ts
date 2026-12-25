import { createIdempotencyKey } from '../api/sdk';

/**
 * Keeps one idempotency key for a stable payload signature. Retrying an
 * identical payload (e.g. after a network loss or a 5xx) reuses the key, while
 * editing any field produces a new signature and therefore a new key so a
 * previously stored 4xx response cannot turn into a 409 conflict (ADR-022).
 */
export interface SubmissionKeyRef {
  current: { signature: string; key: string } | null;
}

export function stableIdempotencyKey(ref: SubmissionKeyRef, signature: string): string {
  if (ref.current && ref.current.signature === signature) {
    return ref.current.key;
  }
  const key = createIdempotencyKey();
  ref.current = { signature, key };
  return key;
}

/** Clears the key after a settled submission so the next one gets a fresh key. */
export function clearSubmissionKey(ref: SubmissionKeyRef): void {
  ref.current = null;
}
