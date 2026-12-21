/**
 * Production-only PWA shell. The generated `/sw.js` precaches the versioned
 * app shell (HTML, manifest, icons and hashed JS/CSS) and never intercepts or
 * caches `/api/` responses, so notifications, orders, cart and session data
 * always come from the network.
 *
 * Registration is skipped in development because the dev server serves MSW's
 * worker at the same scope and the app shell has no hashed build assets yet.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined') return;
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) return;

  const register = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error: unknown) => {
      // Offline support is an enhancement; a failed registration must not
      // break the online experience.
      console.warn('Service worker registration failed.', error);
    });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}