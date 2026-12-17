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
