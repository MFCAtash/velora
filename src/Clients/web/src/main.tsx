import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider } from './i18n/I18nProvider';
import './styles.css';

/**
 * MSW is opt-in and development-only. Production always uses the real API, and
 * `VITE_ENABLE_MOCKS=false` (or unset) disables mocks. To use fixtures locally,
 * run with `VITE_ENABLE_MOCKS=true`.
 */
async function enableMocking(): Promise<void> {
  const mocksEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true';
  if (!mocksEnabled) {
    return;
  }

  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container was not found.');
}

const tree: ReactNode = (
  <StrictMode>
    <I18nProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ErrorBoundary>
    </I18nProvider>
  </StrictMode>
);

enableMocking()
  .catch((error: unknown) => {
    console.error('Failed to start the mock service worker.', error);
  })
  .finally(() => {
    // SSG/SSR: hydrate server-rendered markup when present; otherwise create a fresh root.
    if (container.hasChildNodes()) {
      hydrateRoot(container, tree);
    } else {
      createRoot(container).render(tree);
    }
  });
