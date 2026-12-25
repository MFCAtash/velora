/**
 * Pure state machine for action buttons (F2 capability 14).
 *
 * States: idle -> loading -> success | error -> idle.
 * - `success` locks retry for `ACTION_SUCCESS_MS` (default 2.4s).
 * - `error` is retryable immediately and clears after `ACTION_ERROR_MS` (default 4s).
 * - A duration of `0` persists until `reset()` or a `resetKey` change.
 * - Action results: `false` or a rejected promise is an error; any other resolved
 *   value (`true`, `undefined`, ...) is a real success.
 *
 * The hook owns timers and a synchronous ref lock; this module stays pure so the
 * transitions can be tested without React or the browser.
 */
export type ActionButtonStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ActionButtonState {
  status: ActionButtonStatus;
  /** Incremented on every transition so stale async completions are ignored. */
  token: number;
}

export const ACTION_SUCCESS_MS = 2_400;
export const ACTION_ERROR_MS = 4_000;
export const ACTION_PERSIST_MS = 0;

export const initialActionButtonState: ActionButtonState = Object.freeze({
  status: 'idle',
  token: 0
});

/** Loading and success lock retry; error is intentionally retryable at once. */
export function isActionLocked(status: ActionButtonStatus): boolean {
  return status === 'loading' || status === 'success';
}

export function canStartAction(status: ActionButtonStatus): boolean {
  return !isActionLocked(status);
}

/** Resolve contract: only an explicit `false` (or a rejection) is an error. */
export function isActionSuccess(result: unknown): boolean {
  return result !== false;
}

/** Start a run from idle or error; a locked state ignores the request. */
export function startAction(state: ActionButtonState): ActionButtonState {
  if (isActionLocked(state.status)) return state;
  return { status: 'loading', token: state.token + 1 };
}

/** Settle a loading run only when its token still matches the current run. */
export function settleAction(
  state: ActionButtonState,
  token: number,
  ok: boolean
): ActionButtonState {
  if (state.status !== 'loading' || state.token !== token) return state;
  return { status: ok ? 'success' : 'error', token: state.token + 1 };
}

/** Auto-return from success/error to idle only for the matching settled token. */
export function expireAction(
  state: ActionButtonState,
  token: number,
  expected: 'success' | 'error'
): ActionButtonState {
  if (state.status !== expected || state.token !== token) return state;
  return { status: 'idle', token: state.token + 1 };
}

/** Explicit reset (or resetKey change) invalidates any in-flight completion. */
export function resetAction(state: ActionButtonState): ActionButtonState {
  if (state.status === 'idle') return state;
  return { status: 'idle', token: state.token + 1 };
}

function normalizeDuration(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, value);
}

/** Lifetime of a success/error state; `0` means persist until reset/resetKey. */
export function actionFeedbackDuration(
  status: ActionButtonStatus,
  successMs: number | undefined = ACTION_SUCCESS_MS,
  errorMs: number | undefined = ACTION_ERROR_MS
): number {
  if (status === 'success') return normalizeDuration(successMs, ACTION_SUCCESS_MS);
  if (status === 'error') return normalizeDuration(errorMs, ACTION_ERROR_MS);
  return 0;
}
