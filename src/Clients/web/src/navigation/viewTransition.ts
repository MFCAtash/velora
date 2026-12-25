import { flushSync } from 'react-dom';
import type { NavigateOptions, To } from 'react-router-dom';
import { preloadRoute } from './preloadRoute';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Returns true when the visitor asked for reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * View Transitions are progressive enhancement for SPA route changes. They
 * need `document.startViewTransition()` and are disabled for reduced-motion
 * users; navigation itself never depends on the API.
 *
 * React Router's declarative `BrowserRouter` does not implement the
 * `viewTransition` navigation option (that is a data-router feature), so the
 * app wraps its own navigation: preload the target route chunk, then commit
 * the router update inside `document.startViewTransition()` with `flushSync`.
 */
export function canUseViewTransitions(): boolean {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false;
  if (document.documentElement.dataset.experience === 'calm') return false;
  return !prefersReducedMotion();
}

type NavigateFunction = (to: To, options?: NavigateOptions) => void | Promise<void>;

function safeTransitionToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

/**
 * Stable shared-element names for the card -> detail transition. Both screens
 * derive the names from the same vehicle slug, so the browser pairs the card
 * media/title with the detail gallery/title while every card on a grid keeps a
 * unique name.
 */
export function vehicleTransitionNames(slug: string): { media: string; title: string } {
  const token = safeTransitionToken(slug);
  return {
    media: `vehicle-media-${token}`,
    title: `vehicle-title-${token}`
  };
}

/**
 * Navigates with a cross-fade when the browser supports View Transitions and
 * motion is allowed. The safe fallback is a plain navigation.
 */
export function navigateWithViewTransition(
  navigate: NavigateFunction,
  to: To,
  options?: NavigateOptions,
  preloadPath?: string
): void {
  const run = () => {
    void navigate(to, options);
  };

  if (!canUseViewTransitions()) {
    run();
    return;
  }

  const start = () => {
    document.startViewTransition(() => {
      // force the router state update to commit before the browser captures
      // the new snapshot.
      flushSync(run);
    });
  };

  if (preloadPath) {
    void preloadRoute(preloadPath)
      .catch(() => undefined)
      .then(start);
    return;
  }

  start();
}