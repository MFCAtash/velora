/**
 * Runtime flags. `VITE_ENABLE_MOCKS` is honoured only by the dev server; production
 * builds always talk to the real API and never mount the mock worker.
 */
export const mocksEnabled =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true';
