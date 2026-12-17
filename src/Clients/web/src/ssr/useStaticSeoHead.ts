import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { languageFromPath } from '../i18n/locale';
import { applySeoHead } from './clientHead';
import { buildSeoHead } from './seo';

/**
 * Keeps the document head in sync for the static prerendered pages (home, catalog, about,
 * not-found) during client-side navigation and language switching. Prerendered documents
 * already carry the identical head, so the first hydrated pass is a no-op.
 */
export function useStaticSeoHead(): void {
  const location = useLocation();
  const language = languageFromPath(location.pathname);

  useEffect(() => {
    const origin = window.__VELORA_DATA__?.origin ?? window.location.origin;
    const head = buildSeoHead(location.pathname, origin, language, null);
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
    if (document.title === head.title && canonical === head.canonical && document.documentElement.lang === language) {
      return;
    }
    applySeoHead(head);
  }, [location.pathname, language]);
}
