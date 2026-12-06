import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import type { Language } from './i18n/messages';

export interface RenderOptions {
  /** Absolute origin for canonical/OG/JSON-LD (e.g. https://velora.example). */
  origin?: string;
  language?: Language;
}

export interface RenderResult {
  html: string;
  language: Language;
  dir: 'rtl' | 'ltr';
}

/**
 * SSR/SSG render entry. Renders the same `App` on the server with `StaticRouter`.
 * `useEffect` does not run on the server, so data fetching is client-hydrated afterwards;
 * SEO that must be in HTML for crawlers belongs in markup, not only in effects.
 *
 * Build a server bundle with `vite build --ssr src/entry-server.tsx --outDir dist-server`,
 * then call `render(url, { origin })`. Data-driven SSG of `/vehicles/:slug` requires a live
 * backend (P0) to inject `VehicleDetailDto` before rendering.
 */
export function render(url: string, options: RenderOptions = {}): RenderResult {
  const language = options.language ?? 'fa';
  const html = renderToString(
    <I18nProvider initialLanguage={language}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </I18nProvider>,
  );

  return { html, language, dir: language === 'fa' ? 'rtl' : 'ltr' };
}

/** `origin` is accepted for callers that need canonical URLs; kept for API symmetry. */
export function renderWithOrigin(url: string, origin: string, language?: Language): RenderResult {
  void origin;
  return render(url, { origin, language });
}
