import type { ReactNode } from 'react';
import { useSpotlight } from './useSpotlight';

interface GlassPanelProps {
  children: ReactNode;
  className?: string;
  /** Toggle the pointer-follow reflection (on by default). */
  reflect?: boolean;
}

/**
 * Frosted glass surface built entirely from theme tokens, so it reads correctly
 * on both the dark and the light palettes. The optional reflection tracks the
 * pointer via `useSpotlight`.
 */
export function GlassPanel({ children, className, reflect = true }: GlassPanelProps) {
  const spot = useSpotlight<HTMLDivElement>();

  return (
    <div
      ref={reflect ? spot.ref : undefined}
      className={className ? `ui-glass ${className}` : 'ui-glass'}
      onPointerMove={reflect ? spot.onPointerMove : undefined}
      onPointerLeave={reflect ? spot.onPointerLeave : undefined}
    >
      {children}
    </div>
  );
}
