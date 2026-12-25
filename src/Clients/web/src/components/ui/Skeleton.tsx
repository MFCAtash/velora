import {
  createContext,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useI18n } from '../../i18n/useI18n';

/** Wait this long before revealing placeholders; the space is reserved from the first paint. */
export const SKELETON_DELAY_MS = 180;

export type SkeletonPreset =
  | 'text'
  | 'media'
  | 'card'
  | 'table'
  | 'chart'
  | 'form'
  | 'gallery';

export type SkeletonVariant = 'default' | 'brand' | 'compact' | 'kpi' | 'inline';

export interface SkeletonProps {
  /** Shape family. Classic layouts are composed with `children` plus decorative parts. */
  preset?: SkeletonPreset;
  /** Repetition count (text lines, cards, table rows, chart bars, form fields, gallery thumbs). */
  count?: number;
  /** Preset refinement: card shapes (`brand`, `compact`, `kpi`) or inline form fields. */
  variant?: SkeletonVariant;
  /** Total table columns including the leading label column (2–6). */
  columns?: number;
  /** Announced loading message; defaults to the shared `skeleton.loading` copy. */
  label?: string;
  /**
   * Render only the visual placeholder with `aria-hidden` and share the enclosing
   * announcing `Skeleton`'s delay/status when nested. A standalone decorative part
   * still owns its reveal timer so it behaves the same outside a composite.
   */
  decorative?: boolean;
  /** Delay before the placeholders become visible. Space is reserved the whole time. */
  delay?: number;
  className?: string;
  /**
   * Composite layout pieces for an announcing root. Pass decorative `Skeleton` parts
   * so the root produces one `role="status"` and one loading message.
   */
  children?: ReactNode;
}

interface SkeletonVisibility {
  visible: boolean;
}

const SkeletonVisibilityContext = createContext<SkeletonVisibility | null>(null);

const defaultCount: Record<SkeletonPreset, number> = {
  text: 3,
  media: 1,
  card: 3,
  table: 5,
  chart: 8,
  form: 4,
  gallery: 4,
};

const chartHeights = [42, 68, 54, 86, 61, 96, 73, 100, 58, 81, 66, 91];

function clampCount(value: number | undefined, preset: SkeletonPreset, max = 12): number {
  const fallback = defaultCount[preset];
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(1, Math.round(value)));
}

function normalizeDelay(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return SKELETON_DELAY_MS;
  return Math.max(0, value);
}

function clampColumns(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 4;
  return Math.min(6, Math.max(2, Math.round(value)));
}

/**
 * Tracks the delayed reveal without changing layout. Timers start on mount, are
 * cleared on unmount and never run for decorative parts managed by a parent.
 * Storing the delay that was revealed (instead of a boolean) lets a changed
 * `delay` prop restart cleanly without a synchronous state update in an effect.
 */
