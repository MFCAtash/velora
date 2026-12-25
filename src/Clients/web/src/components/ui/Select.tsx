import { useId, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mergeDescribedBy, resolveControlState, type ControlState } from './controlState';
import { Field } from './Field';

export interface SelectOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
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
  placeholder?: ReactNode;
  emptyLabel?: ReactNode;
  options?: ReadonlyArray<SelectOption>;
  ref?: Ref<HTMLSelectElement>;
}

/**
 * Shared select. When no options are supplied (or `options` is empty) the
 * control renders the `empty` state as a disabled select with a visible
 * "no options" label instead of an unlabeled blank control.
 */
export function Select({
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
  placeholder,
  emptyLabel,
  options,
  required,
  disabled,
  className,
  ref,
  children,
  onChange,
  ...rest
}: SelectProps) {
  const { t } = useI18n();
  const autoId = useId();
  const controlId = id ?? autoId;
  const hasOptions = options ? options.length > 0 : Boolean(children);
  const isEmpty = !hasOptions;
  const computedState =
    state ?? resolveControlState({ disabled, loading, error, success, empty: isEmpty });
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
  const controlDisabled =
    Boolean(disabled) || computedState === 'disabled' || computedState === 'empty' || busy;

  const control = (
    <div
      className="ui-control-wrap"
      data-control="select"
      data-state={computedState}
      data-has-end={endSlot ? 'true' : undefined}
    >
      <select
        ref={ref}
        id={controlId}
        {...rest}
        className={['ui-select', className].filter(Boolean).join(' ')}
        required={required}
        disabled={controlDisabled}
        aria-busy={busy ? true : rest['aria-busy']}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        data-state={computedState}
        onChange={onChange}
      >
        {isEmpty ? (
          <option value="">{emptyLabel ?? t('control.select.empty')}</option>
        ) : (
          <>
            {placeholder ? <option value="">{placeholder}</option> : null}
            {options
              ? options.map((option) => (
                  <option key={option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </option>
                ))
              : children}
          </>
        )}
      </select>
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
