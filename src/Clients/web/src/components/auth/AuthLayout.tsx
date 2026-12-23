import { useEffect, type ReactNode } from 'react';
import { Link } from '../../i18n/LocalizedLink';
import { Header } from '../Header';
import { SkipLink } from '../ui/SkipLink';
import { useI18n } from '../../i18n/useI18n';

/**
 * Shared, narrow shell for the identity pages. Every page renders the real site header so the
 * account area, theme and language switches stay consistent with the rest of the marketplace.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();

  // Same hydration marker as SiteLayout so browser checks and diagnostics wait for identity pages too.
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return (
    <>
      <SkipLink />
      <Header />
      <main id="main-content" tabIndex={-1} className="catalog shell auth-page">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle ? <p className="auth-subtitle">{subtitle}</p> : null}
          {children}
          <Link className="auth-back" to="/">{t('auth.backHome')}</Link>
        </div>
      </main>
    </>
  );
}
