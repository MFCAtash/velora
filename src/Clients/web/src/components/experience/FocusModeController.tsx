import { useEffect } from 'react';
import { useExperience } from '../../experience/experienceStore';
import { useI18n } from '../../i18n/useI18n';

/**
 * Global Focus Mode escape hatch: Escape exits unless a modal dialog is open,
 * and a visible button always provides a pointer/touch exit. Toggling focus
 * mode only changes a root attribute, so URL, scroll position and route state
 * are preserved.
 */
export function FocusModeController() {
  const { t } = useI18n();
  const { focusMode, setFocusMode } = useExperience();

  useEffect(() => {
    if (!focusMode) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return;
      event.preventDefault();
      setFocusMode(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [focusMode, setFocusMode]);

  if (!focusMode) return null;

  return (
    <button
      type="button"
      className="focus-exit"
      data-focus-exit="true"
      aria-keyshortcuts="Escape"
      onClick={() => setFocusMode(false)}
    >
      {t('experience.focus.exit')}
    </button>
  );
}
