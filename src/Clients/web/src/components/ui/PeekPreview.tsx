import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';

export interface PeekPreviewProps {
  /** Accessible name of the preview surface. */
  label: string;
  /** Accessible name of the trigger button. */
  triggerLabel: string;
  triggerClassName?: string;
  triggerContent?: ReactNode;
  /** Existing card data only; the preview never fetches anything itself. */
  children: ReactNode;
  /** Hover delay on fine pointers before the preview appears. */
  delayMs?: number;
}

const DEFAULT_DELAY_MS = 320;
const CLOSE_DELAY_MS = 140;
const GAP = 10;
const MARGIN = 10;
const MAX_WIDTH = 320;

interface Coords {
  top: number;
  left: number;
  ready: boolean;
}

/**
 * Hover/focus/click preview popover for card data. It opens after a short hover
 * delay on mouse pointers, immediately on keyboard focus and by click/tap for
 * touch and keyboard users. Escape, outside pointer-down and blur close it.
 * The popover renders in a fixed portal so showing it never shifts card layout
 * and never adds a network request: callers pass data the card already has.
 */
export function PeekPreview({
  label,
  triggerLabel,
  triggerClassName,
  triggerContent,
  children,
  delayMs = DEFAULT_DELAY_MS
}: PeekPreviewProps) {
  const popoverId = `peek-${useId().replace(/:/g, '')}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const pointerDownRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<Coords>({ top: 0, left: 0, ready: false });

  const clearOpenTimer = useCallback(() => {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const close = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    setOpen(false);
    setPinned(false);
  }, [clearOpenTimer, clearCloseTimer]);

  const scheduleClose = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
      setPinned(false);
    }, CLOSE_DELAY_MS);
  }, [clearOpenTimer, clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(MAX_WIDTH, window.innerWidth - MARGIN * 2);
    const height = popoverRef.current?.offsetHeight ?? 0;
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.min(Math.max(MARGIN, left), Math.max(MARGIN, window.innerWidth - width - MARGIN));
    let top = rect.bottom + GAP;
    if (height > 0 && top + height > window.innerHeight - MARGIN) {
      top = Math.max(MARGIN, rect.top - GAP - height);
    }
    setCoords({ top, left, ready: true });
  }, []);

  // Position + global listeners only exist while the preview is open.
  useEffect(() => {
    if (!open) return;
    updatePosition();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }

    function onPointerDown(event: globalThis.PointerEvent): void {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      close();
    }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, close, updatePosition]);

  useEffect(
    () => () => {
      clearOpenTimer();
      clearCloseTimer();
    },
    [clearOpenTimer, clearCloseTimer]
  );

  function handlePointerEnter(event: PointerEvent<HTMLButtonElement>): void {
    if (event.pointerType !== 'mouse') return;
    clearCloseTimer();
    if (open || openTimer.current !== null) return;
    openTimer.current = window.setTimeout(() => {
      openTimer.current = null;
      setOpen(true);
    }, delayMs);
  }

  function handlePointerLeave(event: PointerEvent<HTMLButtonElement>): void {
    if (event.pointerType !== 'mouse') return;
    clearOpenTimer();
    scheduleClose();
  }

  function handleFocus(): void {
    if (pointerDownRef.current) return;
    clearOpenTimer();
    clearCloseTimer();
    setOpen(true);
  }

  function handleBlur(event: FocusEvent<HTMLButtonElement>): void {
    const next = event.relatedTarget as Node | null;
    if (next && popoverRef.current?.contains(next)) return;
    close();
  }

  function handleClick(): void {
    clearOpenTimer();
    clearCloseTimer();
    if (pinned) {
      close();
      return;
    }
    setOpen(true);
    setPinned(true);
  }

  function handlePopoverEnter(): void {
    clearCloseTimer();
  }

  function handlePopoverLeave(): void {
    if (!pinned) scheduleClose();
  }

  const width = `min(${MAX_WIDTH}px, calc(100vw - ${MARGIN * 2}px))`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        title={triggerLabel}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onPointerDown={() => {
          pointerDownRef.current = true;
          window.setTimeout(() => {
            pointerDownRef.current = false;
          }, 0);
        }}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={handleClick}
      >
        {triggerContent}
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={popoverRef}
              id={popoverId}
              className="peek-popover"
              role="dialog"
              aria-modal="false"
              aria-label={label}
              data-state="open"
              style={{
                top: coords.top,
                left: coords.left,
                width,
                visibility: coords.ready ? 'visible' : 'hidden'
              }}
              onPointerEnter={handlePopoverEnter}
              onPointerLeave={handlePopoverLeave}
            >
              {children}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
