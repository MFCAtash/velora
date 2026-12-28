import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { mediaAccentStyle, presentVehicleImage } from '../../media/vehicleImage';
import { useBlurhashPlaceholder } from '../../media/useBlurhashPlaceholder';
import { ProvenanceBadge } from './ProvenanceBadge';

export interface GalleryMedia {
  src: string;
  alt: string;
  verified?: boolean;
  accentColor?: string | null;
  blurhash?: string | null;
  variants?: Record<string, { src: string; width: number; height: number }> | null;
  exifRemoved?: boolean;
}

/**
 * Vehicle gallery ("Gallery Pro"): responsive hero with thumbnails, verified
 * image marker, keyboard navigation and an accessible full-screen viewer.
 * Keyboard: arrows change image, Home/End jump, Enter opens the viewer on the
 * focused stage, Escape closes it and restores focus to the opener.
 */
export function VehicleGalleryPro({
  media,
  viewTransitionName
}: {
  media: GalleryMedia[];
  /** Shared-element name paired with the vehicle card media. */
  viewTransitionName?: string;
}) {
  const { t, formatNumber } = useI18n();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const count = media.length;
  const active = count > 0 ? (media[Math.min(index, count - 1)] as GalleryMedia) : null;
  const stage = active ? presentVehicleImage(active) : null;
  const full = active ? presentVehicleImage(active, [1080]) : null;
  const blurhashUrl = useBlurhashPlaceholder(stage?.blurhash ?? null);
  const stageStyle = stage ? mediaAccentStyle(stage.accentColor) : undefined;

  const go = useCallback(
    (step: number) => {
      setIndex((current) => (count === 0 ? 0 : (current + step + count) % count));
    },
    [count]
  );

  const jump = useCallback(
    (position: 'first' | 'last') => {
      if (count === 0) return;
      setIndex(position === 'first' ? 0 : count - 1);
    },
    [count]
  );

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        go(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        go(-1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        jump('first');
      } else if (event.key === 'End') {
        event.preventDefault();
        jump('last');
      } else if (event.key === 'Tab') {
        // The viewer exposes a single close button; keep focus on it.
        event.preventDefault();
        closeRef.current?.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, go, jump]);

  function closeViewer(): void {
    setOpen(false);
    // Restore focus after the viewer unmounts.
    window.setTimeout(() => openerRef.current?.focus(), 0);
  }

  if (count === 0 || !active || !stage || !full) {
    return <div className="detail-gallery gallery-pro state-box">{t('detail.noImage')}</div>;
  }

  function onSectionKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      jump('first');
    } else if (event.key === 'End') {
      event.preventDefault();
      jump('last');
    }
  }

  return (
    <section
      className="detail-gallery gallery-pro"
      aria-label={t('detail.gallery.label')}
      data-gallery-index={index}
      onKeyDown={onSectionKeyDown}
    >
      <div
        className={stage.accentColor ? 'gallery-stage has-media-accent' : 'gallery-stage'}
        style={{ ...(viewTransitionName ? { viewTransitionName } : {}), ...stageStyle }}
        data-exif-removed={active.exifRemoved ? 'true' : undefined}
      >
        <button
          ref={openerRef}
          type="button"
          className="gallery-zoom"
          onClick={() => setOpen(true)}
          aria-label={t('detail.gallery.zoom')}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          {blurhashUrl ? (
            <img
              className="media-blurhash"
              src={blurhashUrl}
              alt=""
              aria-hidden="true"
              width={64}
              height={64}
              decoding="async"
            />
          ) : null}
          <img
            src={stage.src}
            srcSet={stage.srcSet}
            sizes="(max-width: 720px) calc(100vw - 32px), 701px"
            alt={active.alt}
            width={1280}
            height={800}
            fetchPriority="high"
            decoding="async"
          />
          <span className="gallery-zoom-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="10.5" cy="10.5" r="5.5" />
              <path d="M15 15l4.5 4.5M10.5 8v5M8 10.5h5" />
            </svg>
          </span>
        </button>

        {active.verified ? (
          <span className="gallery-verified">
            <ProvenanceBadge status="Verified" compact />
          </span>
        ) : null}

        {count > 1 ? (
          <>
            <button type="button" className="gallery-arrow gallery-arrow-prev" onClick={() => go(-1)} aria-label={t('detail.gallery.prev')}>
              <span aria-hidden="true">‹</span>
            </button>
            <button type="button" className="gallery-arrow gallery-arrow-next" onClick={() => go(1)} aria-label={t('detail.gallery.next')}>
              <span aria-hidden="true">›</span>
            </button>
          </>
        ) : null}
        <span className="gallery-counter" aria-live="polite">
          {formatNumber(index + 1)} {t('detail.gallery.of')} {formatNumber(count)}
        </span>
      </div>

      {count > 1 ? (
        <ol className="gallery-thumbs" aria-label={t('detail.gallery.label')}>
          {media.map((item, position) => {
            const thumb = presentVehicleImage(item, [320]);
            return (
              <li key={`${item.src}-${position}`}>
                <button
                  type="button"
                  className={position === index ? 'gallery-thumb is-active' : 'gallery-thumb'}
                  onClick={() => setIndex(position)}
                  aria-label={`${t('detail.gallery.label')} ${formatNumber(position + 1)}`}
                  aria-current={position === index ? 'true' : undefined}
                >
                  <img
                    src={thumb.src}
                    alt=""
                    width={160}
                    height={100}
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                  />
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}

      {open ? (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('detail.gallery.lightbox')}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeViewer();
          }}
        >
          <div className="gallery-lightbox-panel">
            <button
              ref={closeRef}
              type="button"
              className="gallery-lightbox-close"
              onClick={closeViewer}
              aria-label={t('detail.gallery.close')}
            >
              <span aria-hidden="true">×</span>
            </button>
            <img
              className="gallery-lightbox-image"
              src={full.src}
              srcSet={full.srcSet}
              sizes="min(1100px, 92vw)"
              alt={active.alt}
              width={1600}
              height={1000}
            />
            {count > 1 ? (
              <>
                <button
                  type="button"
                  className="gallery-arrow gallery-arrow-prev"
                  onClick={() => go(-1)}
                  aria-label={t('detail.gallery.prev')}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  className="gallery-arrow gallery-arrow-next"
                  onClick={() => go(1)}
                  aria-label={t('detail.gallery.next')}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </>
            ) : null}
          </div>
          <p className="gallery-lightbox-counter">
            {formatNumber(index + 1)} {t('detail.gallery.of')} {formatNumber(count)}
          </p>
        </div>
      ) : null}
    </section>
  );
}
