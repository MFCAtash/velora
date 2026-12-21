import { useEffect, useId, useRef } from 'react';
import { useI18n } from '../../i18n/useI18n';

interface StepUpDialogProps {
  open: boolean;
  title: string;
  description: string;
  /** Optional additional context (for example the action being confirmed). */
  detail?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

/**
 * Accessible confirmation dialog for sensitive actions. In this build it is a
 * UI confirmation gate only: it does not perform password, MFA or server-side
 * step-up authentication, and copy must not claim that it does. A real step-up
 * flow requires a backend endpoint and is tracked separately.
 */
export function StepUpDialog({
  open,
  title,
  description,
  detail,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false
}: StepUpDialogProps) {
  const { t } = useI18n();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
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
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="step-up-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="step-up-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        {detail ? <p className="step-up-detail">{detail}</p> : null}
        <p className="step-up-note">{t('stepUp.note')}</p>
        <div className="step-up-actions">
          <button type="button" className="button" onClick={onCancel} disabled={busy}>
            {t('stepUp.cancel')}
          </button>
          <button ref={confirmRef} type="button" className="button button-primary" onClick={onConfirm} disabled={busy}>
            {busy ? t('app.loading') : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
