import { useId, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { Dialog } from './Dialog';

interface TextPromptDialogProps {
  open: boolean;
  title: string;
  label: string;
  confirmLabel: string;
  initialValue?: string;
  required?: boolean;
  maxLength?: number;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

/**
 * Accessible text-prompt dialog used in place of `window.prompt`: the field is labelled,
 * focus moves into the dialog on open and returns on close, Escape cancels and Tab is trapped.
 * The caller still owns the server action and any validation feedback after submit.
 */
export function TextPromptDialog({
  open,
  title,
  label,
  confirmLabel,
  initialValue = '',
  required = false,
  maxLength = 200,
  onConfirm,
  onCancel
}: TextPromptDialogProps) {
  const { t } = useI18n();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (required && !value.trim()) return;
    onConfirm(value.trim());
  }

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      initialFocusRef={inputRef}
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor={inputId}>
          <span>{label}</span>
          <input
            ref={inputRef}
            id={inputId}
            value={value}
            maxLength={maxLength}
            required={required}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className="step-up-actions">
          <button type="button" className="button" onClick={onCancel}>
            {t('stepUp.cancel')}
          </button>
          <button type="submit" className="button button-primary" disabled={required && !value.trim()}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
