import type { ReactNode } from 'react';

interface PrismSheenProps {
  children: ReactNode;
  className?: string;
}

/**
 * Iridescent prism gradient surface (blue → violet → gold → jade) drawn from the
 * theme-agnostic `--brand-prism-*` palette; used for brand accents and seals.
 */
export function PrismSheen({ children, className }: PrismSheenProps) {
  return <div className={className ? `ui-prism ${className}` : 'ui-prism'}>{children}</div>;
}
