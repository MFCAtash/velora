import { useSyncExternalStore } from 'react';
import type { MessageKey } from '../i18n/messages';
import {
  canAttachUndo,
  emptyToastQueues,
  enqueueToast,
  removeToast,
  removeToastsByScopes,
  type ToastItem,
  type ToastQueues,
  type ToastScope,
  type ToastTone
} from './toastPolicy';

/**
 * External toast store (memory only, no persistence). Toasts are capped at
 * three visible items with a FIFO queue for overflow. Undo closures live only
 * on their toast, so closing or expiring a toast permanently discards its undo.
 */
export interface ToastInput {
  messageKey: MessageKey;
  variables?: Record<string, string | number>;
  tone?: ToastTone;
  scope?: ToastScope;
  undo?: () => void | Promise<void>;
}

let state: ToastQueues = emptyToastQueues;
let sequence = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ToastQueues {
  return state;
}

function getServerSnapshot(): ToastQueues {
  return emptyToastQueues;
}

function nextToastId(): string {
  sequence += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `toast_${crypto.randomUUID()}`;
  }
  return `toast_${Date.now()}_${sequence}`;
}

/** Add a toast; returns its id. Undo is attached only for allowlisted scopes. */
export function showToast(input: ToastInput): string {
  const id = nextToastId();
  const undo = input.undo && canAttachUndo(input.scope) ? input.undo : undefined;
  const toast: ToastItem = {
    id,
    messageKey: input.messageKey,
    variables: input.variables,
    tone: input.tone ?? 'status',
    scope: input.scope,
    undo,
    createdAt: Date.now()
  };
  state = enqueueToast(state, toast);
  emit();
  return id;
}

/** Close one toast (and discard its undo). Promotes the next queued toast. */
export function dismissToast(id: string): void {
  const result = removeToast(state, id);
  if (!result.removed) return;
  state = result.state;
  emit();
}

/**
 * Run a toast's undo once, closing the toast synchronously so a second click
 * or shortcut cannot repeat it. Async undo failures surface as an alert toast.
 */
export async function undoToast(id: string): Promise<boolean> {
  const target = state.visible.find((toast) => toast.id === id && toast.undo && canAttachUndo(toast.scope));
  if (!target?.undo) return false;

  const result = removeToast(state, id);
  state = result.state;
  emit();

  try {
    await target.undo();
    return true;
  } catch {
    showToast({
      messageKey: 'toast.undoFailed',
      tone: 'alert',
      scope: target.scope
    });
    return false;
  }
}

/** Privacy Center / reset invalidation: remove toasts that could resurrect cleared data. */
export function dismissToastsForScopes(scopes: readonly ToastScope[]): void {
  const next = removeToastsByScopes(state, new Set(scopes));
  if (next === state) return;
  state = next;
  emit();
}

/** Test/Storybook helper: clear visible and queued toasts. */
export function dismissAllToasts(): void {
  if (state.visible.length === 0 && state.queue.length === 0) return;
  state = { visible: [], queue: [] };
  emit();
}

export function getToastState(): ToastQueues {
  return state;
}

export function useToasts(): ToastQueues {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
