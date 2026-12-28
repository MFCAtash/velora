import { useEffect, useState } from 'react';
import { blurhashToDataUrl } from './blurhash';

/**
 * Decodes a BlurHash placeholder after mount (never during SSR) and returns a data URL.
 * Returns null until decoded so server and first client render match exactly.
 */
export function useBlurhashPlaceholder(hash: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hash) {
      setUrl(null);
      return;
    }
    let active = true;
    // Defer one frame so placeholder decode never competes with the hero image fetch.
    const timer = window.setTimeout(() => {
      if (active) setUrl(blurhashToDataUrl(hash));
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hash]);

  return hash ? url : null;
}
