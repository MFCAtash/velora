import { useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api/sdk';
import { AuthContext } from '../../auth/authContext';
import {
  clearAllPreferences,
  clearPreferenceCategory,
  preferenceCategories,
  type PreferenceCategoryId
} from '../../experience/cookieInventory';
import { clearServerDrafts } from '../../forms/serverDraftTransport';
import { useI18n } from '../../i18n/useI18n';

interface PrivacyCenterProps {
  open: boolean;
  onClose: () => void;
}

type ClearStatus =
  | { kind: 'idle' }
  | { kind: 'category'; categoryId: PreferenceCategoryId }
  | { kind: 'all' }
  | { kind: 'error' };

/**
 * Accessible Privacy Center. It lists only the allowlisted first-party
 * preference cookies from `cookieInventory` and clears them through the same
 * public store reset functions the UI uses. Signed-in users also clear their
 * server-backed form drafts (alerts, purchase requests and seller submissions),
 * so no draft survives only on the server after a privacy reset. HttpOnly
 * session cookies are not accessible here and are explicitly documented as
 * outside this inventory.
 */
export function PrivacyCenter({ open, onClose }: PrivacyCenterProps) {
  const { t } = useI18n();
  // Optional context: Storybook renders the dialog without the app AuthProvider.
  const auth = useContext(AuthContext);
  const signedIn = Boolean(auth?.user);
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [status, setStatus] = useState<ClearStatus>({ kind: 'idle' });
  const [busy, setBusy] = useState<PreferenceCategoryId | 'all' | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open]);

  function handleClose(): void {
    setStatus({ kind: 'idle' });
    setBusy(null);
    onClose();
  }

  async function clearCategory(categoryId: PreferenceCategoryId): Promise<void> {
    if (busy !== null) return;
    setBusy(categoryId);
    clearPreferenceCategory(categoryId);
    if (categoryId === 'drafts' && signedIn) {
      const result = await clearServerDrafts(api);
      if (!result.ok) {
        setBusy(null);
        setStatus({ kind: 'error' });
        return;
      }
    }
    setBusy(null);
    setStatus({ kind: 'category', categoryId });
  }

  async function clearAll(): Promise<void> {
    if (busy !== null) return;
    setBusy('all');
    clearAllPreferences();
    if (signedIn) {
      const result = await clearServerDrafts(api);
      if (!result.ok) {
        setBusy(null);
        setStatus({ kind: 'error' });
        return;
      }
    }
    setBusy(null);
    setStatus({ kind: 'all' });
  }

  if (!open) return null;

  const clearedCategory =
    status.kind === 'category'
      ? preferenceCategories.find((category) => category.id === status.categoryId)
      : undefined;
  const statusText =
    status.kind === 'error'
      ? t('privacy.clearFailed')
      : status.kind === 'all'
        ? t('privacy.clearedAll')
        : clearedCategory
          ? t('privacy.cleared', { category: t(clearedCategory.labelKey) })
          : t('privacy.statusIdle');

  const content = (
    <div
      className="privacy-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        className="privacy-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <div className="privacy-head">
          <h2 id={titleId}>{t('privacy.title')}</h2>
          <button ref={closeRef} type="button" className="privacy-close" onClick={handleClose}>
            {t('privacy.close')}
          </button>
        </div>
        <p id={descriptionId} className="privacy-intro">
          {t('privacy.intro')}
        </p>

        <ul className="privacy-list" tabIndex={0} aria-label={t('privacy.cookiesLabel')}>
          {preferenceCategories.map((category) => (
            <li key={category.id} className="privacy-item" data-privacy-category={category.id}>
              <div className="privacy-item-copy">
                <h3>{t(category.labelKey)}</h3>
                <p>{t(category.descriptionKey)}</p>
                <ul
                  className="privacy-cookie-list"
                  aria-label={`${t('privacy.cookiesLabel')}: ${t(category.labelKey)}`}
                >
                  {category.cookieNames.map((cookieName) => (
                    <li key={cookieName}>
                      <code>{cookieName}</code>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                data-privacy-clear={category.id}
                aria-label={`${t('privacy.clearCategory')} — ${t(category.labelKey)}`}
                disabled={busy !== null}
                onClick={() => void clearCategory(category.id)}
              >
                {t('privacy.clearCategory')}
              </button>
            </li>
          ))}
        </ul>

        <p className="privacy-intro">{t('privacy.note')}</p>
        <div className="privacy-actions">
          <button
            type="button"
            data-privacy-clear-all="true"
            disabled={busy !== null}
            onClick={() => void clearAll()}
          >
            {t('privacy.clearAll')}
          </button>
          <p className="privacy-status" role="status" aria-live="polite" data-privacy-status="true">
            {statusText}
          </p>
        </div>
      </div>
    </div>
  );

  // The preference panel lives inside the glass header, whose backdrop filter
  // creates a containing block for fixed descendants. Portaling the dialog to
  // <body> keeps the backdrop viewport-relative and avoids clipping/offset.
  return typeof document === 'undefined' ? content : createPortal(content, document.body);
}
