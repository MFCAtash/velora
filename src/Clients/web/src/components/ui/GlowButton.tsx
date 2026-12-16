import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useSpotlight } from './useSpotlight';

interface GlowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** `solid` = filled halo call-to-action, `outline` = gold outline action. */
  variant?: 'solid' | 'outline';
}

/**
 * Primary action button. The `solid` variant carries the theme call-to-action
 * gradient plus a pointer-follow highlight; the `outline` variant is a quieter
 * gold-outlined action.
 */
export function GlowButton({ children, className, variant = 'solid', type = 'button', ...rest }: GlowButtonProps) {
  const spot = useSpotlight<HTMLButtonElement>();
  const reflect = variant === 'solid';
  const base = reflect ? 'ui-btn-glow' : 'ui-btn-ghost';

  return (
    <button
      type={type}
      {...rest}
      ref={reflect ? spot.ref : undefined}
      onPointerMove={reflect ? spot.onPointerMove : undefined}
      onPointerLeave={reflect ? spot.onPointerLeave : undefined}
      className={className ? `${base} ${className}` : base}
    >
      {children}
    </button>
  );
}
