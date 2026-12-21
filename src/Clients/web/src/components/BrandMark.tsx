import { useId, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

/**
 * VELORA brand system (docs/brand/logo.md).
 *
 * Two marks, one language:
 * - `BrandMark` — the "Aurelia V" lockup mark used in the header and about page.
 *   A gold V with a soft halo, an orbiting prism ring, a light beam and a
 *   pointer-following specular highlight. Tilt, glow and sheen are decorative
 *   and disabled by the reduced-motion guard, both in JS and CSS.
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
  /** Pointer-tracking tilt and specular light. Defaults to true; set false for static marks. */
  interactive?: boolean;
}

const VIEW_SIZE = 48;

function usePointerGlow(enabled: boolean, homeX: number, homeY: number) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const glowRef = useRef<SVGCircleElement | null>(null);

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!enabled) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    svg.style.setProperty('--logo-tilt-x', `${((0.5 - ny) * 10).toFixed(2)}deg`);
    svg.style.setProperty('--logo-tilt-y', `${((nx - 0.5) * 14).toFixed(2)}deg`);
    svg.dataset.lit = 'true';
    const glow = glowRef.current;
    if (glow) {
      glow.setAttribute('cx', (nx * VIEW_SIZE).toFixed(2));
      glow.setAttribute('cy', (ny * VIEW_SIZE).toFixed(2));
    }
  }

  function handlePointerRest() {
    const svg = svgRef.current;
    if (!svg) return;
    svg.style.setProperty('--logo-tilt-x', '0deg');
    svg.style.setProperty('--logo-tilt-y', '0deg');
    delete svg.dataset.lit;
    const glow = glowRef.current;
    if (glow) {
      glow.setAttribute('cx', String(homeX));
      glow.setAttribute('cy', String(homeY));
    }
  }

  const handlers = enabled
    ? {
        onPointerMove: handlePointerMove,
        onPointerLeave: handlePointerRest,
        onPointerCancel: handlePointerRest
      }
    : {};

  return { svgRef, glowRef, handlers };
}

export function BrandMark({ className, mono = false, interactive = true }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const gold = `${uid}-gold`;
  const beam = `${uid}-beam`;
  const halo = `${uid}-halo`;
  const spec = `${uid}-spec`;
  const glint = `${uid}-glint`;
  const live = interactive && !mono;
  const { svgRef, glowRef, handlers } = usePointerGlow(live, 24, 20);

  return (
    <svg
      ref={svgRef}
      className={['brand-mark-svg', live ? 'brand-mark-live' : '', className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      {...handlers}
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
          <radialGradient id={spec} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#F6E7BB" stopOpacity="0.42" />
            <stop offset="1" stopColor="#C8A24A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={glint} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      {!mono && (
        <>
          <circle className="brand-halo" cx="24" cy="25" r="17" fill={`url(#${halo})`} />
          <circle
            className="brand-orbit"
            cx="24"
            cy="24"
            r="20.5"
            fill="none"
            stroke={`url(#${glint})`}
            strokeWidth="0.7"
            strokeLinecap="round"
            strokeDasharray="15 45"
          />
        </>
      )}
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
        <>
          <path
            className="brand-glint"
            d="M10.4 12 L24 36.8"
            fill="none"
            stroke={`url(#${glint})`}
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeDasharray="9 45"
          />
          <path
            className="brand-beam"
            d="M16.4 12 L24 26.4"
            fill="none"
            stroke={`url(#${beam})`}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle ref={glowRef} className="brand-spec" cx="24" cy="20" r="14" fill={`url(#${spec})`} />
          <circle className="brand-spark" cx="24" cy="36.8" r="1.35" fill="#F6E7BB" />
        </>
      )}
    </svg>
  );
}

