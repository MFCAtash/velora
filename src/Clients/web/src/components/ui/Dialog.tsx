import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import type { ControlState } from './controlState';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      !element.hasAttribute('hidden') &&
      element.getClientRects().length > 0 &&
      !element.closest('[inert]') &&
      element.closest('[aria-hidden="true"]') === null
  );
}

export interface DialogProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
  onClose: () => void;
  /** Locks Escape/backdrop dismissal and marks the dialog busy. */
  busy?: boolean;
  state?: ControlState;
  /** Visible status/error/success message announced by role status/alert. */
  status?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
  backdropClassName?: string;
  closeOnBackdrop?: boolean;
}

/**
 * Shared accessible dialog: focus moves inside on open, Tab is trapped, Escape
 * and backdrop dismiss it (unless busy/loading/disabled), body scroll is locked
 * and focus returns to the trigger on close. Callers own the content/actions
 * and any server action; the dialog itself never claims step-up/
 * authentication semantics.
 */
export function Dialog({
  open,
  title,
  description,
  detail,
  children,
  onClose,
  busy = false,
  state = 'idle',
  status,
  initialFocusRef,
  className,
  backdropClassName,
  closeOnBackdrop = true
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const dismissLocked = busy || state === 'loading' || state === 'disabled';
  const dismissLockedRef = useRef(dismissLocked);
  const initialFocusRefRef = useRef(initialFocusRef);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissLockedRef.current = dismissLocked;
    initialFocusRefRef.current = initialFocusRef;
  });

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const preferred = initialFocusRefRef.current?.current;
    if (
      preferred &&
      dialog?.contains(preferred) &&
      !preferred.hasAttribute('hidden') &&
      !preferred.closest('[inert]') &&
      preferred.closest('[aria-hidden="true"]') === null
    ) {
      preferred.focus();
    } else {
      const focusable = dialog ? focusableElements(dialog) : [];
      (focusable[0] ?? dialog)?.focus();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        if (dismissLockedRef.current) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = focusableElements(dialogRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={`step-up-backdrop ui-dialog-backdrop${backdropClassName ? ` ${backdropClassName}` : ''}`}
      data-state={state}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && closeOnBackdrop && !dismissLocked) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`step-up-dialog ui-dialog${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        aria-busy={busy || state === 'loading' ? true : undefined}
        data-state={state}
      >
        <h2 id={titleId}>{title}</h2>
        {description ? <p id={descriptionId}>{description}</p> : null}
        {detail ? <p className="step-up-detail">{detail}</p> : null}
        {status ? (
          <p
            className={`ui-dialog-status${state === 'error' ? ' field-error' : ''}`}
            role={state === 'error' ? 'alert' : 'status'}
            data-state={state}
          >
            {state === 'loading' ? (
              <span className="ui-control-spinner ui-dialog-spinner" aria-hidden="true" />
            ) : state === 'success' ? (
              <span className="ui-control-state-icon" aria-hidden="true">✓</span>
            ) : state === 'error' ? (
              <span className="field-error-icon" aria-hidden="true">!</span>
            ) : null}
            <span>{status}</span>
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
