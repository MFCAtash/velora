import { mediaUrl, responsiveImage } from './media';

export interface VehicleMediaVariant {
  src: string;
  width: number;
  height: number;
}

export interface VehicleImageMeta {
  src: string;
  alt: string;
  verified?: boolean;
  accentColor?: string | null;
  blurhash?: string | null;
  variants?: Record<string, VehicleMediaVariant> | null;
  exifRemoved?: boolean;
}

export interface VehicleImagePresentation {
  src: string;
  srcSet?: string;
  accentColor: string | null;
  blurhash: string | null;
  widths: number[];
}

const accentPattern = /^#[0-9a-f]{6}$/i;

/** Only server-supplied `#RRGGBB` accents are accepted; anything else is ignored. */
export function safeAccentColor(value: string | null | undefined): string | null {
  const candidate = (value ?? '').trim();
  return accentPattern.test(candidate) ? candidate : null;
}

/** Validates the BlurHash alphabet and size flag before handing it to the decoder. */
export function safeBlurhash(value: string | null | undefined): string | null {
  const candidate = (value ?? '').trim();
  if (candidate.length < 6 || candidate.length > 128) return null;
  if (!/^[0-9A-Za-z#$%*+,\-.:;=?@[\]^_{|}~]+$/.test(candidate)) return null;
  const first = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~'.indexOf(candidate[0] as string);
  if (first < 0) return null;
  const sizeFlag = first;
  const numX = (sizeFlag % 9) + 1;
  const numY = Math.floor(sizeFlag / 9) + 1;
  if (numX < 1 || numX > 9 || numY < 1 || numY > 9) return null;
  return candidate;
}

/**
 * Single source of truth for presenting a Catalog vehicle image. When the media pipeline
 * emitted processed variants they become the responsive `srcSet`; otherwise local seed media
 * falls back to the deterministic `/media/optimized/...` helper. Accent colour and BlurHash
 * are passed through only after validation so an untrusted row cannot inject CSS or work.
 */
export function presentVehicleImage(
  image: VehicleImageMeta,
  fallbackWidths: readonly number[] = [320, 640, 1080]
): VehicleImagePresentation {
  const src = mediaUrl(image.src);
  const processed = Object.values(image.variants ?? {})
    .filter((variant) => typeof variant?.src === 'string' && variant.src.trim() !== '' && Number.isFinite(variant.width))
    .sort((left, right) => left.width - right.width);
  const base = processed.length > 0
    ? {
        src: mediaUrl(processed[processed.length - 1]?.src),
        srcSet: processed
          .filter((variant) => variant.width > 0)
          .map((variant) => `${mediaUrl(variant.src)} ${variant.width}w`)
          .join(', ') || undefined,
        widths: processed.map((variant) => variant.width)
      }
    : (() => {
        const fallback = responsiveImage(src, fallbackWidths);
        return {
          src: fallback.src,
          srcSet: fallback.srcSet,
          widths: [...fallbackWidths]
        };
      })();

  return {
    ...base,
    accentColor: safeAccentColor(image.accentColor),
    blurhash: safeBlurhash(image.blurhash)
  };
}

export function mediaAccentStyle(accent: string | null): Record<string, string> | undefined {
  return accent ? { '--media-accent': accent } : undefined;
}