function useDelayedReveal(delayMs: number, managed: boolean): boolean {
  const [revealedFor, setRevealedFor] = useState<number | null>(delayMs <= 0 ? delayMs : null);

  useEffect(() => {
    if (managed || delayMs <= 0) return undefined;
    const timer = window.setTimeout(() => setRevealedFor(delayMs), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, managed]);

  return delayMs <= 0 || revealedFor === delayMs;
}

function Shape({ className, style }: { className: string; style?: CSSProperties }) {
  return <span className={`ui-skeleton-shape ${className}`} style={style} />;
}

function TextVisual({ count }: { count: number }) {
  return (
    <div className="ui-skeleton-text">
      {Array.from({ length: count }, (_, index) => (
        <Shape
          key={index}
          className={`ui-skeleton-line${count > 1 && index === count - 1 ? ' is-short' : ''}`}
        />
      ))}
    </div>
  );
}

function MediaVisual({ count }: { count: number }) {
  return (
    <div className="ui-skeleton-media-grid">
      {Array.from({ length: count }, (_, index) => (
        <Shape key={index} className="ui-skeleton-frame" />
      ))}
    </div>
  );
}

function GalleryVisual({ count }: { count: number }) {
  return (
    <div className="ui-skeleton-gallery">
      <Shape className="ui-skeleton-gallery-hero" />
      <div className="ui-skeleton-gallery-thumbs">
        {Array.from({ length: count }, (_, index) => (
          <Shape key={index} className="ui-skeleton-gallery-thumb" />
        ))}
      </div>
    </div>
  );
}

function VehicleCardVisual() {
  return (
    <div className="ui-skeleton-card-item ui-skeleton-card-item--vehicle">
      <Shape className="ui-skeleton-card-media" />
      <div className="ui-skeleton-card-body">
        <Shape className="ui-skeleton-line is-eyebrow" />
        <Shape className="ui-skeleton-line is-title" />
        <div className="ui-skeleton-specs">
          <div className="ui-skeleton-spec">
            <Shape className="ui-skeleton-line" />
            <Shape className="ui-skeleton-line is-value" />
          </div>
          <div className="ui-skeleton-spec">
            <Shape className="ui-skeleton-line" />
            <Shape className="ui-skeleton-line is-value" />
          </div>
          <div className="ui-skeleton-spec">
            <Shape className="ui-skeleton-line" />
            <Shape className="ui-skeleton-line is-value" />
          </div>
        </div>
        <div className="ui-skeleton-price-row">
          <div className="ui-skeleton-price">
            <Shape className="ui-skeleton-line is-meta" />
            <Shape className="ui-skeleton-line is-price" />
          </div>
          <Shape className="ui-skeleton-button is-card-cta" />
        </div>
      </div>
    </div>
  );
}

function BrandCardVisual() {
  return (
    <div className="ui-skeleton-card-item ui-skeleton-card-item--brand">
      <Shape className="ui-skeleton-brand-mark" />
      <div className="ui-skeleton-brand-lines">
        <Shape className="ui-skeleton-line is-title" />
        <Shape className="ui-skeleton-line is-meta" />
      </div>
      <Shape className="ui-skeleton-line is-link" />
    </div>
  );
}

function KpiCardVisual() {
  return (
    <div className="ui-skeleton-card-item ui-skeleton-card-item--kpi">
      <Shape className="ui-skeleton-line is-label" />
      <Shape className="ui-skeleton-line is-value" />
      <Shape className="ui-skeleton-line is-meta" />
    </div>
  );
}

function CompactCardVisual() {
  return (
    <div className="ui-skeleton-card-item ui-skeleton-card-item--compact">
      <Shape className="ui-skeleton-line is-title" />
      <Shape className="ui-skeleton-line is-body" />
      <Shape className="ui-skeleton-line is-meta" />
    </div>
  );
}

function CardVisual({ count, variant }: { count: number; variant: SkeletonVariant }) {
  const Item =
    variant === 'brand'
      ? BrandCardVisual
      : variant === 'kpi'
        ? KpiCardVisual
        : variant === 'compact'
          ? CompactCardVisual
          : VehicleCardVisual;
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <Item key={index} />
      ))}
    </>
  );
}