export function BrandEmblem({ className, mono = false, interactive = true }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const ring = `${uid}-ring`;
  const core = `${uid}-core`;
  const spec = `${uid}-spec`;
  const live = interactive && !mono;
  const { svgRef, glowRef, handlers } = usePointerGlow(live, 24, 24);

  return (
    <svg
      ref={svgRef}
      className={['brand-mark-svg', live ? 'brand-mark-live' : '', className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      {...handlers}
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
          <radialGradient id={spec} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#F6E7BB" stopOpacity="0.4" />
            <stop offset="1" stopColor="#C8A24A" stopOpacity="0" />
          </radialGradient>
        </defs>
      )}
      {!mono && (
        <circle
          className="brand-emblem-orbit"
          cx="24"
          cy="24"
          r="20.5"
          fill="none"
          stroke={`url(#${ring})`}
          strokeWidth="0.7"
          strokeLinecap="round"
          strokeDasharray="10 22"
          opacity="0.6"
        />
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
      {!mono && <circle ref={glowRef} className="brand-spec" cx="24" cy="24" r="15" fill={`url(#${spec})`} />}
    </svg>
  );
}

/**
 * Concept D — Aperture V. Seven blades form an optical aperture around the V;
 * hover/focus (and pointer tracking when motion is allowed) rotates the blades
 * open and lets a light beam pass through. Decorative, aria-hidden.
 */
export function BrandAperture({ className, mono = false, interactive = true }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const blade = `${uid}-blade`;
  const beam = `${uid}-beam`;
  const spec = `${uid}-spec`;
  const live = interactive && !mono;
  const { svgRef, glowRef, handlers } = usePointerGlow(live, 24, 24);
  const angles = [-51, 0, 51, 103, 154, 206, 257];

  return (
    <svg
      ref={svgRef}
      className={['brand-mark-svg', 'brand-aperture-svg', live ? 'brand-mark-live' : '', className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      {...handlers}
    >
      {!mono && (
        <defs>
          <linearGradient id={blade} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6E7BB" />
            <stop offset="0.5" stopColor="#C8A24A" />
            <stop offset="1" stopColor="#6EE7F9" />
          </linearGradient>
          <linearGradient id={beam} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6EE7F9" stopOpacity="0" />
            <stop offset="0.5" stopColor="#F6E7BB" stopOpacity="0.9" />
            <stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={spec} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.8" />
            <stop offset="0.45" stopColor="#F6E7BB" stopOpacity="0.35" />
            <stop offset="1" stopColor="#C8A24A" stopOpacity="0" />
          </radialGradient>
        </defs>
      )}
      <g className="brand-aperture-blades">
        {angles.map((angle) => (
          <path
            key={angle}
            d="M24 5.2 L30.6 13.2 L24 19.8 L17.4 13.2 Z"
            transform={`rotate(${angle} 24 24)`}
            fill={mono ? 'none' : `url(#${blade})`}
            fillOpacity={mono ? undefined : '0.22'}
            stroke={mono ? 'currentColor' : `url(#${blade})`}
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        ))}
      </g>
      {!mono && <circle className="brand-aperture-orbit" cx="24" cy="24" r="20.4" fill="none" stroke={`url(#${beam})`} strokeWidth="0.7" strokeDasharray="4 7" />}
      <path
        className="brand-aperture-v"
        d="M17.4 17.8 L24 33.2 L30.6 17.8"
        fill="none"
        stroke={mono ? 'currentColor' : '#F6E7BB'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {!mono && (
        <>
          <path className="brand-aperture-beam" d="M8 24 H40" fill="none" stroke={`url(#${beam})`} strokeWidth="1.2" strokeLinecap="round" />
          <circle ref={glowRef} className="brand-spec" cx="24" cy="24" r="15" fill={`url(#${spec})`} />
        </>
      )}
    </svg>
  );
}

/**
 * Concept E — Velocity V. Two synchronized light trails converge on a faceted
 * prism diamond; the trails animate on hover/focus and with pointer motion.
 */
export function BrandVelocity({ className, mono = false, interactive = true }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const trail = `${uid}-trail`;
  const gem = `${uid}-gem`;
  const spec = `${uid}-spec`;
  const live = interactive && !mono;
  const { svgRef, glowRef, handlers } = usePointerGlow(live, 24, 24);

  return (
    <svg
      ref={svgRef}
      className={['brand-mark-svg', 'brand-velocity-svg', live ? 'brand-mark-live' : '', className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      {...handlers}
    >
      {!mono && (
        <defs>
          <linearGradient id={trail} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6EE7F9" stopOpacity="0" />
            <stop offset="0.5" stopColor="#F6E7BB" />
            <stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gem} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6E7BB" />
            <stop offset="0.45" stopColor="#C8A24A" />
            <stop offset="1" stopColor="#6EE7F9" />
          </linearGradient>
          <radialGradient id={spec} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="0.5" stopColor="#F6E7BB" stopOpacity="0.3" />
            <stop offset="1" stopColor="#C8A24A" stopOpacity="0" />
          </radialGradient>
        </defs>
      )}
      <path
        className="brand-velocity-trail"
        d="M3.5 35.5 C13 35.5 18 30.2 23.4 24.4"
        fill="none"
        stroke={mono ? 'currentColor' : `url(#${trail})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="20 24"
      />
      <path
        className="brand-velocity-trail is-mirror"
        d="M44.5 35.5 C35 35.5 30 30.2 24.6 24.4"
        fill="none"
        stroke={mono ? 'currentColor' : `url(#${trail})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="20 24"
      />
      <polygon
        className="brand-velocity-gem"
        points="24,5.5 35.8,17.2 24,42.5 12.2,17.2"
        fill={mono ? 'none' : `url(#${gem})`}
        fillOpacity={mono ? undefined : '0.22'}
        stroke={mono ? 'currentColor' : `url(#${gem})`}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12.2 17.2 H35.8 M24 5.5 V42.5" fill="none" stroke={mono ? 'currentColor' : '#F6E7BB'} strokeWidth="0.8" opacity="0.55" />
      <path
        className="brand-velocity-v"
        d="M18.2 18.2 L24 31.4 L29.8 18.2"
        fill="none"
        stroke={mono ? 'currentColor' : '#0B0E14'}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {!mono && <circle ref={glowRef} className="brand-spec" cx="24" cy="24" r="15" fill={`url(#${spec})`} />}
    </svg>
  );
}

/**
 * Concept C — Aurora Ribbon. A single liquid-chrome ribbon with an aurora
 * reflection; kept as the campaign alternative and shown in the brand
 * playground so A–E can be compared side by side. Decorative, aria-hidden.
 */
export function BrandRibbon({ className, mono = false }: MarkProps) {
  const uid = useId().replace(/:/g, '');
  const ribbon = `${uid}-ribbon`;
  const shine = `${uid}-shine`;
  const path = 'M7 31.5 C14 12.5 22 39.5 29.4 21 C33.8 10.4 38.4 9.4 42 13.4';

  return (
    <svg
      className={['brand-mark-svg', 'brand-ribbon-svg', className].filter(Boolean).join(' ')}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      {!mono && (
        <defs>
          <linearGradient id={ribbon} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6FC3FF" />
            <stop offset="0.4" stopColor="#C9A0FF" />
            <stop offset="0.72" stopColor="#6FD9BC" />
            <stop offset="1" stopColor="#F1DEA8" />
          </linearGradient>
          <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      <path
        className="brand-ribbon-path"
        d={path}
        fill="none"
        stroke={mono ? 'currentColor' : `url(#${ribbon})`}
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      {!mono && (
        <path
          className="brand-ribbon-shine"
          d={path}
          fill="none"
          stroke={`url(#${shine})`}
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.7"
        />
      )}
    </svg>
  );
}

interface LockupProps {
  orientation?: 'horizontal' | 'vertical';
  mono?: boolean;
  className?: string;
  wordmark?: string;
  nativeWordmark?: string;
  tagline?: string;
}

/**
 * Lockup built from Aurelia V plus the Latin and Persian wordmarks. Text is
 * passed in so the same component works in either language and in static
 * exports.
 */
export function BrandLockup({
  orientation = 'horizontal',
  mono = false,
  className,
  wordmark = 'VELORA',
  nativeWordmark,
  tagline
}: LockupProps) {
  return (
    <div
      className={[
        'brand-lockup',
        orientation === 'vertical' ? 'is-vertical' : '',
        mono ? 'is-mono' : '',
        className
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="brand-lockup-mark">
        <BrandMark mono={mono} interactive={false} />
      </span>
      <span className="brand-lockup-text">
        <span className="brand-lockup-word">{wordmark}</span>
        {nativeWordmark ? (
          <span className="brand-lockup-native" lang="fa" dir="rtl">
            {nativeWordmark}
          </span>
        ) : null}
        {tagline ? <span className="brand-lockup-tag">{tagline}</span> : null}
      </span>
    </div>
  );
}
