import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

interface SpotlightBinding<T extends HTMLElement> {
  ref: RefObject<T | null>;
  onPointerMove: (event: ReactPointerEvent<T>) => void;
  onPointerLeave: () => void;
}

/**
 * Pointer-follow "spotlight" for glass and glow surfaces. It writes `--spot-x`
 * and `--spot-y` (percentages) onto the bound element so a radial highlight can
 * track the cursor. Decorative only: it is a no-op when the user prefers reduced
 * motion, and the matching CSS effect scales with the `--reflect-strength` token.
 */
export function useSpotlight<T extends HTMLElement>(): SpotlightBinding<T> {
  const ref = useRef<T | null>(null);

  function onPointerMove(event: ReactPointerEvent<T>): void {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    element.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    element.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
  }

  function onPointerLeave(): void {
    const element = ref.current;
    if (!element) return;
    element.style.setProperty('--spot-x', '50%');
    element.style.setProperty('--spot-y', '0%');
  }

  return { ref, onPointerMove, onPointerLeave };
}
