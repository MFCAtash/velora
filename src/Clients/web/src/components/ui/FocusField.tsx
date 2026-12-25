import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { Input } from './Input';

interface FocusFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Visually hidden label so the field keeps an accessible name. */
  label?: string;
  /** Optional leading glyph (for example a search icon). */
  leading?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Legacy gallery wrapper kept for the style guide: a text input inside the
 * `.ui-field` halo surface, now backed by the shared `Input` control so states,
 * labels and described-by wiring follow the same contract as every other form.
 */
export function FocusField({ label, leading, className, ref, ...rest }: FocusFieldProps) {
  return (
    <Input
      ref={ref}
      label={label}
      hideLabel={Boolean(label)}
      leading={leading}
      fieldClassName={className ? `ui-field ${className}` : 'ui-field'}
      {...rest}
    />
  );
}
