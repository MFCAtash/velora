import {
  cloneElement,
  useEffect,
  useId,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement
} from 'react';
import { createPortal } from 'react-dom';

interface TooltipTriggerProps {
  'aria-describedby'?: string;
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

interface TooltipProps {
  /** Visible tooltip copy; also read by assistive tech through aria-describedby. */
  label: string;
  /** Single focusable trigger element (button, link, input). Existing handlers are preserved. */
  children: ReactElement<TooltipTriggerProps>;
  placement?: 'top' | 'bottom';
  className?: string;
}

interface TooltipAnchor {
  left: number;
  top: number;
  bottom: number;
}

const EDGE_GUTTER = 8;
/** Half of the 220px max bubble width; keeps the bubble inside the viewport. */
const BUBBLE_HALF_WIDTH = 110;

function joinIds(first: string | undefined, second: string): string {
  return first ? `${first} ${second}` : second;
}

function anchorFromElement(element: HTMLElement): TooltipAnchor {
  const rect = element.getBoundingClientRect();
  return { left: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom };
}

/**
 * Accessible tooltip: opens on hover and keyboard focus, closes on Escape/blur/resize,
 * and links the bubble to the trigger with aria-describedby. The bubble is portalled to
 * <body> so the trigger stays a direct child of flex toolbars and overlays never change
 * the trigger's layout box. It never relies on the native `title` attribute and has no
 * timers, so it works in reduced-motion and keyboard-only flows.
 */
export function Tooltip({ label, children, placement = 'top', className }: TooltipProps) {
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null);
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);
  const open = (hovered || focused) && anchor !== null;
  const existing = children.props;

  // Reposition while any ancestor scrolls (capture catches inner scroll containers too).
  useEffect(() => {
    if (!open) return;
    const close = () => {
      setHovered(false);
      setFocused(false);
    };
    const reposition = () => {
      if (!triggerEl || !triggerEl.isConnected) {
        setAnchor(null);
        return;
      }
      setAnchor(anchorFromElement(triggerEl));
    };
    window.addEventListener('resize', close);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, triggerEl]);

  const trigger = cloneElement(children, {
    'aria-describedby': open ? joinIds(existing['aria-describedby'], id) : existing['aria-describedby'],
    onMouseEnter: (event: MouseEvent<HTMLElement>) => {
      setTriggerEl(event.currentTarget);
      setAnchor(anchorFromElement(event.currentTarget));
      setHovered(true);
      existing.onMouseEnter?.(event);
    },
    onMouseLeave: (event: MouseEvent<HTMLElement>) => {
      setHovered(false);
      existing.onMouseLeave?.(event);
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      setTriggerEl(event.currentTarget);
      setAnchor(anchorFromElement(event.currentTarget));
      setFocused(true);
      existing.onFocus?.(event);
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      setFocused(false);
      existing.onBlur?.(event);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Escape') {
        setHovered(false);
        setFocused(false);
        setAnchor(null);
      }
      existing.onKeyDown?.(event);
    }
  });

  const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;
  const clampedLeft = anchor
    ? Math.min(
        Math.max(anchor.left, BUBBLE_HALF_WIDTH + EDGE_GUTTER),
        Math.max(BUBBLE_HALF_WIDTH + EDGE_GUTTER, viewportWidth - BUBBLE_HALF_WIDTH - EDGE_GUTTER)
      )
    : 0;
  // Flip to the other side when the preferred side would clip off the viewport.
  const resolvedPlacement =
    anchor && placement === 'top' && anchor.top < 48
      ? 'bottom'
      : anchor && placement === 'bottom' && anchor.bottom > viewportHeight - 48
        ? 'top'
        : placement;

  const bubble = anchor ? (
    <span
      role="tooltip"
      id={id}
      className={
        className
          ? `ui-tooltip-bubble ui-tooltip-${resolvedPlacement} ${className}`
          : `ui-tooltip-bubble ui-tooltip-${resolvedPlacement}`
      }
      style={
        {
          left: clampedLeft,
          top: resolvedPlacement === 'top' ? anchor.top - 8 : anchor.bottom + 8,
          transform: resolvedPlacement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)'
        } satisfies CSSProperties
      }
    >
      {label}
    </span>
  ) : null;

  return (
    <>
      {trigger}
      {open && bubble && typeof document !== 'undefined' ? createPortal(bubble, document.body) : null}
    </>
  );
}
