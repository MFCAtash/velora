import type { Language } from './messages';

/**
 * Locale-aware URL scheme (ADR-003): Persian lives at the root (`/`, `/catalog`, ...)
 * and English lives under `/en` (`/en`, `/en/catalog`, ...). Every public page is
 * prerendered under both paths so crawlers receive complete HTML in either language
 * without relying on client-side switching.
 */
export const ENGLISH_PREFIX = '/en';

export function languageFromPath(pathname: string): Language {
  return pathname === ENGLISH_PREFIX || pathname.startsWith(`${ENGLISH_PREFIX}/`) ? 'en' : 'fa';
}

export function stripLocalePrefix(pathname: string): string {
  if (pathname === ENGLISH_PREFIX) return '/';
  if (pathname.startsWith(`${ENGLISH_PREFIX}/`)) {
    const rest = pathname.slice(ENGLISH_PREFIX.length);
    return rest === '' ? '/' : rest;
  }
  return pathname || '/';
}

export function englishPath(path: string): string {
  const logical = stripLocalePrefix(path || '/');
  if (logical === '/') return ENGLISH_PREFIX;
  return `${ENGLISH_PREFIX}${logical.startsWith('/') ? '' : '/'}${logical}`;
}

/**
 * Localizes an internal absolute path to the requested language, preserving its query
 * and hash. Idempotent: a path already carrying `/en` is normalized instead of doubled.
 * External URLs and non-absolute targets are returned untouched.
 */
export function localizePath(to: string, language: Language): string {
  if (!to.startsWith('/') || to.startsWith('//')) return to;

  const hashIndex = to.indexOf('#');
  const hash = hashIndex >= 0 ? to.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? to.slice(0, hashIndex) : to;
  const queryIndex = withoutHash.indexOf('?');
  const search = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
  const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const logical = stripLocalePrefix(pathname || '/');

  if (language === 'fa') return `${logical}${search}${hash}`;
  return `${englishPath(logical)}${search}${hash}`;
}

export interface LocationParts {
  pathname: string;
  search: string;
  hash: string;
}

/** Builds the same page in another language, dropping the legacy `?lang=` parameter. */
export function switchLanguageLocation(location: LocationParts, language: Language): string {
  const params = new URLSearchParams(location.search);
  params.delete('lang');
  const path = localizePath(stripLocalePrefix(location.pathname), language);
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}${location.hash}`;
}
