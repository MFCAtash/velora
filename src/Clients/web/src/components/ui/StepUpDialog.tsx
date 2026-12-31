import { useRef } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { Dialog } from './Dialog';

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
  /** Action failure shown inside the dialog while it stays open for a retry. */
  error?: string | null;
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
  busy = false,
  error = null
}: StepUpDialogProps) {
  const { t } = useI18n();
  const confirmRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={open}
      title={title}
      description={description}
      detail={detail}
      onClose={onCancel}
      busy={busy}
      state={busy ? 'loading' : error ? 'error' : 'idle'}
      status={!busy && error ? error : undefined}
      initialFocusRef={confirmRef}
    >
      <p className="step-up-note">{t('stepUp.note')}</p>
      <div className="step-up-actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          {t('stepUp.cancel')}
        </button>
        <button
          ref={confirmRef}
          type="button"
          className="button button-primary"
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? t('app.loading') : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
