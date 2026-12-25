import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mergeDescribedBy, resolveControlState, type ControlState } from './controlState';
import { Field } from './Field';

export interface RangeProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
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
  /** Visible value text rendered next to the track and exposed as `aria-valuetext`. */
  valueText?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Shared range slider. The current value is always rendered as text in an
 * `<output>` and mirrored to `aria-valuetext`, so meaning never depends on the
 * thumb position or color alone. Focus, disabled, loading and error states use
 * the same contract as the other shared controls.
 */
export function Range({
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
  onChange,
  valueText,
  ...rest
}: RangeProps) {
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

  const control = (
    <div className="ui-range-row" data-state={computedState}>
      <input
        ref={ref}
        id={controlId}
        {...rest}
        type="range"
        className={['ui-range', className].filter(Boolean).join(' ')}
        required={required}
        disabled={disabled || computedState === 'disabled' || computedState === 'loading'}
        aria-busy={busy ? true : rest['aria-busy']}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        aria-valuetext={rest['aria-valuetext'] ?? valueText}
        data-state={computedState}
        onChange={onChange}
      />
      {valueText != null ? (
        <output className="ui-range-value" htmlFor={controlId}>
          {valueText}
        </output>
      ) : null}
      {busy ? <span className="ui-control-spinner" aria-hidden="true" /> : null}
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
