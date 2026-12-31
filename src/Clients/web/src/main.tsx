import './fonts.css';
import './styles.css';

/**
 * Client entry (ADR-003).
 *
 * Prerendered pages already contain the full, styled HTML. Loading the application
 * bundle (React, router, providers) before the hero paints would delay the largest
 * contentful paint, so on prerendered markup hydration is scheduled right after the
 * browser reports a Largest Contentful Paint candidate — or immediately on the first
 * user interaction, with a short fallback if no candidate is reported. The bundle is
 * then imported on demand (`./bootstrap`), keeping the initial script tiny.
 *
 * Pages without server markup (dev/SPA, private routes rendered into an empty root)
 * load the application immediately.
 */
const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container was not found.');
}
const root: HTMLElement = container;

function start(): void {
  void import('./bootstrap').then(({ bootstrap }) => bootstrap(root));
}

if (!root.hasChildNodes()) {
  start();
} else {
  scheduleHydration(start);
}

function scheduleHydration(run: () => void): void {
  let started = false;
  let timer: number | undefined;
  const cleanups: (() => void)[] = [];

  const setTimer = (delay: number): void => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(finish, delay);
  };

  const finish = (): void => {
    if (started) return;
    started = true;
    if (timer !== undefined) window.clearTimeout(timer);
    for (const cleanup of cleanups) cleanup();
    cleanups.length = 0;
    run();
  };

  // Never make the visitor wait for hydration before the page reacts to input.
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) {
    const onInteract = (): void => finish();
    window.addEventListener(type, onInteract, { once: true, passive: true });
    cleanups.push(() => window.removeEventListener(type, onInteract));
  }

  const supportsLcp =
    typeof PerformanceObserver !== 'undefined' &&
    Array.isArray(PerformanceObserver.supportedEntryTypes) &&
    PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint');

  if (supportsLcp) {
    try {
      const observer = new PerformanceObserver((list) => {
        if (list.getEntries().length === 0) return;
        observer.disconnect();
        // Let the paint that produced this candidate finish presenting before the
        // hydration chunk is requested, so it never competes with the LCP resource.
        setTimer(300);
      });
      observer.observe({ type: 'largest-contentful-paint', buffered: true });
      cleanups.push(() => observer.disconnect());
    } catch {
      /* fall back to the load handler below */
    }

    const armFallback = (): void => {
      if (started || timer !== undefined) return;
      timer = window.setTimeout(finish, 1500);
    };
    if (document.readyState === 'complete') armFallback();
    else window.addEventListener('load', armFallback, { once: true });
  } else {
    // Browsers without LCP reporting (Safari/Firefox): hydrate right after load.
    const armAfterLoad = (): void => {
      requestAnimationFrame(() => requestAnimationFrame(() => finish()));
    };
    if (document.readyState === 'complete') armAfterLoad();
    else window.addEventListener('load', armAfterLoad, { once: true });
  }
}
