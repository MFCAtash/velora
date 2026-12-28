import { useEffect, useState } from 'react';
import { blurhashToDataUrl } from './blurhash';

/**
 * Decodes a BlurHash placeholder after mount (never during SSR) and returns a data URL.
 * Returns null until the placeholder for the current hash is decoded, so server and first
 * client render match exactly and a previous vehicle's placeholder is never shown.
 */
export function useBlurhashPlaceholder(hash: string | null): string | null {
  const [decoded, setDecoded] = useState<{ hash: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!hash) return;
    let active = true;
    // Defer one frame so placeholder decode never competes with the hero image fetch.
    const timer = window.setTimeout(() => {
      if (active) setDecoded({ hash, url: blurhashToDataUrl(hash) });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hash]);

  return hash && decoded?.hash === hash ? decoded.url : null;
}
