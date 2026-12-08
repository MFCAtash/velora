/**
 * VELORA mark: two road edges forming a V, with a light streak at the apex.
 * Decorative by default (`aria-hidden`); the surrounding link supplies the label.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="velora-brand-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1DEA8" />
          <stop offset="0.55" stopColor="#C8A24A" />
          <stop offset="1" stopColor="#8E6B22" />
        </linearGradient>
        <linearGradient id="velora-brand-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6FC3FF" stopOpacity="0" />
          <stop offset="0.5" stopColor="#8ED4FF" stopOpacity="0.95" />
          <stop offset="1" stopColor="#6FC3FF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M7 11 L24 37 L41 11"
        fill="none"
        stroke="url(#velora-brand-gold)"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 11 L24 23.5"
        fill="none"
        stroke="url(#velora-brand-beam)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
