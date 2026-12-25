/**
 * Shared form-control states (F2 form-controls foundation).
 *
 * Every shared control exposes one of these states through `data-state` and,
 * where relevant, `aria-busy` / `aria-invalid` / `disabled`. Visual cues never
 * rely on color alone: loading shows a spinner plus text, error/success render
 * an icon plus message, empty shows placeholder/hint copy, and disabled uses
 * the native attribute where the control supports it.
 */
export type ControlState = 'idle' | 'loading' | 'empty' | 'error' | 'success' | 'disabled';

export interface ResolveControlStateOptions {
  state?: ControlState;
  disabled?: boolean;
  loading?: boolean;
  error?: unknown;
  success?: unknown;
  empty?: boolean;
}

export function resolveControlState(options: ResolveControlStateOptions): ControlState {
  if (options.state) return options.state;
  if (options.disabled) return 'disabled';
  if (options.error) return 'error';
  if (options.loading) return 'loading';
  if (options.success) return 'success';
  if (options.empty) return 'empty';
  return 'idle';
}

/** Merge an existing `aria-describedby` value with message ids without duplicates. */
export function mergeDescribedBy(
  existing: string | undefined,
  ...ids: Array<string | undefined>
): string | undefined {
  const unique = new Set<string>();
  if (existing) {
    for (const part of existing.split(/\s+/)) {
      if (part) unique.add(part);
    }
  }
  for (const id of ids) {
    if (id) unique.add(id);
  }
  return unique.size > 0 ? Array.from(unique).join(' ') : undefined;
}
