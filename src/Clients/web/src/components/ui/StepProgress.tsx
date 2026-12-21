import { useId, type ReactNode } from 'react';

interface StepProgressProps {
  steps: string[];
  /** Zero-based index of the active step. `steps.length` means all are done. */
  current: number;
  label: string;
  className?: string;
}

/**
 * Accessible multi-step progress indicator. It reports position only; step
 * content and navigation stay with the page that owns the flow.
 */
export function StepProgress({ steps, current, label, className }: StepProgressProps) {
  const clamped = Math.min(Math.max(current, 0), steps.length);

  return (
    <nav className={className ? `step-progress ${className}` : 'step-progress'} aria-label={label}>
      <ol className="step-progress-list">
        {steps.map((step, index) => {
          const state = index < clamped ? 'done' : index === clamped ? 'current' : 'pending';
          return (
            <li
              key={`${step}-${index}`}
              className={`step-progress-item is-${state}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="step-progress-marker" aria-hidden="true">
                {state === 'done' ? (
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3.2 8.4 6.4 11.4 12.8 4.8" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <span className="step-progress-label">{step}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

interface SegmentedProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: ReactNode }[];
  label: string;
}

/** Small reusable segmented control used inside preference panels. */
export function SegmentedControl({ value, onChange, options, label }: SegmentedProps) {
  const id = useId();
  return (
    <div className="pref-segment" role="group" aria-label={label} id={id}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'is-active' : undefined}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
