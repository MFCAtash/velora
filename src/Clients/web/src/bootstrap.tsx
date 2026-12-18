import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { mocksEnabled } from './config/env';
import { I18nProvider } from './i18n/I18nProvider';
import { stripLocalePrefix } from './i18n/locale';
import { ServerDataProvider } from './ssr/ServerDataProvider';

/**
 * MSW is opt-in and development-only. Production always uses the real API, and
 * `VITE_ENABLE_MOCKS=false` (or unset) disables mocks. To use fixtures locally,
 * run with `VITE_ENABLE_MOCKS=true`.
 */
async function enableMocking(): Promise<void> {
  if (!mocksEnabled) {
    return;
  }

  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

/**
 * Loads the lazy chunk for the current route before hydration starts. If hydration had to
 * suspend on a cold lazy import, provider effects (auth probe, legacy `?lang=` redirect) could
 * commit state while the boundary is still hydrating and trigger a hydration mismatch.
 */
async function preloadRoute(): Promise<void> {
  const logical = stripLocalePrefix(window.location.pathname);
  if (logical === '/') await import('./components/Home');
  else if (logical.startsWith('/vehicles/')) await import('./components/VehicleDetailPage');
  else if (logical.startsWith('/listings/')) await import('./components/ListingDetailPage');
  else if (logical === '/catalog') await import('./components/CatalogPage');
  else if (logical === '/about') await import('./components/AboutPage');
  else if (logical === '/styleguide') await import('./components/StyleGuidePage');
  else if (logical === '/cart') await import('./components/CartPage');
}

/**
 * Hydrates the prerendered markup (ADR-003) or creates a fresh root when the page was
 * not server-rendered (SPA dev, private routes). Imported on demand by `main.tsx` so the
 * application bundle loads after the largest contentful paint instead of competing with it.
 */
export async function bootstrap(container: HTMLElement): Promise<void> {
  // Prerendered HTML carries the data and language the server rendered with (ADR-003).
  const serverPayload = window.__VELORA_DATA__;

  const tree: ReactNode = (
    <StrictMode>
      <BrowserRouter>
        <I18nProvider>
          <ErrorBoundary>
            <ServerDataProvider data={serverPayload?.data ?? null}>
              <App />
            </ServerDataProvider>
          </ErrorBoundary>
        </I18nProvider>
      </BrowserRouter>
    </StrictMode>
  );

  await enableMocking().catch((error: unknown) => {
    console.error('Failed to start the mock service worker.', error);
  });

  // SSG/SSR: hydrate server-rendered markup when present; otherwise create a fresh root.
  if (container.hasChildNodes()) {
    try {
      await preloadRoute();
    } catch (error) {
      // Let Suspense handle a failed chunk; hydration itself should still proceed.
      console.error('Failed to preload the route chunk.', error);
    }
    hydrateRoot(container, tree);
  } else {
    createRoot(container).render(tree);
  }
}
