import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import {
  buildFieldErrorSummary,
  focusFormField,
  formFieldId,
  type FieldErrors
} from './formValidation';

interface FormErrorSummaryProps {
  idPrefix: string;
  fieldErrors: FieldErrors;
  order: readonly string[];
  labels: Record<string, MessageKey>;
  /** Generic/form-level message (e.g. a server detail that maps to no field). */
  formError?: string | null;
  className?: string;
}

/**
 * Shared error summary: announces field errors once (`role="alert"`), lists
 * every invalid field with a label + message (never color-only) and links each
 * entry to its input so keyboard users can jump to and focus it.
 */
export function FormErrorSummary({
  idPrefix,
  fieldErrors,
  order,
  labels,
  formError,
  className
}: FormErrorSummaryProps) {
  const { t } = useI18n();
  const items = buildFieldErrorSummary(fieldErrors, order, labels);
  if (items.length === 0 && !formError) return null;

  return (
    <div className={`auth-error form-error-summary${className ? ` ${className}` : ''}`} role="alert">
      {items.length > 0 ? (
        <>
          <p className="form-error-summary-title">{t('form.error.summaryTitle')}</p>
          <ul className="form-error-summary-list">
            {items.map((item) => (
              <li key={item.field}>
                <a
                  href={`#${formFieldId(idPrefix, item.field)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    focusFormField(idPrefix, item.field);
                  }}
                >
                  <span className="form-error-summary-label">{t(item.labelKey)}</span>
                  {': '}
                  <span>{t(item.messageKey)}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {formError ? <p className="form-error-summary-form">{formError}</p> : null}
    </div>
  );
}
