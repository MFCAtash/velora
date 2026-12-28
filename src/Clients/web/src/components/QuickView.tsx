import { useEffect, useRef } from 'react';
import { Link } from '../i18n/LocalizedLink';
import type { VehicleCard as Vehicle } from '../api/catalog';
import { useI18n } from '../i18n/useI18n';
import { mediaAccentStyle, presentVehicleImage } from '../media/vehicleImage';
import { useBlurhashPlaceholder } from '../media/useBlurhashPlaceholder';
import { vehicleTitle } from '../api/vehicleTitle';
import { trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { toggleCompareWithToast, toggleFavoriteWithToast } from '../discovery/discoveryToasts';
import { MAX_COMPARE } from '../discovery/discoveryStore';

export function QuickView({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = `${vehicle.brandName} ${vehicle.modelName}`.trim();
  const toastName = vehicleTitle([vehicle.brandName, vehicle.modelName, vehicle.trimName]);
  const image = vehicle.image ? presentVehicleImage(vehicle.image) : null;
  const blurhashUrl = useBlurhashPlaceholder(image?.blurhash ?? null);
  const imageStyle = image ? mediaAccentStyle(image.accentColor) : undefined;

  const favoriteActive = discovery.favoriteIds.includes(vehicle.id);
  const compareActive = discovery.compareIds.includes(vehicle.id);
  const compareFull = discovery.compareIds.length >= MAX_COMPARE && !compareActive;

  useEffect(() => {
    trackEngagement('QuickView', vehicle.id);
  }, [vehicle.id]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="quickview-scrim" onClick={onClose} role="presentation">
      <section
        className="quickview-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quickview-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="quickview-header">
          <div>
            <p className="vehicle-eyebrow">
              {vehicle.brandName} · {vehicle.modelYear} · {vehicle.generation ?? '—'}
            </p>
            <h3 id="quickview-title">{title}{vehicle.trimName ? ` ${vehicle.trimName}` : ''}</h3>
          </div>
          <button ref={closeRef} type="button" className="button button-ghost quickview-close" onClick={onClose} aria-label={t('discovery.close')}>
            ×
          </button>
        </div>

        {image ? (
          <div
            className={image.accentColor ? 'quickview-media has-media-accent' : 'quickview-media'}
            style={imageStyle}
            data-exif-removed={vehicle.image?.exifRemoved ? 'true' : undefined}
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
              className="quickview-image"
              src={image.src}
              srcSet={image.srcSet}
              sizes="(max-width: 720px) 92vw, 640px"
              alt={vehicle.image?.alt ?? ''}
              width={640}
              height={420}
              decoding="async"
            />
          </div>
        ) : (
          <div className="vehicle-media-fallback quickview-fallback" aria-hidden="true">
            <span>{vehicle.brandName}</span>
            <strong>{vehicle.modelName}</strong>
          </div>
        )}

        <dl className="quickview-specs">
          <div><dt>{t('filter.bodyType')}</dt><dd>{vehicle.bodyType || '—'}</dd></div>
          <div><dt>{t('vehicle.spec.fuel')}</dt><dd>{vehicle.fuelType || '—'}</dd></div>
          <div><dt>{t('compare.row.transmission')}</dt><dd>{vehicle.transmission || '—'}</dd></div>
          <div><dt>{t('vehicle.spec.drivetrain')}</dt><dd>{vehicle.drivetrain || '—'}</dd></div>
          <div><dt>{t('vehicle.spec.power')}</dt><dd>{vehicle.powerHp == null ? '—' : `${formatNumber(vehicle.powerHp)} ${t('vehicle.powerUnit')}`}</dd></div>
          <div><dt>{t('compare.row.verification')}</dt><dd>{vehicle.verificationStatus || '—'}</dd></div>
        </dl>

        {vehicle.isConcept ? <p className="muted-note">{t('marketplace.concept')}</p> : null}

        <div className="quickview-actions">
          <button
            type="button"
            className={favoriteActive ? 'button is-pressed' : 'button'}
            aria-pressed={favoriteActive}
            onClick={() => toggleFavoriteWithToast(vehicle.id, toastName)}
          >
            {favoriteActive ? t('discovery.favoriteRemove') : t('discovery.favorite')}
          </button>
          <button
            type="button"
            className={compareActive ? 'button is-pressed' : 'button'}
            aria-pressed={compareActive}
            disabled={compareFull}
            title={compareFull ? t('discovery.compareMax') : undefined}
            onClick={() => toggleCompareWithToast(vehicle.id, toastName)}
          >
            {compareActive ? t('discovery.compareRemove') : t('discovery.compare')}
          </button>
          <Link className="button button-primary" to={`/vehicles/${vehicle.seo.slug}`} onClick={onClose}>{t('vehicle.view')}</Link>
        </div>
      </section>
    </div>
  );
}
