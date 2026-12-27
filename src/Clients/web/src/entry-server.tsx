import { renderToReadableStream } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { setServerFeatureFlagsSnapshot } from './flags/featureFlags';
import { I18nProvider } from './i18n/I18nProvider';
import { languageFromPath } from './i18n/locale';
import { messages, type Language } from './i18n/messages';
import { buildSeoHead, normalizeOrigin, renderSeoHead } from './ssr/seo';
import { ServerDataProvider } from './ssr/ServerDataProvider';
import type { ServerData, ServerDataPayload } from './ssr/serverData';

export interface RenderOptions {
  /** Absolute origin for canonical/OG/JSON-LD (e.g. https://velora.example). */
  origin?: string;
  /** Optional override; by default the language comes from the `/en` URL prefix. */
  language?: Language;
  /** Data fetched for this route before rendering; serialized for hydration. */
  data?: ServerData | null;
}

export interface RenderResult {
  html: string;
  language: Language;
  dir: 'rtl' | 'ltr';
  /** Complete crawler-facing head contents (title, meta, canonical, hreflang, OG, JSON-LD). */
  head: string;
  /** Language-specific no-JavaScript fallback copy used by the prerendered document. */
  noscript: string;
  /**
   * Script body that hands the same data to the browser entry. The prerender writes it to a
   * hashed same-origin file and loads it with `defer` (external scripts stay allowed by the
   * document CSP `script-src 'self'`; inline executable scripts would be blocked).
   */
  dataPayload: string;
}

function languageFromUrl(url: string): Language {
  return languageFromPath(new URL(url, 'http://ssr.local').pathname);
}

/**
 * SSR/SSG render entry (ADR-003). Renders the same `App` on the server with `StaticRouter`
 * and a Web Streams renderer so lazy routes resolve before the HTML is captured. Returns the
 * markup plus the head and hydration payload; `scripts/prerender.mjs` injects all three into
 * the built `index.html`. Data is fetched by the prerender script, never by effects.
 */
export async function render(url: string, options: RenderOptions = {}): Promise<RenderResult> {
  const language = options.language ?? languageFromUrl(url);
  const origin = normalizeOrigin(options.origin);
  const data = options.data ?? null;
  const pathname = new URL(url, origin).pathname;

  // Server render reads feature flags from the route's own hydration payload so gated
  // pages and the shared header nav are part of the static markup.
  setServerFeatureFlagsSnapshot(data?.featureFlags);

  const stream = await renderToReadableStream(
    <StaticRouter location={url}>
      <I18nProvider>
        <ServerDataProvider data={data}>
          <App />
        </ServerDataProvider>
      </I18nProvider>
    </StaticRouter>,
    {
      onError(error: unknown) {
        console.error('[ssr] render error', error);
      }
    }
  );

  await stream.allReady;
  const html = await new Response(stream).text();
  const head = renderSeoHead(buildSeoHead(pathname, origin, language, data));
  const payload: ServerDataPayload = { initialPath: pathname, language, origin, data: data ?? {} };
  const dataPayload = `window.__VELORA_DATA__=${JSON.stringify(payload).replace(/</g, '\\u003c')};\n`;

  return {
    html,
    language,
    dir: language === 'fa' ? 'rtl' : 'ltr',
    head,
    noscript: messages[language]['app.noscript'],
    dataPayload,
  };
}

/** Convenience wrapper kept for callers that only need markup plus origin. */
export function renderWithOrigin(url: string, origin: string, language?: Language): Promise<RenderResult> {
  return render(url, { origin, language });
}
