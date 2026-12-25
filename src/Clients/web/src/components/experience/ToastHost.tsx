import { useEffect, useRef, useState } from 'react';
import { useDiscovery } from '../../discovery/discoveryStore';
import { useExperience } from '../../experience/experienceStore';
import {
  latestUndoableToast,
  remainingAfterElapsed,
  shouldHandleUndoShortcut,
  TOAST_DURATION_MS,
  type ToastItem
} from '../../experience/toastPolicy';
import {
  dismissToast,
  getToastState,
  undoToast,
  useToasts
} from '../../experience/toastStore';
import { useI18n } from '../../i18n/useI18n';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

function isModalOpen(): boolean {
  return Boolean(
    document.querySelector(
      '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"], dialog[open]'
    )
  );
}

function ToastView({
  toast,
  tabHidden,
  durationMs
}: {
  toast: ToastItem;
  tabHidden: boolean;
  durationMs: number;
}) {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused || tabHidden;
  const remainingRef = useRef(durationMs);
  const startedAtRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const message = t(toast.messageKey, toast.variables);

  useEffect(() => {
    if (paused) return;

    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      startedAtRef.current = null;
      remainingRef.current = 0;
      dismissToast(toast.id);
    }, Math.max(0, remainingRef.current));

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (startedAtRef.current !== null) {
        remainingRef.current = remainingAfterElapsed(
          remainingRef.current,
          Date.now() - startedAtRef.current
        );
        startedAtRef.current = null;
      }
    };
  }, [paused, toast.id]);

  return (
    <div
      className="toast"
      data-toast-id={toast.id}
      data-toast-scope={toast.scope ?? ''}
      data-toast-tone={toast.tone}
      data-toast-paused={paused ? 'true' : 'false'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setFocused(false);
      }}
    >
      <p className="toast-message" role={toast.tone === 'alert' ? 'alert' : 'status'}>
        {message}
      </p>
      <div className="toast-actions">
        {toast.undo ? (
          <button
            type="button"
            className="toast-undo"
            aria-label={t('toast.undoFor', { message })}
            onClick={() => void undoToast(toast.id)}
          >
            {t('toast.undo')}
          </button>
        ) : null}
        <button
          type="button"
          className="toast-close"
          aria-label={t('toast.closeFor', { message })}
          title={t('toast.close')}
          onClick={() => dismissToast(toast.id)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
}

export interface ToastHostProps {
  /** Override only for deterministic Storybook showcases; production uses eight seconds. */
  durationMs?: number;
}

/**
 * Global toast host: three visible slots, eight-second pause-aware timers,
 * keyboard undo (Ctrl/Cmd+Z, latest active undoable toast) and a bottom
 * inline-end position that clears the compare dock and Focus Mode exit.
 */
export function ToastHost({ durationMs = TOAST_DURATION_MS }: ToastHostProps = {}) {
  const { t } = useI18n();
  const { effectiveCalm, focusMode } = useExperience();
  const { compareIds } = useDiscovery();
  const { visible } = useToasts();
  const hostRef = useRef<HTMLElement>(null);
  const [tabHidden, setTabHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );

  useEffect(() => {
    function onVisibilityChange(): void {
      setTabHidden(document.visibilityState === 'hidden');
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (
        !shouldHandleUndoShortcut({
          key: event.key,
          code: event.code,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
          editableTarget: isEditableTarget(event.target),
          modalOpen: isModalOpen()
        })
      ) {
        return;
      }
      const target = latestUndoableToast(getToastState().visible);
      if (!target) return;
      event.preventDefault();
      void undoToast(target.id);
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const dock = document.querySelector<HTMLElement>('.compare-dock');
    if (!dock) {
      host.style.removeProperty('--toast-dock-offset');
      return;
    }

    const update = () => {
      const height = Math.ceil(dock.getBoundingClientRect().height);
      host.style.setProperty('--toast-dock-offset', `${height > 0 ? height + 12 : 0}px`);
    };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(dock);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [compareIds.length, focusMode]);

  return (
    <section
      ref={hostRef}
      className="toast-host"
      aria-label={t('toast.region')}
      data-toast-host="true"
      data-toast-calm={effectiveCalm ? 'true' : 'false'}
    >
      {visible.map((toast) => (
        <ToastView key={toast.id} toast={toast} tabHidden={tabHidden} durationMs={durationMs} />
      ))}
    </section>
  );
}
