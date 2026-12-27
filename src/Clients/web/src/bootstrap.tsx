import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { mocksEnabled } from './config/env';
import { seedFeatureFlagsFromServer } from './flags/featureFlags';
import { I18nProvider } from './i18n/I18nProvider';
import { preloadRoute } from './navigation/preloadRoute';
import { registerServiceWorker } from './pwa/registerServiceWorker';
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
 * Hydrates the prerendered markup (ADR-003) or creates a fresh root when the page was
 * not server-rendered (SPA dev, private routes). Imported on demand by `main.tsx` so the
 * application bundle loads after the largest contentful paint instead of competing with it.
 */
export async function bootstrap(container: HTMLElement): Promise<void> {
  // Prerendered HTML carries the data and language the server rendered with (ADR-003).
  const serverPayload = window.__VELORA_DATA__;
  // Seed the public flag snapshot from the same payload before hydration so the first client
  // render matches the server markup; the store revalidates against the API after mount.
  seedFeatureFlagsFromServer(serverPayload?.data?.featureFlags);

  const tree: ReactNode = (
    <StrictMode>
      <BrowserRouter useTransitions={false}>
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
      await preloadRoute(window.location.pathname);
    } catch (error) {
      // Let Suspense handle a failed chunk; hydration itself should still proceed.
      console.error('Failed to preload the route chunk.', error);
    }
    hydrateRoot(container, tree);
  } else {
    createRoot(container).render(tree);
  }

  registerServiceWorker();
}
