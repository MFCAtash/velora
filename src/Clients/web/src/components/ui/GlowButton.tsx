import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react';
import type { ActionButtonStatus } from '../../experience/actionButtonState';
import { isActionLocked } from '../../experience/actionButtonState';
import { useSpotlight } from './useSpotlight';

export interface GlowButtonLabels {
  loading: ReactNode;
  success: ReactNode;
  error: ReactNode;
}

export interface GlowButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  children?: ReactNode;
  /** `solid` = filled halo call-to-action, `outline` = gold outline action. */
  variant?: 'solid' | 'outline';
  /**
   * `glow` is the halo style used by the design system; `classic` keeps the
   * legacy `.button` / `.button-primary` appearance for existing pilot buttons.
   */
  appearance?: 'glow' | 'classic';
  /** Action state machine status; defaults to `idle` for backwards compatibility. */
  status?: ActionButtonStatus;
  /** Action-specific labels for loading/success/error; idle keeps `children`. */
  labels?: GlowButtonLabels;
  /** Suppress the internal error alert when the caller already renders one. */
  suppressErrorAnnouncement?: boolean;
}

function ActionStateIcon({ status }: { status: Exclude<ActionButtonStatus, 'idle'> }) {
  if (status === 'loading') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle
          cx="8"
          cy="8"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="22 12"
        />
        <circle cx="8" cy="8" r="1.4" fill="currentColor" />
      </svg>
    );
  }
  if (status === 'success') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          d="M3.5 8.5 6.5 11.5 12.5 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M8 3.2 13.4 12.6H2.6L8 3.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8 6.4v2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="10.9" r="0.8" fill="currentColor" />
    </svg>
  );
}

/**
 * Primary action button. The `solid` glow variant carries the theme
 * call-to-action gradient plus a pointer-follow highlight; `outline` is a
 * quieter gold-outlined action. With `status` and `labels` it also renders the
 * shared loading/success/error state machine visuals and a visually-hidden live
 * region. Loading/success stay focusable and use `aria-disabled` plus a click
 * guard; only a caller-supplied `disabled` sets the native attribute.
 */
export function GlowButton({
  children,
  className,
  variant = 'solid',
  appearance = 'glow',
  status = 'idle',
  labels,
  suppressErrorAnnouncement = false,
  type = 'button',
  onClick,
  ...rest
}: GlowButtonProps) {
  const spot = useSpotlight<HTMLButtonElement>();
  const glowSolid = appearance === 'glow' && variant === 'solid';
  const base =
    appearance === 'classic'
      ? variant === 'solid'
        ? 'button button-primary'
        : 'button button-ghost'
      : variant === 'solid'
        ? 'ui-btn-glow'
        : 'ui-btn-ghost';
  const classes = [base, 'action-btn', className].filter(Boolean).join(' ');
  const locked = isActionLocked(status);
  const stateLabel = status === 'idle' ? children : (labels?.[status] ?? children);
  const liveText =
    status !== 'idle' && !(status === 'error' && suppressErrorAnnouncement)
      ? stateLabel
      : null;
  const liveRole = status === 'error' ? 'alert' : 'status';

  function handleClick(event: MouseEvent<HTMLButtonElement>): void {
    if (locked) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  }

  return (
    <>
      <button
        type={type}
        {...rest}
        {...(glowSolid
          ? {
              ref: spot.ref,
              onPointerMove: spot.onPointerMove,
              onPointerLeave: spot.onPointerLeave
            }
          : {})}
        className={classes}
        data-action-status={status}
        data-state={status !== 'idle' ? status : rest.disabled ? 'disabled' : 'idle'}
        aria-busy={status === 'loading' ? true : (rest['aria-busy'] ?? false)}
        aria-disabled={locked ? true : (rest['aria-disabled'] ?? false)}
        onClick={handleClick}
      >
        {status !== 'idle' ? (
          <span className="action-btn-icon" aria-hidden="true">
            <ActionStateIcon status={status} />
          </span>
        ) : null}
        {status === 'idle' ? (
          children
        ) : (
          <span className="action-btn-label">{stateLabel}</span>
        )}
      </button>
      {liveText != null ? (
        <span className="visually-hidden" role={liveRole} aria-atomic="true">
          {liveText}
        </span>
      ) : null}
    </>
  );
}
