import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mergeDescribedBy, resolveControlState, type ControlState } from './controlState';
import { Field } from './Field';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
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
  ref?: Ref<HTMLTextAreaElement>;
}

/** Shared multiline text control with the same field/state contract as `Input`. */
export function Textarea({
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
  required,
  disabled,
  className,
  ref,
  readOnly,
  onChange,
  ...rest
}: TextareaProps) {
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
  ) : null;

  const control = (
    <div
      className="ui-control-wrap"
      data-control="textarea"
      data-state={computedState}
      data-has-end={endSlot ? 'true' : undefined}
    >
      <textarea
        ref={ref}
        id={controlId}
        {...rest}
        className={['ui-textarea', className].filter(Boolean).join(' ')}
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
