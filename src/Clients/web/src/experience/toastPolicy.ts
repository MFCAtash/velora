import type { MessageKey } from '../i18n/messages';

/**
 * Toast policy shared by the external store, the host and pure quality tests.
 * The allowlist is intentionally limited to reversible discovery actions:
 * compare, favorites and saved searches. Orders, payments, reservations and
 * Privacy Center clears never create undoable toasts.
 */
export const TOAST_MAX_VISIBLE = 3;
export const TOAST_MAX_QUEUED = 20;
export const TOAST_DURATION_MS = 8_000;

export const toastScopes = [
  'compare',
  'favorites',
  'savedSearches',
  'garageSavedSearches'
] as const;

export type ToastScope = (typeof toastScopes)[number];
export type ToastTone = 'status' | 'alert';

export interface ToastItem {
  id: string;
  messageKey: MessageKey;
  variables?: Record<string, string | number>;
  tone: ToastTone;
  scope?: ToastScope;
  undo?: () => void | Promise<void>;
  createdAt: number;
}

export interface ToastQueues {
  visible: ToastItem[];
  queue: ToastItem[];
}

export interface ToastQueuesResult {
  state: ToastQueues;
  removed: ToastItem | null;
}

export interface UndoShortcutInput {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented?: boolean;
  editableTarget?: boolean;
  modalOpen?: boolean;
}

export const emptyToastQueues: ToastQueues = Object.freeze({
  visible: Object.freeze([]) as unknown as ToastItem[],
  queue: Object.freeze([]) as unknown as ToastItem[]
});

/** Only these scopes may attach an undo closure; everything else stays informational. */
export function canAttachUndo(scope: ToastScope | undefined): scope is ToastScope {
  return scope !== undefined && toastScopes.includes(scope);
}

/**
 * Latest visible undoable toast (LIFO). Queued toasts are not actionable until
 * they become visible, and informational/error toasts are skipped.
 */
export function latestUndoableToast(toasts: readonly ToastItem[]): ToastItem | undefined {
  for (let index = toasts.length - 1; index >= 0; index -= 1) {
    const toast = toasts[index];
    if (toast?.undo && canAttachUndo(toast.scope)) return toast;
  }
  return undefined;
}

/**
 * Ctrl/Cmd+Z is reserved for the latest active undoable toast. It is ignored
 * while typing, inside a modal, with Shift/Alt modifiers, or when another
 * handler already consumed the event.
 */
export function shouldHandleUndoShortcut(input: UndoShortcutInput): boolean {
  if (input.defaultPrevented || input.editableTarget || input.modalOpen) return false;
  const isZ = input.key.toLowerCase() === 'z' || input.code === 'KeyZ';
  if (!isZ) return false;
  if (!input.ctrlKey && !input.metaKey) return false;
  if (input.shiftKey || input.altKey) return false;
  return true;
}

/** Remaining pause-aware lifetime after an active interval; never negative. */
export function remainingAfterElapsed(remainingMs: number, elapsedMs: number): number {
  if (!Number.isFinite(remainingMs) || !Number.isFinite(elapsedMs)) return 0;
  return Math.max(0, remainingMs - Math.max(0, elapsedMs));
}

export function enqueueToast(state: ToastQueues, toast: ToastItem): ToastQueues {
  if (state.visible.length < TOAST_MAX_VISIBLE) {
    return { visible: [...state.visible, toast], queue: state.queue };
  }
  const queue = [...state.queue, toast];
  return {
    visible: state.visible,
    queue: queue.length > TOAST_MAX_QUEUED ? queue.slice(queue.length - TOAST_MAX_QUEUED) : queue
  };
}

function promoteQueued(visible: ToastItem[], queue: ToastItem[]): ToastQueues {
  const nextVisible = [...visible];
  const nextQueue = [...queue];
  while (nextVisible.length < TOAST_MAX_VISIBLE && nextQueue.length > 0) {
    const promoted = nextQueue.shift();
    if (promoted) nextVisible.push(promoted);
  }
  return { visible: nextVisible, queue: nextQueue };
}

export function removeToast(state: ToastQueues, id: string): ToastQueuesResult {
  const visibleIndex = state.visible.findIndex((toast) => toast.id === id);
  if (visibleIndex >= 0) {
    const removed = state.visible[visibleIndex] ?? null;
    const visible = state.visible.filter((toast) => toast.id !== id);
    return { state: promoteQueued(visible, state.queue), removed };
  }

  const queueIndex = state.queue.findIndex((toast) => toast.id === id);
  if (queueIndex >= 0) {
    const removed = state.queue[queueIndex] ?? null;
    return {
      state: { visible: state.visible, queue: state.queue.filter((toast) => toast.id !== id) },
      removed
    };
  }

  return { state, removed: null };
}

/** Drop visible and queued toasts for the given scopes, then fill freed slots. */
export function removeToastsByScopes(
  state: ToastQueues,
  scopes: ReadonlySet<ToastScope>
): ToastQueues {
  if (scopes.size === 0) return state;
  const visible = state.visible.filter((toast) => !toast.scope || !scopes.has(toast.scope));
  const queue = state.queue.filter((toast) => !toast.scope || !scopes.has(toast.scope));
  if (visible.length === state.visible.length && queue.length === state.queue.length) return state;
  return promoteQueued(visible, queue);
}
