import { useEffect, type ReactNode } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { useI18n } from '../i18n/useI18n';
import { ensureFeatureFlags, isFlagSettled, refreshFeatureFlags, useFeatureFlags, type PublicFlagKey } from './featureFlags';

interface FeatureGateProps {
  flag: PublicFlagKey;
  children: ReactNode;
}

/**
 * Public feature-flag gate (P1): fail-closed while loading or on error, and a calm
 * "coming soon" surface when the server-evaluated flag is off. The fallback owns the
 * page `<main>` landmark so gated routes always expose exactly one skip-link target.
 */
export function FeatureGate({ flag, children }: FeatureGateProps) {
  const { t } = useI18n();
  const flags = useFeatureFlags();

  useEffect(() => {
    if (flags.status === 'idle') void ensureFeatureFlags();
  }, [flags.status]);

  if (!isFlagSettled(flags)) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell feature-gate-page">
        <div className="state-box" role="status">
          <p>{t('flag.loading')}</p>
        </div>
      </main>
    );
  }

  // Offline public-article reading (ADR-035): when the flag service is unreachable because the
  // browser is offline, the reader may render an explicitly saved public article from its own
  // opt-in cache. No server data is fetched and nothing is enabled while online.
  const offlineArticle =
    flag === 'content.articles' &&
    flags.status === 'error' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false;
  if (offlineArticle) return <>{children}</>;

  // A failed flag check is an error, not "coming soon": fail closed and let the user retry.
  if (flags.status === 'error') {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell feature-gate-page">
        <div className="state-box" role="alert">
          <h1>{t('flag.loadError.title')}</h1>
          <p>{t('flag.loadError.body')}</p>
          <button type="button" className="button button-primary" onClick={() => void refreshFeatureFlags()}>
            {t('flag.retry')}
          </button>
          <Link className="button" to="/">{t('flag.home')}</Link>
        </div>
      </main>
    );
  }

  if (!flags.flags[flag]) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell feature-gate-page">
        <div className="state-box">
          <h1>{t('flag.comingSoon.title')}</h1>
          <p>{t('flag.comingSoon.body')}</p>
          <Link className="button button-primary" to="/">{t('flag.home')}</Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
