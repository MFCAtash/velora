import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { CompareDock } from './CompareDock';
import { Header } from './Header';
import { OnboardingTour } from './OnboardingTour';
import { ShortcutsDialog } from './ShortcutsDialog';
import { SkipLink } from './ui/SkipLink';
import { isEditableTarget, isModalOpen } from '../experience/keyboard';
import { startTour } from '../experience/onboarding';
import { openShortcuts } from '../experience/shortcuts';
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

  // `?tour=1` opens the replayable tour once and is removed from the address bar so a
  // refresh does not reopen it. A plain `?` (not while typing or inside another dialog)
  // opens the discoverable shortcut reference.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tour') === '1') {
      startTour();
      params.delete('tour');
      const query = params.toString();
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      );
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const isHelpKey = event.key === '?' || (event.shiftKey && event.key === '/');
      if (!isHelpKey || isEditableTarget(event.target) || isModalOpen()) return;
      event.preventDefault();
      openShortcuts();
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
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
      <OnboardingTour />
      <ShortcutsDialog />
    </>
  );
}
