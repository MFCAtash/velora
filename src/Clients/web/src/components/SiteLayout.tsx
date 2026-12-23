import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { CompareDock } from './CompareDock';
import { Header } from './Header';
import { SkipLink } from './ui/SkipLink';
import { useI18n } from '../i18n/useI18n';

/**
 * Chrome shared by every public page: site header, page content, footer and the compare tray.
 * Identity pages keep their own `AuthLayout`, which renders the same `Header`.
 */
export function SiteLayout() {
  const { t } = useI18n();

  // Marks the document once the prerendered tree has hydrated (browser verification and
  // diagnostics wait on it; hydration itself is scheduled after LCP by `main.tsx`).
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return (
    <>
      <SkipLink />
      <Header />
      <Outlet />
      <footer className="site-footer">
        <div className="shell footer-inner">
          <p>{t('footer.note')}</p>
          <p>{t('footer.stack')}</p>
        </div>
      </footer>
      <CompareDock />
    </>
  );
}
