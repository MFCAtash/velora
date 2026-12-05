import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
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
        <App />
      </StrictMode>
    );
  });
