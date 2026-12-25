import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mergeDescribedBy, resolveControlState, type ControlState } from './controlState';
import { FieldMessages } from './Field';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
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
  ref?: Ref<HTMLInputElement>;
}

/**
 * Shared checkbox with inline label and hint/error/success messages. It keeps
 * the legacy `.checkbox-field` class so existing layouts and selectors remain
 * intact while gaining the shared state/ARIA contract.
 */
export function Checkbox({
  id,
  label,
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
  ...rest
}: CheckboxProps) {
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

  return (
    <div
      className={`ui-checkbox${fieldClassName ? ` ${fieldClassName}` : ''}`}
      data-state={computedState}
    >
      <label className="checkbox-field" htmlFor={controlId}>
        {busy ? <span className="ui-control-spinner ui-checkbox-spinner" aria-hidden="true" /> : null}
        <input
          ref={ref}
          id={controlId}
          {...rest}
          type="checkbox"
          className={className}
          disabled={disabled || computedState === 'disabled' || busy}
          required={required}
          aria-busy={busy ? true : rest['aria-busy']}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          data-state={computedState}
          onChange={onChange}
        />
        <span className={hideLabel ? 'visually-hidden' : 'ui-checkbox-label'}>{label}</span>
      </label>
      <FieldMessages
        hint={effectiveHint}
        error={error}
        success={success}
        hintId={resolvedHintId}
        errorId={resolvedErrorId}
        successId={resolvedSuccessId}
      />
    </div>
  );
}
