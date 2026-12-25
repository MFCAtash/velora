import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACTION_ERROR_MS,
  ACTION_SUCCESS_MS,
  actionFeedbackDuration,
  expireAction,
  initialActionButtonState,
  isActionLocked,
  isActionSuccess,
  resetAction,
  settleAction,
  startAction,
  type ActionButtonState,
  type ActionButtonStatus
} from '../../experience/actionButtonState';

export interface UseActionButtonOptions {
  /** Success lifetime in ms; `0` persists until reset() or resetKey changes. */
  successMs?: number;
  /** Error lifetime in ms; `0` persists until reset() or resetKey changes. */
  errorMs?: number;
  /** Changing this value resets the state and invalidates in-flight work. */
  resetKey?: string | number | boolean | null;
}

export interface ActionButtonController {
  status: ActionButtonStatus;
  loading: boolean;
  success: boolean;
  error: boolean;
  /** True while loading or showing success; the run lock is also synchronous via a ref. */
  locked: boolean;
  /** Runs an action unless locked. Returns true only for a settled real success. */
  run: (action: () => unknown | Promise<unknown>) => Promise<boolean>;
  reset: () => void;
}

/**
 * Shared action-button state machine. A synchronous ref lock prevents double
 * submission within the same tick (before React commits the loading state),
 * timers are cleaned on unmount and stale completions are dropped by token.
 */
export function useActionButton(options: UseActionButtonOptions = {}): ActionButtonController {
  const { successMs = ACTION_SUCCESS_MS, errorMs = ACTION_ERROR_MS, resetKey } = options;
  const [state, setState] = useState<ActionButtonState>(initialActionButtonState);
  const stateRef = useRef<ActionButtonState>(initialActionButtonState);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const previousResetKey = useRef(resetKey);

  const apply = useCallback((next: ActionButtonState) => {
    stateRef.current = next;
    if (mountedRef.current) setState(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current === null) return;
    if (typeof window !== 'undefined') window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const scheduleExpiry = useCallback(
    (status: 'success' | 'error', token: number, duration: number) => {
      clearTimer();
      if (duration <= 0 || typeof window === 'undefined') return;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const current = stateRef.current;
        const next = expireAction(current, token, status);
        if (next !== current) apply(next);
      }, duration);
    },
    [apply, clearTimer]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
      // Invalidate any in-flight completion after unmount.
      stateRef.current = resetAction(stateRef.current);
    };
  }, [clearTimer]);

  useEffect(() => {
    if (previousResetKey.current === resetKey) return;
    previousResetKey.current = resetKey;
    clearTimer();
    const current = stateRef.current;
    const next = resetAction(current);
    if (next !== current) apply(next);
  }, [apply, clearTimer, resetKey]);

  const reset = useCallback(() => {
    clearTimer();
    const current = stateRef.current;
    const next = resetAction(current);
    if (next !== current) apply(next);
  }, [apply, clearTimer]);

  const run = useCallback(
    async (action: () => unknown | Promise<unknown>): Promise<boolean> => {
      if (isActionLocked(stateRef.current.status)) return false;
      const started = startAction(stateRef.current);
      clearTimer();
      apply(started);
      const token = started.token;

      let ok = false;
      try {
        const result = await action();
        ok = isActionSuccess(result);
      } catch {
        ok = false;
      }

      if (!mountedRef.current) return false;
      const current = stateRef.current;
      const settled = settleAction(current, token, ok);
      if (settled === current) return false;
      apply(settled);
      const status = ok ? 'success' : 'error';
      scheduleExpiry(
        status,
        settled.token,
        actionFeedbackDuration(status, successMs, errorMs)
      );
      return ok;
    },
    [apply, clearTimer, errorMs, scheduleExpiry, successMs]
  );

  const status = state.status;
  return {
    status,
    loading: status === 'loading',
    success: status === 'success',
    error: status === 'error',
    locked: isActionLocked(status),
    run,
    reset
  };
}
