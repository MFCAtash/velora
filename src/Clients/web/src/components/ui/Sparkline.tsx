import { useId } from 'react';

interface SparklineProps {
  values: number[];
  /** Accessible description; the chart is not decorative when it carries data. */
  label: string;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Lightweight SVG sparkline for real numeric series. It never fabricates a
 * baseline: an empty series renders a flat placeholder with the label.
 */
export function Sparkline({ values, label, width = 132, height = 34, className }: SparklineProps) {
  const titleId = useId();
  const safe = values.filter((value) => Number.isFinite(value));
  const max = Math.max(1, ...safe);
  const min = Math.min(0, ...safe);
  const span = max - min || 1;
  const innerWidth = width - 4;
  const innerHeight = height - 6;
  const points = safe.map((value, index) => {
    const x = safe.length <= 1 ? 2 : 2 + (index / (safe.length - 1)) * innerWidth;
    const y = 3 + innerHeight - ((value - min) / span) * innerHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      className={className ? `ui-sparkline ${className}` : 'ui-sparkline'}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-labelledby={titleId}
      preserveAspectRatio="none"
    >
      <title id={titleId}>{label}</title>
      {points.length > 0 ? (
        <>
          <polyline
            className="ui-sparkline-area"
            points={`2,${height - 2} ${points.join(' ')} ${width - 2},${height - 2}`}
            fill="currentColor"
            opacity="0.12"
          />
          <polyline
            className="ui-sparkline-line"
            points={points.join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      ) : (
        <line x1="2" y1={height / 2} x2={width - 2} y2={height / 2} stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.5" />
      )}
    </svg>
  );
}
