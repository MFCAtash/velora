import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/useI18n';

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
  const titleId = useId();
  const inputId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
  }, [open, onCancel]);

  if (!open) return null;

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (required && !value.trim()) return;
    onConfirm(value.trim());
  }

  return (
    <div
      className="step-up-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="step-up-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>{title}</h2>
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
      </div>
    </div>
  );
}
