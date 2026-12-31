import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Opens the keyboard-shortcut reference dialog (exit via Escape or Close). */
export function openShortcuts(): void {
  if (open) return;
  open = true;
  emit();
}

export function closeShortcuts(): void {
  if (!open) return;
  open = false;
  emit();
}

export function useShortcutsOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false
  );
}
