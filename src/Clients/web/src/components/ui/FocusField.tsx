import type { InputHTMLAttributes, ReactNode, Ref } from 'react';

interface FocusFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Visually hidden label so the field keeps an accessible name. */
  label?: string;
  /** Optional leading glyph (for example a search icon). */
  leading?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** Text input wrapped in a label that grows a gold halo on focus. */
export function FocusField({ label, leading, className, ref, ...rest }: FocusFieldProps) {
  return (
    <label className={className ? `ui-field ${className}` : 'ui-field'}>
      {label ? <span className="visually-hidden">{label}</span> : null}
      {leading ? <span className="ui-field-leading" aria-hidden="true">{leading}</span> : null}
      <input ref={ref} {...rest} />
    </label>
  );
}
