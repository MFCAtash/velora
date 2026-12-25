/**
 * Orosi light (F4 capability 48). A lightweight, purely decorative CSS
 * backdrop that echoes a Persian stained-glass window. It is hidden from
 * assistive tech, ignores pointers, is painted with theme tokens only and is
 * removed entirely in calm/reduced-motion so it can never affect contrast or
 * motion sensitivity.
 */
export function OrosiLight({ className }: { className?: string }) {
  return (
    <div
      className={['orosi-light', className].filter(Boolean).join(' ')}
      aria-hidden="true"
      data-orosi-light="true"
    />
  );
}
