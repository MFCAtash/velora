import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import type { DraftStatus } from './useFormDraft';

interface FormDraftBarProps {
  status: DraftStatus;
  messageKey: MessageKey | null;
  /** Storage-scope disclosure (cookie TTL vs memory-only for PII forms). */
  hintKey: MessageKey;
  canDiscard: boolean;
  onDiscard: () => void;
  className?: string;
}

/**
 * Draft status + discard control. The live region announces saved/restored/
 * blocked/error states in text (never color alone); the hint explains where the
 * draft lives so sensitive forms are honest about memory-only storage.
 */
export function FormDraftBar({
  status,
  messageKey,
  hintKey,
  canDiscard,
  onDiscard,
  className
}: FormDraftBarProps) {
  const { t } = useI18n();
  return (
    <div
      className={`form-draft-bar${className ? ` ${className}` : ''}`}
      data-draft-status={status}
      aria-label={t('form.draft.region')}
      role="group"
    >
      <div className="form-draft-copy">
        <p className="form-draft-status" role="status" aria-live="polite">
          {messageKey ? t(messageKey) : ''}
        </p>
        <p className="form-draft-hint">{t(hintKey)}</p>
      </div>
      {canDiscard ? (
        <button type="button" className="link-button form-draft-discard" onClick={onDiscard}>
          {t('form.draft.discard')}
        </button>
      ) : null}
    </div>
  );
}
