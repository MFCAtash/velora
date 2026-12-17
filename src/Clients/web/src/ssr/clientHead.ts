import type { SeoHeadModel } from './seo';

/**
 * Applies a server-built head model to the live document after client-side navigation.
 * Mirrors the tags injected by `renderSeoHead` so SPA navigation never leaves a previous
 * page's title, canonical, alternates, OG tags or JSON-LD behind (ADR-003).
 */
export function applySeoHead(model: SeoHeadModel): void {
  if (typeof document === 'undefined') return;

  document.title = model.title;
  setMeta('name', 'description', model.description);
  setMeta('name', 'robots', model.robots);
  setMeta('name', 'twitter:card', model.twitterCard);

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', model.canonical);

  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((node) => node.remove());
  for (const alternate of model.alternates) {
    const link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', alternate.lang);
    link.setAttribute('href', alternate.url);
    document.head.appendChild(link);
  }

  setMeta('property', 'og:type', model.og.type);
  setMeta('property', 'og:site_name', model.og.siteName);
  setMeta('property', 'og:title', model.og.title);
  setMeta('property', 'og:description', model.og.description);
  setMeta('property', 'og:url', model.og.url);
  setMeta('property', 'og:locale', model.og.locale);
  setOrRemoveMeta('property', 'og:image', model.og.image ?? null);

  const wantedIds = new Set(model.jsonLd.map((item) => item.id));
  document.querySelectorAll('script[type="application/ld+json"]').forEach((node) => {
    if (!node.id || !wantedIds.has(node.id)) node.remove();
  });
  for (const item of model.jsonLd) {
    let script = document.getElementById(item.id);
    if (!script) {
      script = document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('id', item.id);
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(item.value);
  }
}

function setMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setOrRemoveMeta(attribute: 'name' | 'property', key: string, content: string | null): void {
  const existing = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (content === null) {
    existing?.remove();
    return;
  }
  setMeta(attribute, key, content);
}
