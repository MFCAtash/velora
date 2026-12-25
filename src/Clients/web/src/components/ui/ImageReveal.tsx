import { useId, useState, type CSSProperties } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { Button } from './Button';

export interface ImageRevealProps {
  src: string;
  /** Second layer revealed over the base image (for example a detail crop or alternate finish). */
  detailSrc: string;
  alt: string;
  detailAlt: string;
  width?: number;
  height?: number;
  sizes?: string;
  initialRevealed?: boolean;
  className?: string;
}

/**
 * Interactive image reveal: a fixed-size image frame where a second layer is
 * uncovered with a `clip-path` wipe from the inline-start edge (RTL-aware). The
 * toggle is a real `<button>` so keyboard, touch and pointer users get the same
 * action, `aria-expanded`/`aria-controls` describe the state, and motion is
 * removed in calm/reduced-motion. Both layers keep explicit dimensions, and the
 * `<noscript>` fallback shows the two images side by side.
 */
export function ImageReveal({
  src,
  detailSrc,
  alt,
  detailAlt,
  width = 640,
  height = 400,
  sizes = '(max-width: 720px) 92vw, 640px',
  initialRevealed = false,
  className
}: ImageRevealProps) {
  const { t } = useI18n();
  const frameId = useId();
  const [revealed, setRevealed] = useState(initialRevealed);
  const style = { '--ir-pos': revealed ? '100%' : '0%' } as CSSProperties;

  return (
    <div
      className={className ? `image-reveal ${className}` : 'image-reveal'}
      data-revealed={revealed ? 'true' : 'false'}
      style={style}
    >
      <div
        id={frameId}
        className="image-reveal-media"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <img
          className="image-reveal-image"
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <img
          className="image-reveal-image image-reveal-detail"
          src={detailSrc}
          alt={detailAlt}
          width={width}
          height={height}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          draggable={false}
          aria-hidden={revealed ? undefined : true}
        />
      </div>

      <div className="image-reveal-controls">
        <Button
          type="button"
          appearance="classic"
          variant="outline"
          className="image-reveal-toggle"
          aria-expanded={revealed}
          aria-controls={frameId}
          onClick={() => setRevealed((value) => !value)}
        >
          {revealed ? t('imageReveal.hide') : t('imageReveal.toggle')}
        </Button>
        <span className="image-reveal-status" role="status" aria-live="polite">
          {revealed ? t('imageReveal.revealed') : t('imageReveal.hidden')}
        </span>
      </div>
      <p className="image-reveal-hint">{t('imageReveal.hint')}</p>

      <noscript>
        <div className="before-after-fallback">
          <figure>
            <img src={src} alt={alt} width={width} height={height} />
          </figure>
          <figure>
            <img src={detailSrc} alt={detailAlt} width={width} height={height} />
          </figure>
        </div>
      </noscript>
    </div>
  );
}
