import type { ReactNode } from 'react';
import type { ControlState } from './controlState';

export interface FieldMessageProps {
  hint?: ReactNode;
  error?: ReactNode;
  success?: ReactNode;
  hintId?: string;
  errorId?: string;
  successId?: string;
}

/**
 * Shared field messages. Hints and success copy are linked through
 * `aria-describedby`; errors use the same `.field-error` + icon contract as the
 * existing advanced-form foundation so validation styling stays consistent.
 */
export function FieldMessages({ hint, error, success, hintId, errorId, successId }: FieldMessageProps) {
  return (
    <>
      {hint ? (
        <p className="ui-field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field-error ui-field-error" id={errorId}>
          <span className="field-error-icon" aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
      {success ? (
        <p className="ui-field-success" id={successId}>
          <span className="ui-field-success-icon" aria-hidden="true">✓</span>
          <span>{success}</span>
        </p>
      ) : null}
    </>
  );
}

export interface FieldProps extends FieldMessageProps {
  /** ID of the control this field labels. */
  id: string;
  label?: ReactNode;
  /** Optional class for the label element (for example compact panel labels). */
  labelClassName?: string;
  /** Keep the label available to assistive tech without showing it. */
  hideLabel?: boolean;
  required?: boolean;
  state?: ControlState;
  className?: string;
  children: ReactNode;
}

/**
 * Layout wrapper for a labelled form control and its hint/error/success
 * messages. `id`, `errorId`, `hintId` and `successId` are caller-controlled so
 * existing validation links (for example `alert-rule-name-error`) stay stable.
 */
export function Field({
  id,
  label,
  labelClassName,
  hideLabel = false,
  hint,
  error,
  success,
  required = false,
  state = 'idle',
  className,
  hintId,
  errorId,
  successId,
  children
}: FieldProps) {
  return (
    <div
      className={`form-field ui-field-group${className ? ` ${className}` : ''}`}
      data-state={state}
      data-required={required ? 'true' : undefined}
    >
      {label ? (
        <label
          htmlFor={id}
          className={
            hideLabel ? 'visually-hidden' : labelClassName
          }
        >
          {label}
        </label>
      ) : null}
      {children}
      <FieldMessages
        hint={hint}
        error={error}
        success={success}
        hintId={hint ? (hintId ?? `${id}-hint`) : undefined}
        errorId={error ? (errorId ?? `${id}-error`) : undefined}
        successId={success ? (successId ?? `${id}-success`) : undefined}
      />
    </div>
  );
}
