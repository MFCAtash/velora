/**
 * Responsive image helper for referenced seed media. The Vite media plugin emits WebP
 * variants at `/media/optimized/{width}/{raw|curated}/{name}.webp`; anything else
 * (processed uploads, remote URLs, non-image paths) is returned untouched.
 */
export const DEFAULT_MEDIA_WIDTHS = [320, 640, 1080] as const;
export const THUMB_MEDIA_WIDTHS = [320, 640] as const;

export interface ResponsiveImage {
  src: string;
  srcSet?: string;
}

const localMediaPattern = /^\/media\/(raw|curated)\/(.+)\.(?:jpe?g|png|webp|avif)$/i;

/**
 * Normalizes a stored media reference into a browser URL. Listing image rows use paths
 * relative to the media root (`curated/…`), while catalog media and uploads are already
 * absolute (`/media/…` or an http(s) URL); anything else is left untouched.
 */
export function mediaUrl(file: string | null | undefined): string {
  const value = (file ?? '').trim();
  if (!value) return '';
  if (value.startsWith('/') || /^https?:\/\//i.test(value)) return value;
  return `/media/${value}`;
}

export function optimizedMediaUrl(src: string, width: number): string {
  const match = localMediaPattern.exec(src);
  if (!match) return src;
  return `/media/optimized/${width}/${match[1]}/${match[2]}.webp`;
}

export function responsiveImage(
  src: string,
  widths: readonly number[] = DEFAULT_MEDIA_WIDTHS
): ResponsiveImage {
  if (!localMediaPattern.test(src) || widths.length === 0) return { src };
  const srcSet = widths.map((width) => `${optimizedMediaUrl(src, width)} ${width}w`).join(', ');
  const fallbackWidth = widths[widths.length - 1] as number;
  return { src: optimizedMediaUrl(src, fallbackWidth), srcSet };
}
