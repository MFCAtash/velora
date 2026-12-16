import { useId } from 'react';

/**
 * VELORA brand system (ADR-032 visual identity).
 *
 * Two marks, one language:
 * - `BrandMark` — the "Aurelia V" lockup mark used in the header and about page.
 *   A gold V with a soft halo and a light beam; animated, but reduced-motion safe.
 * - `BrandEmblem` — the "Prism Emblem": a hexagonal prism with an iridescent ring
 *   and a minimal V. Used as the app icon / favicon and as the brand seal.
 *
 * Both are decorative (`aria-hidden`); the surrounding link or heading supplies
 * the accessible label. Gradient ids come from `useId` so several marks can share
 * a page without clashing, in the browser and in the prerender alike.
 */

interface MarkProps {
  className?: string;
  /** Single-colour rendering for stamps, print and favicons. */
  mono?: boolean;
}

export function BrandMark({ className, mono = false }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const gold = `${uid}-gold`;
  const beam = `${uid}-beam`;
  const halo = `${uid}-halo`;

  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      {!mono && (
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6E7BB" />
            <stop offset="0.55" stopColor="#C8A24A" />
            <stop offset="1" stopColor="#8E6B22" />
          </linearGradient>
          <linearGradient id={beam} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6FC3FF" stopOpacity="0" />
            <stop offset="0.5" stopColor="#BEE7FF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#6FC3FF" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={halo} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#F2DEA7" stopOpacity="0.5" />
            <stop offset="0.7" stopColor="#C8A24A" stopOpacity="0.12" />
            <stop offset="1" stopColor="#C8A24A" stopOpacity="0" />
          </radialGradient>
        </defs>
      )}
      {!mono && <circle className="brand-halo" cx="24" cy="25" r="17" fill={`url(#${halo})`} />}
      <path
        className="brand-v"
        d="M10.4 12 L24 36.8 L37.6 12"
        fill="none"
        stroke={mono ? 'currentColor' : `url(#${gold})`}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {!mono && (
        <path
          className="brand-beam"
          d="M16.4 12 L24 26.4"
          fill="none"
          stroke={`url(#${beam})`}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function BrandEmblem({ className, mono = false }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const ring = `${uid}-ring`;
  const core = `${uid}-core`;

  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      {!mono && (
        <defs>
          <linearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6FC3FF" />
            <stop offset="0.33" stopColor="#C9A0FF" />
            <stop offset="0.66" stopColor="#6FD9BC" />
            <stop offset="1" stopColor="#F1DEA8" />
          </linearGradient>
          <linearGradient id={core} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6E7BB" />
            <stop offset="1" stopColor="#C8A24A" />
          </linearGradient>
        </defs>
      )}
      <g className="brand-ring">
        <polygon
          points="24,4 41.2,14 41.2,34 24,44 6.8,34 6.8,14"
          fill="none"
          stroke={mono ? 'currentColor' : `url(#${ring})`}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>
      <path
        className="brand-emblem-v"
        d="M16.8 17.6 L24 33.6 L31.2 17.6"
        fill="none"
        stroke={mono ? 'currentColor' : `url(#${core})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
