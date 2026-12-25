/**
 * Girih divider (F4 capability 51). A small geometric Persian pattern used as
 * a decorative section rule. It is aria-hidden, draws with currentColor only,
 * scales with logical properties and disappears in calm/reduced-motion.
 */
export function GirihDivider({ className }: { className?: string }) {
  return (
    <div
      className={['girih-divider', className].filter(Boolean).join(' ')}
      aria-hidden="true"
      data-girih-divider="true"
    >
      <svg
        className="girih-divider-art"
        viewBox="0 0 240 28"
        width="240"
        height="28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        focusable="false"
        aria-hidden="true"
      >
        <path d="M2 14h70M168 14h70" strokeLinecap="round" />
        <path d="M86 14l8-8 8 8-8 8zM138 14l8-8 8 8-8 8z" />
        <path d="M112 4l10 10-10 10-10-10z" />
        <path d="M112 9l5 5-5 5-5-5z" />
        <path d="M76 14h6M158 14h6" strokeLinecap="round" />
      </svg>
    </div>
  );
}
