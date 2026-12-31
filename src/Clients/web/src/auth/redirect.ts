/**
 * Only same-origin, absolute-path redirects are allowed. This blocks open-redirect payloads such
 * as `//evil.example` or `https://evil.example` that arrive through `?returnTo=`.
 */
export function safeReturnTo(value: string | null, fallback = '/'): string {
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  // Reject backslashes and control characters: browsers normalize `\` to `/` for special
  // schemes, so `/\evil.example` would otherwise become a cross-origin URL.
  if (value.includes('\\')) return fallback;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return fallback;
  }
  try {
    const origin = typeof window === 'undefined' ? 'http://velora.local' : window.location.origin;
    const url = new URL(value, origin);
    if (url.origin !== origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
