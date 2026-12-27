import { englishPath, localizePath, stripLocalePrefix } from '../i18n/locale';
import { messages, type Language } from '../i18n/messages';
import { mediaUrl } from '../media/media';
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

/**
 * Reciprocal hreflang set for a logical (unprefixed) path: Persian lives at the root,
 * English under `/en`, and `x-default` points at Persian (ADR-003 locale URL scheme).
 */
function alternatesFor(origin: string, logicalPath: string): SeoAlternateModel[] {
  const path = logicalPath === '' ? '/' : logicalPath;
  const faUrl = path === '/' ? `${origin}/` : `${origin}${path}`;
  const enUrl = `${origin}${englishPath(path)}`;
  return [
    { lang: 'fa', url: faUrl },
    { lang: 'en', url: enUrl },
    { lang: 'x-default', url: faUrl }
  ];
}

function absoluteUrl(origin: string, path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${origin}/${path.replace(/^\/+/, '')}`;
}

/** Minimal listing shape shared by the raw Commerce DTO and the mapped client `ListingCard`. */
export interface ListingSeoSource {
  reference: string;
  vehicleId: string;
  brandName: string;
  modelName: string;
  modelYear: number | null;
  images: { file: string }[];
}

function interpolate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, name) => variables[name] ?? match);
}

/**
 * Crawler head for a public listing page (ADR-003 follow-up). Built from the listing data
 * itself (no invented copy): prices are reference-only and unverified, so the JSON-LD uses
 * schema.org `Vehicle` with the listing `sku` and deliberately omits `offers`/price and VIN
 * (same honesty rule as B-08 / ADR-030).
 */
export function buildListingSeoHead(
  originInput: string | undefined,
  language: Language,
  listing: ListingSeoSource
): SeoHeadModel {
  const origin = normalizeOrigin(originInput);
  const dict = messages[language];
  const locale = language === 'fa' ? 'fa_IR' : 'en_US';
  const brand = listing.brandName?.trim() ?? '';
  const model = listing.modelName?.trim() || listing.vehicleId;
  const name = `${brand} ${model}`.trim() || listing.reference;
  const reference = listing.reference;
  const logicalPath = `/listings/${encodeURIComponent(reference)}`;
  const canonical = `${origin}${localizePath(logicalPath, language)}`;
  const title = `${name} — ${reference} | VELORA`;
  const year = listing.modelYear != null ? String(listing.modelYear) : null;
  const description = interpolate(
    dict[year != null ? 'seo.listing.description' : 'seo.listing.descriptionNoYear'],
    { title: name, reference, year: year ?? '' }
  );
  const images = listing.images
    .map((image) => mediaUrl(image.file))
    .filter((file) => file.length > 0)
    .map((file) => absoluteUrl(origin, file));

  const vehicleLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    '@id': canonical,
    name,
    model,
    sku: reference,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...(year ? { modelDate: year } : {}),
    ...(images.length > 0 ? { image: images } : {})
    // Deliberately no offers/price and no VIN: the price is a reference figure only.
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'VELORA', item: `${origin}${localizePath('/', language)}` },
      {
        '@type': 'ListItem',
        position: 2,
        name: dict['header.nav.catalog'],
        item: `${origin}${localizePath('/catalog', language)}`
      },
      { '@type': 'ListItem', position: 3, name: `${name} — ${reference}`, item: canonical }
    ]
  };

  return {
    title,
    description,
    canonical,
    alternates: alternatesFor(origin, logicalPath),
    robots: 'index,follow',
    og: {
      type: 'website',
      siteName: 'VELORA',
      title,
      description,
      url: canonical,
      locale,
      ...(images[0] ? { image: images[0] } : {})
    },
    twitterCard: images[0] ? 'summary_large_image' : 'summary',
    jsonLd: [
      { id: 'listing-jsonld', value: vehicleLd },
      { id: 'listing-breadcrumb-jsonld', value: breadcrumb }
    ]
  };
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

/** Minimal article shape needed for crawler metadata (public reading payload). */
export interface ArticleSeoSource {
  slug: string;
  title: string;
  summary: string | null;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  availableLocales: string[];
}

/** Head for the public article index (`/articles`), backed by the `content.articles` flag gate. */
export function buildArticlesSeoHead(originInput: string | undefined, language: Language): SeoHeadModel {
  const origin = normalizeOrigin(originInput);
  const dict = messages[language];
  const canonical = `${origin}${localizePath('/articles', language)}`;
  return staticHead(origin, '/articles', language, dict['seo.articles.title'], dict['seo.articles.description'], [
    {
      id: 'articles-collection-jsonld',
      value: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: dict['header.nav.articles'],
        description: dict['seo.articles.description'],
        url: canonical,
        inLanguage: language
      }
    },
    {
      id: 'articles-breadcrumb-jsonld',
      value: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'VELORA', item: `${origin}${localizePath('/', language)}` },
          { '@type': 'ListItem', position: 2, name: dict['header.nav.articles'], item: canonical }
        ]
      }
    }
  ]);
}

/**
 * Head for one public article. All fields come from the Content API (title, summary, dates,
 * locale availability) — nothing is invented for crawlers. Images are omitted because the
 * public article DTO carries no verified cover media.
 */
export function buildArticleSeoHead(
  originInput: string | undefined,
  language: Language,
  article: ArticleSeoSource
): SeoHeadModel {
  const origin = normalizeOrigin(originInput);
  const dict = messages[language];
  const locale = language === 'fa' ? 'fa_IR' : 'en_US';
  const logicalPath = `/articles/${encodeURIComponent(article.slug)}`;
  const canonical = `${origin}${localizePath(logicalPath, language)}`;
  const title = `${article.title} | VELORA`;
  const description = article.summary?.trim() || dict['seo.articles.description'];
  const articlesUrl = `${origin}${localizePath('/articles', language)}`;
  const articleLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': canonical,
    headline: article.title,
    description,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: language,
    mainEntityOfPage: canonical,
    publisher: { '@type': 'Organization', name: 'VELORA' }
  };
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'VELORA', item: `${origin}${localizePath('/', language)}` },
      { '@type': 'ListItem', position: 2, name: dict['header.nav.articles'], item: articlesUrl },
      { '@type': 'ListItem', position: 3, name: article.title, item: canonical }
    ]
  };
  return {
    title,
    description,
    canonical,
    alternates: alternatesFor(origin, logicalPath),
    robots: 'index,follow',
    og: {
      type: 'article',
      siteName: 'VELORA',
      title,
      description,
      url: canonical,
      locale
    },
    twitterCard: 'summary',
    jsonLd: [
      { id: 'article-jsonld', value: articleLd },
      { id: 'article-breadcrumb-jsonld', value: breadcrumb }
    ]
  };
}

function breadcrumbJsonLd(origin: string, language: Language, pageName: string, pageUrl: string): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'VELORA', item: `${origin}${localizePath('/', language)}` },
      { '@type': 'ListItem', position: 2, name: pageName, item: pageUrl }
    ]
  };
}

function staticHead(
  origin: string,
  logicalPath: string,
  language: Language,
  title: string,
  description: string,
  jsonLd: SeoJsonLdModel[] = []
): SeoHeadModel {
  const canonical = `${origin}${localizePath(logicalPath, language)}`;
  const locale = language === 'fa' ? 'fa_IR' : 'en_US';
  return {
    title,
    description,
    canonical,
    alternates: alternatesFor(origin, logicalPath),
    robots: 'index,follow',
    og: {
      type: 'website',
      siteName: 'VELORA',
      title,
      description,
      url: canonical,
      locale,
      image: `${origin}/og-image.png`
    },
    twitterCard: 'summary_large_image',
    jsonLd
  };
}

/**
 * Builds the crawler-facing head for a prerendered route (ADR-003). All copy comes from
 * `messages.ts`; vehicle artifacts come from the B-08 SEO endpoint so there is one source
 * of truth for JSON-LD, breadcrumbs and hreflang alternates. Paths are locale-aware:
 * `/...` is Persian and `/en/...` is English, with reciprocal canonical/hreflang URLs.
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
  const logicalPath = stripLocalePrefix(pathname || '/');

  const vehicleMatch = /^\/vehicles\/([^/]+)\/?$/.exec(logicalPath);
  if (vehicleMatch) {
    const vehicle = data?.vehicle;
    const requestedSlug = decodeURIComponent(vehicleMatch[1] ?? '');
    if (vehicle && vehicle.detail.card.seo.slug === requestedSlug) {
      return vehicleHead(origin, vehicle, locale);
    }
  }

  const listingMatch = /^\/listings\/([^/]+)\/?$/.exec(logicalPath);
  if (listingMatch) {
    const listing = data?.listing;
    const requestedReference = decodeURIComponent(listingMatch[1] ?? '');
    if (listing && listing.dto.reference === requestedReference) {
      return buildListingSeoHead(origin, language, listing.dto);
    }
  }

  if (logicalPath === '/' || logicalPath === '') {
    const canonical = `${origin}${localizePath('/', language)}`;
    return staticHead(origin, '/', language, dict['seo.home.title'], dict['seo.home.description'], [
      {
        id: 'website-jsonld',
        value: {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'VELORA',
          url: canonical,
          inLanguage: language
        }
      }
    ]);
  }

  if (logicalPath === '/catalog' || logicalPath === '/catalog/') {
    const canonical = `${origin}${localizePath('/catalog', language)}`;
    return staticHead(origin, '/catalog', language, dict['seo.catalog.title'], dict['seo.catalog.description'], [
      {
        id: 'breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, language, dict['header.nav.catalog'], canonical)
      }
    ]);
  }

  if (logicalPath === '/about' || logicalPath === '/about/') {
    const canonical = `${origin}${localizePath('/about', language)}`;
    return staticHead(origin, '/about', language, dict['seo.about.title'], dict['seo.about.description'], [
      {
        id: 'breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, language, dict['header.nav.about'], canonical)
      }
    ]);
  }

  if (logicalPath === '/articles' || logicalPath === '/articles/') {
    return buildArticlesSeoHead(origin, language);
  }

  const articleMatch = /^\/articles\/([^/]+)\/?$/.exec(logicalPath);
  if (articleMatch) {
    const requestedSlug = decodeURIComponent(articleMatch[1] ?? '');
    const article = data?.article?.article;
    if (article && article.slug === requestedSlug) {
      return buildArticleSeoHead(origin, language, article);
    }
    // Non-prerendered article paths (client-side fetch/unknown slug): until the article
    // arrives the document uses the index metadata with noindex so a crawler never indexes
    // a title invented before the fetch.
    return {
      ...buildArticlesSeoHead(origin, language),
      robots: 'noindex,follow'
    };
  }

  if (logicalPath === '/compare' || logicalPath === '/compare/') {
    const canonical = `${origin}${localizePath('/compare', language)}`;
    return staticHead(origin, '/compare', language, dict['seo.compare.title'], dict['seo.compare.description'], [
      {
        id: 'compare-breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, language, dict['compare.title'], canonical)
      }
    ]);
  }

  if (logicalPath === '/offline' || logicalPath === '/offline/') {
    const canonical = `${origin}${localizePath('/offline', language)}`;
    return staticHead(origin, '/offline', language, dict['seo.offline.title'], dict['seo.offline.description'], [
      {
        id: 'offline-breadcrumb-jsonld',
        value: breadcrumbJsonLd(origin, language, dict['offline.title'], canonical)
      }
    ]);
  }

  return {
    ...staticHead(origin, '/', language, dict['seo.notFound.title'], dict['seo.notFound.description']),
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
