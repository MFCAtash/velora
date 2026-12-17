import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';

interface Frame {
  src: string;
  alt: string;
}

/** Pixels of horizontal drag that advance one frame. */
const STEP_PX = 30;

/**
 * Horizontal spin viewer over the vehicle's published photos. Drag the image (or use the arrow
 * keys) to rotate; the degree read-out is derived from the frame index. It is deliberately framed
 * as an approximate spin over the available photos, not a calibrated 360° capture.
 */
export function Viewer360({ frames }: { frames: Frame[] }) {
  const { t, formatNumber } = useI18n();
  const [index, setIndex] = useState(0);
  const drag = useRef({ active: false, startX: 0, startIndex: 0 });

  const count = frames.length;
  if (count < 2) return null;

  const safeIndex = Math.min(index, count - 1);
  const active = frames[safeIndex] as Frame;
  const frame = responsiveImage(active.src);
  const degrees = Math.round((safeIndex * 360) / count);

  function go(step: number): void {
    setIndex((current) => (current + step + count) % count);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    drag.current = { active: true, startX: event.clientX, startIndex: safeIndex };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (!drag.current.active) return;
    const step = Math.round((event.clientX - drag.current.startX) / STEP_PX);
    const next = ((drag.current.startIndex - step) % count + count) % count;
    if (next !== safeIndex) setIndex(next);
  }

  function endDrag(): void {
    drag.current.active = false;
  }

  return (
    <section className="detail-section viewer-360" aria-labelledby="viewer-360-title">
      <h2 id="viewer-360-title">{t('viewer.title')}</h2>
      <p className="viewer-360-lead">{t('viewer.lead')}</p>

      <div
        className="viewer-360-stage"
        role="group"
        aria-label={t('viewer.aria')}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            go(1);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            go(-1);
          }
        }}
      >
        <img
          src={frame.src}
          srcSet={frame.srcSet}
          sizes="(max-width: 720px) calc(100vw - 32px), 1180px"
          alt={active.alt}
          width={1280}
          height={800}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <span className="viewer-360-ring" aria-hidden="true">
          ⟳ {formatNumber(degrees)}°
        </span>
        <span className="viewer-360-counter">
          {formatNumber(safeIndex + 1)} {t('viewer.of')} {formatNumber(count)}
        </span>

        <div className="viewer-360-dots" role="group" aria-label={t('viewer.frames')}>
          {frames.map((frame, position) => (
            <button
              key={`${frame.src}-${position}`}
              type="button"
              className={position === safeIndex ? 'viewer-360-dot is-on' : 'viewer-360-dot'}
              aria-label={`${t('viewer.frame')} ${formatNumber(position + 1)}`}
              aria-pressed={position === safeIndex}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => setIndex(position)}
            />
          ))}
        </div>

        <span className="viewer-360-hint" aria-hidden="true">{t('viewer.hint')}</span>
      </div>

      <p className="viewer-360-note">{t('viewer.note')}</p>
    </section>
  );
}
