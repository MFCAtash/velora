import { messages, type Language } from '../i18n/messages';
import type { ServerData, VehicleServerData } from './serverData';

export interface SeoAlternateModel {
  lang: string;
  url: string;
}

export interface SeoJsonLdModel {
  id: string;
  value: unknown;
}

export interface SeoHeadModel {
  title: string;
  description: string;
  canonical: string;
  alternates: SeoAlternateModel[];
  robots: string;
  og: {
    type: string;
    siteName: string;
    title: string;
    description: string;
    url: string;
    locale: string;
    image?: string;
  };
  twitterCard: 'summary' | 'summary_large_image';
  jsonLd: SeoJsonLdModel[];
}

const defaultOrigin = 'https://velora.example';

export function normalizeOrigin(origin?: string): string {
  const trimmed = (origin ?? '').trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : defaultOrigin;
}

function alternatesFor(canonical: string): SeoAlternateModel[] {
  return [
    { lang: 'fa', url: `${canonical}?lang=fa` },
    { lang: 'en', url: `${canonical}?lang=en` },
    { lang: 'x-default', url: `${canonical}?lang=fa` }
  ];
}

function absoluteUrl(origin: string, path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${origin}/${path.replace(/^\/+/, '')}`;
}

function vehicleHead(origin: string, vehicle: VehicleServerData, locale: string): SeoHeadModel {
  const { detail, seo } = vehicle;
  const card = detail.card;
  const title = `${card.seo.title} | VELORA`;
  const description = card.seo.description;
  const imagePath = detail.media[0]?.src ?? card.image?.src ?? null;
  const image = imagePath ? absoluteUrl(origin, imagePath) : undefined;

  return {
    title,
    description,
    canonical: seo.canonicalUrl,
    alternates: seo.alternates.map((alternate) => ({ lang: alternate.lang, url: alternate.url })),
    robots: 'index,follow',
    og: {
      type: 'website',
      siteName: 'VELORA',
      title,
      description,
      url: seo.canonicalUrl,
      locale,
      ...(image ? { image } : {})
    },
    twitterCard: image ? 'summary_large_image' : 'summary',
    jsonLd: [
      { id: 'vehicle-jsonld', value: seo.jsonLd },
      { id: 'vehicle-breadcrumb-jsonld', value: seo.breadcrumbJsonLd }
    ]
  };
}

function breadcrumbJsonLd(origin: string, pageName: string, pageUrl: string): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'VELORA', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: pageName, item: pageUrl }
    ]
  };
}

function staticHead(
  canonical: string,
  title: string,
  description: string,
  locale: string,
  jsonLd: SeoJsonLdModel[] = []
): SeoHeadModel {
  return {
    title,
    description,
    canonical,
    alternates: alternatesFor(canonical),
    robots: 'index,follow',
    og: {
      type: 'website',
      siteName: 'VELORA',
      title,
      description,
      url: canonical,
      locale
    },
    twitterCard: 'summary',
    jsonLd
  };
}

/**
 * Builds the crawler-facing head for a prerendered route (ADR-003). All copy comes from
 * `messages.ts`; vehicle artifacts come from the B-08 SEO endpoint so there is one source
 * of truth for JSON-LD, breadcrumbs and hreflang alternates.
 */
export function buildSeoHead(
  pathname: string,
  originInput: string | undefined,
  language: Language,
  data: ServerData | null
): SeoHeadModel {
  const origin = normalizeOrigin(originInput);
  const dict = messages[language];
  const locale = language === 'fa' ? 'fa_IR' : 'en_US';

  const vehicleMatch = /^\/vehicles\/([^/]+)\/?$/.exec(pathname);
  if (vehicleMatch) {
    const vehicle = data?.vehicle;
    const requestedSlug = decodeURIComponent(vehicleMatch[1] ?? '');
    if (vehicle && vehicle.detail.card.seo.slug === requestedSlug) {
      return vehicleHead(origin, vehicle, locale);
    }
  }

  if (pathname === '/' || pathname === '') {
    return staticHead(`${origin}/`, dict['seo.home.title'], dict['seo.home.description'], locale, [
      {
        id: 'website-jsonld',
        value: {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'VELORA',
          url: `${origin}/`,
          inLanguage: language
        }
      }
    ]);
  }

  if (pathname === '/catalog' || pathname === '/catalog/') {
    const canonical = `${origin}/catalog`;
    return staticHead(canonical, dict['seo.catalog.title'], dict['seo.catalog.description'], locale, [
      {
        id: 'breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, dict['header.nav.catalog'], canonical)
      }
    ]);
  }

  if (pathname === '/about' || pathname === '/about/') {
    const canonical = `${origin}/about`;
    return staticHead(canonical, dict['seo.about.title'], dict['seo.about.description'], locale, [
      {
        id: 'breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, dict['header.nav.about'], canonical)
      }
    ]);
  }

  return {
    ...staticHead(`${origin}/`, dict['seo.notFound.title'], dict['seo.notFound.description'], locale),
    robots: 'noindex,follow'
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Renders head tags for injection into the prerendered HTML template. */
export function renderSeoHead(model: SeoHeadModel): string {
  const tags: string[] = [
    `<title>${escapeHtml(model.title)}</title>`,
    `<meta name="description" content="${escapeHtml(model.description)}">`,
    `<meta name="robots" content="${escapeHtml(model.robots)}">`,
    `<link rel="canonical" href="${escapeHtml(model.canonical)}">`,
    ...model.alternates.map(
      (alternate) =>
        `<link rel="alternate" hreflang="${escapeHtml(alternate.lang)}" href="${escapeHtml(alternate.url)}">`
    ),
    `<meta property="og:type" content="${escapeHtml(model.og.type)}">`,
    `<meta property="og:site_name" content="${escapeHtml(model.og.siteName)}">`,
    `<meta property="og:title" content="${escapeHtml(model.og.title)}">`,
    `<meta property="og:description" content="${escapeHtml(model.og.description)}">`,
    `<meta property="og:url" content="${escapeHtml(model.og.url)}">`,
    `<meta property="og:locale" content="${escapeHtml(model.og.locale)}">`,
    ...(model.og.image
      ? [`<meta property="og:image" content="${escapeHtml(model.og.image)}">`]
      : []),
    `<meta name="twitter:card" content="${escapeHtml(model.twitterCard)}">`,
    ...model.jsonLd.map((item) => {
      const json = JSON.stringify(item.value).replace(/</g, '\\u003c');
      return `<script type="application/ld+json" id="${escapeHtml(item.id)}">${json}</script>`;
    })
  ];
  return tags.join('\n');
}
