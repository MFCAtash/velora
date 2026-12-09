/**
 * Only same-origin, absolute-path redirects are allowed. This blocks open-redirect payloads such
 * as `//evil.example` or `https://evil.example` that arrive through `?returnTo=`.
 */
export function safeReturnTo(value: string | null, fallback = '/'): string {
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  return value;
}
