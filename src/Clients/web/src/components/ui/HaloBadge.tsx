import type { ReactNode } from 'react';

interface HaloBadgeProps {
  children: ReactNode;
  className?: string;
  /** Hide the leading prism glyph for plain badges. */
  glyph?: boolean;
}

/** Small glowing pill used for confirmed-spec and reference-price markers. */
export function HaloBadge({ children, className, glyph = true }: HaloBadgeProps) {
  return (
    <span className={className ? `ui-badge-glow ${className}` : 'ui-badge-glow'}>
      {glyph ? <span className="ui-badge-glyph" aria-hidden="true">✦</span> : null}
      {children}
    </span>
  );
}
