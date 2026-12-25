import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mergeDescribedBy, resolveControlState, type ControlState } from './controlState';
import { Field } from './Field';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  labelClassName?: string;
  hint?: ReactNode;
  error?: ReactNode;
  success?: ReactNode;
  hideLabel?: boolean;
  state?: ControlState;
  hintId?: string;
  errorId?: string;
  successId?: string;
  fieldClassName?: string;
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Shared text input with label, hint, error/success messages and the full
 * idle/loading/empty/error/success/disabled state matrix. Loading keeps the
 * value visible, marks the control busy and exposes a text hint so the state
 * is never communicated by color alone.
 */
export function Input({
  id,
  label,
  labelClassName,
  hint,
  error,
  success,
  hideLabel,
  state,
  hintId,
  errorId,
  successId,
  fieldClassName,
  loading = false,
  leading,
  trailing,
  required,
  disabled,
  className,
  ref,
  readOnly,
  onChange,
  ...rest
}: InputProps) {
  const { t } = useI18n();
  const autoId = useId();
  const controlId = id ?? autoId;
  const computedState = resolveControlState({ state, disabled, loading, error, success });
  const busy = computedState === 'loading';
  const effectiveHint = busy ? (
    hint ? (
      <>
        {t('control.loading')} — {hint}
      </>
    ) : (
      t('control.loading')
    )
  ) : (
    hint
  );
  const resolvedHintId = effectiveHint ? (hintId ?? `${controlId}-hint`) : undefined;
  const resolvedErrorId = error ? (errorId ?? `${controlId}-error`) : undefined;
  const resolvedSuccessId = success ? (successId ?? `${controlId}-success`) : undefined;
  const describedBy = mergeDescribedBy(
    rest['aria-describedby'],
    resolvedHintId,
    resolvedErrorId,
    resolvedSuccessId
  );
  const invalid = rest['aria-invalid'] ?? (computedState === 'error' ? true : undefined);
  const endSlot = busy ? (
    <span className="ui-control-spinner" aria-hidden="true" />
  ) : computedState === 'success' ? (
    <span className="ui-control-state-icon" aria-hidden="true">✓</span>
  ) : trailing ? (
    trailing
  ) : null;

  const control = (
    <div
      className="ui-control-wrap"
      data-control="input"
      data-state={computedState}
      data-has-leading={leading ? 'true' : undefined}
      data-has-end={endSlot ? 'true' : undefined}
    >
      {leading ? (
        <span className="ui-control-leading" aria-hidden="true">
          {leading}
        </span>
      ) : null}
      <input
        ref={ref}
        id={controlId}
        {...rest}
        className={['ui-input', className].filter(Boolean).join(' ')}
        required={required}
        disabled={disabled || computedState === 'disabled'}
        readOnly={busy || readOnly}
        aria-busy={busy ? true : rest['aria-busy']}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        data-state={computedState}
        onChange={onChange}
      />
      {endSlot ? (
        <span className="ui-control-end" aria-hidden="true">
          {endSlot}
        </span>
      ) : null}
    </div>
  );

  return (
    <Field
      id={controlId}
      label={label}
      labelClassName={labelClassName}
      hideLabel={hideLabel}
      hint={effectiveHint}
      error={error}
      success={success}
      required={required}
      state={computedState}
      className={fieldClassName}
      hintId={hintId}
      errorId={errorId}
      successId={successId}
    >
      {control}
    </Field>
  );
}
