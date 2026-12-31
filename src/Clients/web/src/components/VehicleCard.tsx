import { useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import type { VehicleCard as Vehicle } from '../api/catalog';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { mediaAccentStyle, presentVehicleImage } from '../media/vehicleImage';
import { useBlurhashPlaceholder } from '../media/useBlurhashPlaceholder';
import { useReferencePrice } from '../reference/useReferencePrice';
import { MoneyText } from './ui/MoneyText';
import { PeekPreview } from './ui/PeekPreview';
import { Tooltip } from './ui/Tooltip';
import { vehicleTitle } from '../api/vehicleTitle';
import { vehicleTransitionNames } from '../navigation/viewTransition';
import { MAX_COMPARE, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { toggleCompareWithToast, toggleFavoriteWithToast } from '../discovery/discoveryToasts';

const availabilityKeys: Record<string, MessageKey> = {
  InStock: 'vehicle.availability.InStock',
  Available: 'vehicle.availability.Available',
  Reserved: 'vehicle.availability.Reserved',
  OutOfStock: 'vehicle.availability.OutOfStock',
  OnRequest: 'vehicle.availability.OnRequest',
  Discontinued: 'vehicle.availability.Discontinued'
};

export function VehicleCard({ vehicle, onQuickView }: { vehicle: Vehicle; onQuickView?: (vehicle: Vehicle) => void }) {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = vehicle.image !== null && !imageFailed;
  const image = vehicle.image ? presentVehicleImage(vehicle.image) : null;
  const blurhashUrl = useBlurhashPlaceholder(showImage ? (image?.blurhash ?? null) : null);
  const imageStyle = image ? mediaAccentStyle(image.accentColor) : undefined;
  const trimName = vehicle.trimName?.trim();
  const showTrim = Boolean(trimName) && trimName?.toLowerCase() !== vehicle.modelName.toLowerCase();
  const availabilityKey = availabilityKeys[vehicle.availability];
  const reference = useReferencePrice(vehicle.id);
  const vehicleName = vehicleTitle([vehicle.brandName, vehicle.modelName, vehicle.trimName]);
  const transitionNames = vehicleTransitionNames(vehicle.seo.slug);

  const favoriteActive = discovery.favoriteIds.includes(vehicle.id);
  const compareActive = discovery.compareIds.includes(vehicle.id);
  const compareFull = discovery.compareIds.length >= MAX_COMPARE && !compareActive;

  const amount = reference?.amount ?? vehicle.price.amount;
  const currency = reference?.currency ?? vehicle.price.currency;
  // An unverified price that came from the public reference listing, not a cleared sale.
  const isReference = reference != null && amount != null && !reference.verified;

  return (
    <article className="vehicle-card">
      <div
        className={image?.accentColor ? 'vehicle-media has-media-accent' : 'vehicle-media'}
        style={{ viewTransitionName: transitionNames.media, ...imageStyle }}
        data-exif-removed={vehicle.image?.exifRemoved ? 'true' : undefined}
      >
        {showImage && image ? (
          <>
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
              src={image.src}
              srcSet={image.srcSet}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px"
              alt={vehicle.image?.alt ?? ''}
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              width={640}
              height={420}
              onError={() => setImageFailed(true)}
            />
          </>
        ) : (
          <div className="vehicle-media-fallback" aria-hidden="true">
            <span>{vehicle.brandName}</span>
            <strong>{vehicle.modelName}</strong>
          </div>
        )}
        <div className="vehicle-badges">
          <span className="availability-pill">
            {availabilityKey ? t(availabilityKey) : vehicle.availability}
          </span>
          {vehicle.isConcept ? <span className="concept-pill">{t('marketplace.status.concept')}</span> : null}
        </div>

        <div className="card-toolbar vehicle-tools" aria-label={t('discovery.compareTray')}>
          <Tooltip label={favoriteActive ? t('discovery.favoriteRemove') : t('discovery.favorite')}>
            <button
              type="button"
              className={favoriteActive ? 'icon-chip is-pressed' : 'icon-chip'}
              aria-pressed={favoriteActive}
              onClick={() => {
                const adding = !favoriteActive;
                toggleFavoriteWithToast(vehicle.id, vehicleName);
                trackEngagement(adding ? 'Favorite' : 'Unfavorite', vehicle.id);
              }}
            >
              <span aria-hidden="true">{favoriteActive ? '★' : '☆'}</span>
              <span className="visually-hidden">{favoriteActive ? t('discovery.favoriteRemove') : t('discovery.favorite')}</span>
            </button>
          </Tooltip>
          <Tooltip
            label={compareFull ? t('discovery.compareMax') : compareActive ? t('discovery.compareRemove') : t('discovery.compare')}
          >
            <button
              type="button"
              className={compareActive ? 'icon-chip is-pressed' : 'icon-chip'}
              aria-pressed={compareActive}
              disabled={compareFull}
              onClick={() => {
                toggleCompareWithToast(vehicle.id, vehicleName);
                trackEngagement('Compare', vehicle.id);
              }}
            >
              <span aria-hidden="true">↔</span>
              <span className="visually-hidden">{compareActive ? t('discovery.compareRemove') : t('discovery.compare')}</span>
            </button>
          </Tooltip>
          {onQuickView ? (
            <button type="button" className="icon-chip" onClick={() => onQuickView(vehicle)} title={t('discovery.quickView')}>
              <span aria-hidden="true">⌕</span>
              <span className="visually-hidden">{t('discovery.quickView')}</span>
            </button>
          ) : null}
          <PeekPreview
            label={t('peek.region', { name: vehicleName })}
            triggerLabel={t('peek.trigger')}
            triggerClassName="icon-chip vehicle-peek-trigger"
            triggerContent={<span aria-hidden="true">◎</span>}
          >
            <div
              className={image?.accentColor ? 'peek-media has-media-accent' : 'peek-media'}
              style={imageStyle}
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
              {showImage && image ? (
                <img
                  src={image.src}
                  srcSet={image.srcSet}
                  sizes="320px"
                  alt={vehicle.image?.alt ?? ''}
                  loading="lazy"
                  decoding="async"
                  width={640}
                  height={420}
                />
              ) : (
                <div className="vehicle-media-fallback" aria-hidden="true">
                  <span>{vehicle.brandName}</span>
                  <strong>{vehicle.modelName}</strong>
                </div>
              )}
            </div>
            <p className="peek-eyebrow">
              {vehicle.brandName} · {vehicle.bodyType} · {vehicle.modelYear}
            </p>
            <h4 className="peek-title">{vehicleName}</h4>
            <dl className="peek-specs">
              <div>
                <dt>{t('vehicle.spec.power')}</dt>
                <dd>{vehicle.powerHp ? `${formatNumber(vehicle.powerHp)} ${t('vehicle.powerUnit')}` : '—'}</dd>
              </div>
              <div>
                <dt>{t('vehicle.spec.fuel')}</dt>
                <dd>{vehicle.fuelType || '—'}</dd>
              </div>
              <div>
                <dt>{t('vehicle.spec.drivetrain')}</dt>
                <dd>{vehicle.drivetrain || '—'}</dd>
              </div>
            </dl>
            <div className="peek-price">
              <span>{availabilityKey ? t(availabilityKey) : vehicle.availability}</span>
              <strong>
                <MoneyText amount={amount} currency={currency} fallback={t('vehicle.priceOnRequest')} />
              </strong>
            </div>
            <p className="peek-hint">{t('peek.hint')}</p>
          </PeekPreview>
        </div>
      </div>

      <div className="vehicle-body">
        <p className="vehicle-eyebrow">
          <b>{vehicle.brandName}</b>
          <span aria-hidden="true">·</span>
          {vehicle.bodyType}
          <span aria-hidden="true">·</span>
          {vehicle.modelYear}
        </p>
        <h3 style={{ viewTransitionName: transitionNames.title }}>
          {vehicle.modelName}
          {showTrim ? <span>{trimName}</span> : null}
        </h3>

        <dl className="vehicle-specs">
          <div>
            <dt>{t('vehicle.spec.power')}</dt>
            <dd>
              {vehicle.powerHp
                ? `${formatNumber(vehicle.powerHp)} ${t('vehicle.powerUnit')}`
                : '—'}
            </dd>
          </div>
          <div>
            <dt>{t('vehicle.spec.fuel')}</dt>
            <dd>{vehicle.fuelType}</dd>
          </div>
          <div>
            <dt>{t('vehicle.spec.drivetrain')}</dt>
            <dd>{vehicle.drivetrain}</dd>
          </div>
        </dl>

        <div className="vehicle-footer">
          <p className="vehicle-price">
            <small title={isReference ? t('vehicle.priceReferenceNote') : undefined}>
              {t('vehicle.priceLabel')}
              {isReference ? <span className="price-badge is-reference">{t('vehicle.priceUnverified')}</span> : null}
            </small>
            <strong>
              <MoneyText amount={amount} currency={currency} fallback={t('vehicle.priceOnRequest')} />
            </strong>
          </p>
          <Link className="button vehicle-cta" to={`/vehicles/${vehicle.seo.slug}`}>
            {t('vehicle.view')}
            <span aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </article>
  );
}