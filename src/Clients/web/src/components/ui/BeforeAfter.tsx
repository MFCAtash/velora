import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { Input } from './Input';
import { Range } from './Range';

export interface BeforeAfterProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  beforeLabel: string;
  afterLabel: string;
  /** Alt/width/height stay fixed so the two images always occupy the same box. */
  width?: number;
  height?: number;
  sizes?: string;
  initialPosition?: number;
  className?: string;
}

function clampPosition(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * RTL-aware before/after comparison. Two equally sized images share one fixed
 * aspect-ratio box; the second image is revealed with `clip-path` from the
 * inline-start edge. A native range slider plus a numeric field provide
 * keyboard and touch control (Arrow keys, Home/End and direct entry), while
 * the default split renders from CSS alone and a `<noscript>` fallback lists
 * both images without scripting.
 */
export function BeforeAfter({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  beforeLabel,
  afterLabel,
  width = 640,
  height = 400,
  sizes = '(max-width: 720px) 92vw, 640px',
  initialPosition = 50,
  className
}: BeforeAfterProps) {
  const { t, dir, formatNumber } = useI18n();
  const sliderId = useId();
  const [position, setPosition] = useState(() => clampPosition(initialPosition));
  const percentText = t('beforeAfter.percent', { value: formatNumber(position) });

  function moveBy(delta: number): void {
    setPosition((current) => clampPosition(current + delta));
  }

  function onSliderKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    const rtl = dir === 'rtl';
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveBy(rtl ? -1 : 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveBy(rtl ? 1 : -1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveBy(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveBy(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPosition(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPosition(100);
    }
  }

  const rootStyle = { '--ba-pos': `${position}%` } as CSSProperties;

  return (
    <div
      className={className ? `before-after ${className}` : 'before-after'}
      data-position={position}
      style={rootStyle}
    >
      <div
        className="before-after-media"
        role="img"
        aria-label={t('beforeAfter.region', { before: beforeLabel, after: afterLabel })}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <img
          className="before-after-image"
          src={beforeSrc}
          alt={beforeAlt}
          width={width}
          height={height}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <img
          className="before-after-image before-after-after"
          src={afterSrc}
          alt={afterAlt}
          width={width}
          height={height}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <span className="before-after-tag is-before" aria-hidden="true">{beforeLabel}</span>
        <span className="before-after-tag is-after" aria-hidden="true">{afterLabel}</span>
        <span className="before-after-divider" aria-hidden="true" />
      </div>

      <div className="before-after-controls">
        <Range
          id={sliderId}
          className="before-after-range"
          fieldClassName="before-after-range-field"
          label={t('beforeAfter.slider')}
          hideLabel
          min={0}
          max={100}
          step={1}
          value={position}
          valueText={percentText}
          onChange={(event) => setPosition(clampPosition(Number(event.currentTarget.value)))}
          onKeyDown={onSliderKeyDown}
        />
        <Input
          id={`${sliderId}-number`}
          className="before-after-number"
          fieldClassName="before-after-position"
          type="number"
          min={0}
          max={100}
          step={1}
          label={t('beforeAfter.position')}
          value={position}
          onChange={(event) => setPosition(clampPosition(Number(event.currentTarget.value)))}
        />
      </div>
      <p className="before-after-hint">{t('beforeAfter.hint')}</p>

      <noscript>
        <div className="before-after-fallback">
          <figure>
            <img src={beforeSrc} alt={beforeAlt} width={width} height={height} />
            <figcaption>{beforeLabel}</figcaption>
          </figure>
          <figure>
            <img src={afterSrc} alt={afterAlt} width={width} height={height} />
            <figcaption>{afterLabel}</figcaption>
          </figure>
        </div>
      </noscript>
    </div>
  );
}