function TableVisual({ count, columns }: { count: number; columns: number }) {
  const gridStyle = {
    '--skeleton-table-columns': `minmax(110px, 1.2fr) repeat(${columns - 1}, minmax(72px, 1fr))`,
    '--skeleton-table-data-columns': String(columns - 1),
  } as CSSProperties;
  return (
    <div className="ui-skeleton-table">
      <div className="ui-skeleton-table-row is-head" style={gridStyle}>
        {Array.from({ length: columns }, (_, index) => (
          <Shape key={index} className="ui-skeleton-table-cell" />
        ))}
      </div>
      {Array.from({ length: count }, (_, row) => (
        <div key={row} className="ui-skeleton-table-row" style={gridStyle}>
          {Array.from({ length: columns }, (_, column) => (
            <Shape
              key={column}
              className={`ui-skeleton-table-cell${column === 0 ? ' is-label' : ''}${
                column === columns - 1 ? ' is-short' : ''
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function ChartVisual({ count }: { count: number }) {
  return (
    <div className="ui-skeleton-chart">
      <Shape className="ui-skeleton-line is-title" />
      <div className="ui-skeleton-chart-bars">
        {Array.from({ length: count }, (_, index) => (
          <Shape
            key={index}
            className="ui-skeleton-chart-bar"
            style={{ '--skeleton-bar': `${chartHeights[index % chartHeights.length] ?? 60}%` } as CSSProperties}
          />
        ))}
      </div>
      <Shape className="ui-skeleton-line is-note" />
    </div>
  );
}

function FormVisual({ count, variant }: { count: number; variant: SkeletonVariant }) {
  const inline = variant === 'inline';
  return (
    <div className={`ui-skeleton-form${inline ? ' is-inline' : ''}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="ui-skeleton-field">
          <Shape className="ui-skeleton-line is-label" />
          <Shape className="ui-skeleton-input" />
        </div>
      ))}
      <Shape className={`ui-skeleton-button ${inline ? 'is-inline-submit' : 'is-submit'}`} />
    </div>
  );
}

function SkeletonVisual({
  preset,
  count,
  variant,
  columns,
}: {
  preset: SkeletonPreset;
  count: number | undefined;
  variant: SkeletonVariant;
  columns: number | undefined;
}) {
  switch (preset) {
    case 'media':
      return <MediaVisual count={clampCount(count, preset)} />;
    case 'card':
      return <CardVisual count={clampCount(count, preset)} variant={variant} />;
    case 'table':
      return <TableVisual count={clampCount(count, preset)} columns={clampColumns(columns)} />;
    case 'chart':
      return <ChartVisual count={clampCount(count, preset)} />;
    case 'form':
      return <FormVisual count={clampCount(count, preset, 8)} variant={variant} />;
    case 'gallery':
      return <GalleryVisual count={clampCount(count, preset, 6)} />;
    case 'text':
    default:
      return <TextVisual count={clampCount(count, preset, 8)} />;
  }
}

/**
 * Shared loading placeholder (F2 capability 9).
 *
 * - An announcing `Skeleton` renders `role="status"`, `aria-busy="true"` and a
 *   visually-hidden loading message sourced from `messages.ts`.
 * - Decorative parts (`decorative`) are `aria-hidden` and share their parent's
 *   timer through context, so composite layouts announce loading exactly once.
 * - Placeholders occupy their final dimensions from the first paint and only
 *   fade in after the ~180ms delay, so revealing them never causes layout shift.
 * - Shimmer is a token-only gradient; calm and reduced-motion render a static fill.
 */
export function Skeleton({
  preset = 'text',
  count,
  variant = 'default',
  columns,
  label,
  decorative = false,
  delay,
  className,
  children,
}: SkeletonProps) {
  const { t } = useI18n();
  const parentVisibility = useContext(SkeletonVisibilityContext);
  const managedByParent = decorative && parentVisibility !== null;
  const delayMs = normalizeDelay(delay);
  const ownVisible = useDelayedReveal(delayMs, managedByParent);
  const visible = managedByParent ? parentVisibility.visible : ownVisible;

  const classes = [
    'ui-skeleton',
    decorative ? 'ui-skeleton-decorative' : 'ui-skeleton-region',
    `ui-skeleton--${preset}`,
    variant !== 'default' ? `ui-skeleton--${variant}` : null,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <div className="ui-skeleton-content" aria-hidden="true">
      {children ?? (
        <SkeletonVisual preset={preset} count={count} variant={variant} columns={columns} />
      )}
    </div>
  );

  const dataAttributes = {
    'data-skeleton-preset': preset,
    'data-skeleton-visible': visible ? 'true' : 'false',
    'data-skeleton-state': visible ? 'visible' : 'pending',
    'data-skeleton-delay': delayMs,
    ...(children ? { 'data-skeleton-composite': 'true' } : {}),
    ...(managedByParent ? { 'data-skeleton-managed': 'true' } : {}),
  };

  if (decorative) {
    return (
      <div className={classes} aria-hidden="true" {...dataAttributes}>
        <SkeletonVisibilityContext.Provider value={{ visible }}>
          {content}
        </SkeletonVisibilityContext.Provider>
      </div>
    );
  }

  return (
    <div className={classes} role="status" aria-busy="true" {...dataAttributes}>
      <span className="visually-hidden">{label ?? t('skeleton.loading')}</span>
      <SkeletonVisibilityContext.Provider value={{ visible }}>
        {content}
      </SkeletonVisibilityContext.Provider>
    </div>
  );
}
