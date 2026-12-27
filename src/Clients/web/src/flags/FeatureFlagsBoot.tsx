import { useEffect } from 'react';
import { ensureFeatureFlags } from './featureFlags';

/**
 * Mounted once at the app root. Loads the public allowlist snapshot and rechecks it after the
 * short TTL on tab focus/visibility so a server-side kill switch is observed without storage.
 */
export function FeatureFlagsBoot() {
  useEffect(() => {
    void ensureFeatureFlags();

    const recheck = (): void => {
      if (document.visibilityState === 'visible') void ensureFeatureFlags();
    };
    const onFocus = (): void => {
      void ensureFeatureFlags();
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  return null;
}
