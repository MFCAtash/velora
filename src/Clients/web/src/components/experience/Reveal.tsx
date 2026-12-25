import {
  Children,
  Fragment,
  useEffect,
  useRef,
  type CSSProperties,
  type ElementType,
  type ReactNode
} from 'react';
import { readDeviceSignals } from '../../experience/deviceTier';
import { useExperience } from '../../experience/experienceStore';

export type RevealVariant = 'word' | 'line' | 'mask';

export interface RevealProps {
  /** Full text stays in the DOM and is exposed as the accessible name. */
  text: string;
  /** Semantic element for the text block (p, h1, h2, span, ...). */
  as?: ElementType;
  variant?: RevealVariant;
  className?: string;
  id?: string;
}

export interface StaggerProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  id?: string;
  style?: CSSProperties;
  /** Delay between items in ms; clamped to the 40–80ms motion contract. */
  stepMs?: number;
}

const MIN_STEP_MS = 40;
const MAX_STEP_MS = 80;
const VIEWPORT_MARGIN = 0.9;

function useRevealPhase<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const { effectiveCalm, reducedMotion } = useExperience();

  // The phase is written to `data-reveal-state` on the DOM node rather than kept
  // in React state: the effect synchronizes the observer with the browser and
  // never triggers a cascading re-render. Initial markup stays fully visible.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const signals = readDeviceSignals();
    if (
      effectiveCalm ||
      reducedMotion ||
      signals.saveData ||
      typeof IntersectionObserver === 'undefined'
    ) {
      node.dataset.revealState = 'visible';
      return;
    }

    const rect = node.getBoundingClientRect();
    // Content already in (or above) the viewport is never hidden or animated.
    if (rect.top < window.innerHeight * VIEWPORT_MARGIN) {
      node.dataset.revealState = 'visible';
      return;
    }

    node.dataset.revealState = 'armed';
    let settled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (settled || !entries.some((entry) => entry.isIntersecting)) return;
        settled = true;
        observer.disconnect();
        node.dataset.revealState = 'visible';
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [effectiveCalm, reducedMotion]);

  return ref;
}

function itemStyle(index: number): CSSProperties {
  return { '--reveal-index': Math.min(index, 10) } as CSSProperties;
}

/**
 * Persian-safe text reveal. It splits only into words, lines or a single mask —
 * never letters or scrambled glyphs — keeps the complete original text in the
 * DOM with an exact `aria-label`, uses transform/clip-path only (no `opacity: 0`),
 * observes visibility once and stays completely static in calm, reduced-motion
 * and Save-Data modes. Transform does not affect layout, so CLS stays zero.
 */
export function Reveal({
  text,
  as: Tag = 'p',
  variant = 'word',
  className,
  id
}: RevealProps) {
  const ref = useRevealPhase<HTMLElement>();
  const classes = ['reveal', className].filter(Boolean).join(' ');
  const words = text.split(/\s+/).filter(Boolean);
  const lines = text.split(/\n/);
  // Naming is only allowed on elements whose role supports it (e.g. headings).
  // Paragraphs/spans keep their real text nodes exposed instead of aria-hidden
  // fragments, so screen readers always receive the complete original copy.
  const labelable = Tag !== 'p' && Tag !== 'span' && Tag !== 'div';
  const hidden = labelable ? true : undefined;

  return (
    <Tag
      ref={ref}
      id={id}
      className={classes}
      data-reveal-variant={variant}
      data-reveal-state="visible"
      aria-label={labelable ? text : undefined}
    >
      {variant === 'word'
        ? words.map((word, index) => (
            <Fragment key={`${word}-${index}`}>
              {index > 0 ? ' ' : null}
              <span className="reveal-item" aria-hidden={hidden} style={itemStyle(index)}>
                {word}
              </span>
            </Fragment>
          ))
        : variant === 'line'
          ? lines.map((line, index) => (
              <span className="reveal-line" key={`${line}-${index}`} aria-hidden={hidden}>
                <span className="reveal-item" style={itemStyle(index)}>
                  {line}
                </span>
              </span>
            ))
          : (
              <span className="reveal-mask" aria-hidden={hidden}>
                <span className="reveal-item" style={itemStyle(0)}>
                  {text}
                </span>
              </span>
            )}
    </Tag>
  );
}

/**
 * Staggered reveal for a short list of blocks. Each child stays in the DOM,
 * shifts only by transform when armed, animates once on intersection and is
 * static in calm/reduced-motion/Save-Data. The step is clamped to 40–80ms.
 */
export function Stagger({
  children,
  as: Tag = 'div',
  className,
  id,
  style: styleProp,
  stepMs = 60
}: StaggerProps) {
  const ref = useRevealPhase<HTMLElement>();
  const classes = ['stagger', className].filter(Boolean).join(' ');
  const step = Math.min(MAX_STEP_MS, Math.max(MIN_STEP_MS, Math.round(stepMs)));
  const items = Children.toArray(children);
  const style = { ...styleProp, '--stagger-step': `${step}ms` } as CSSProperties;

  return (
    <Tag
      ref={ref}
      id={id}
      className={classes}
      data-reveal-state="visible"
      style={style}
    >
      {items.map((child, index) => (
        <div className="stagger-item" key={index} style={itemStyle(index)}>
          {child}
        </div>
      ))}
    </Tag>
  );
}
