import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider } from './i18n/I18nProvider';
import './styles.css';

async function enableMocking(): Promise<void> {
  const mocksDisabled = import.meta.env.VITE_ENABLE_MOCKS === 'false';
  if (!import.meta.env.DEV || mocksDisabled) {
    return;
  }

  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container was not found.');
}

enableMocking()
  .catch((error: unknown) => {
    console.error('Failed to start the mock service worker.', error);
  })
  .finally(() => {
    createRoot(container).render(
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
  });
