import { useState } from 'react';
import type { ListingCard as Listing } from '../api/listings';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { responsiveImage } from '../media/media';

const statusKeys: Record<string, MessageKey> = {
  draft: 'marketplace.status.draft',
  active: 'marketplace.status.active',
  reference: 'marketplace.status.reference',
  paused: 'marketplace.status.paused',
  archived: 'marketplace.status.archived'
};

export function ListingCard({ listing }: { listing: Listing }) {
  const { t, formatNumber } = useI18n();
  const [imageFailed, setImageFailed] = useState(false);
  const [showReasons, setShowReasons] = useState(false);

  const image = listing.image && !imageFailed ? listing.image : null;
  const imageSource = image ? responsiveImage(image.src) : null;
  const statusKey = listing.concept ? 'marketplace.status.concept' : statusKeys[listing.status];
  const ready = listing.activation.canActivate;
  const reasons = listing.activation.reasons;

  let priceLabel = t('marketplace.noPrice');
  if (listing.concept) {
    priceLabel = t('marketplace.concept');
  } else if (listing.price.amount != null) {
    priceLabel = `${formatNumber(listing.price.amount)} ${listing.price.currency}`;
  }

  return (
    <article className="listing-card">
      <div className="vehicle-media">
        {image && imageSource ? (
          <img
            src={imageSource.src}
            srcSet={imageSource.srcSet}
            sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px"
            alt={image.alt}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            width={640}
            height={420}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="vehicle-media-fallback" aria-hidden="true">
            <span>{listing.brandName}</span>
            <strong>{listing.modelName}</strong>
          </div>
        )}
        <span className="availability-pill">
          {statusKey ? t(statusKey) : listing.status}
        </span>
      </div>

      <div className="vehicle-body">
        <p className="vehicle-eyebrow">
          {listing.brandName} · {listing.modelYear ?? '—'} · {listing.markets.join(' / ') || '—'}
        </p>
        <h3>{listing.modelName}</h3>

        <div className="listing-price-row">
          <p className="vehicle-price">{priceLabel}</p>
          {!listing.concept && listing.price.amount != null ? (
            <span className={`price-badge ${listing.price.verified ? 'is-verified' : 'is-reference'}`}>
              {listing.price.verified ? t('marketplace.price.verified') : t('marketplace.price.reference')}
            </span>
          ) : null}
        </div>

        <div className="listing-meta">
          <span>
            {formatNumber(listing.images.length)} {t('marketplace.images')}
          </span>
          <span className={`readiness-badge ${ready ? 'is-ready' : 'is-blocked'}`}>
            {ready ? t('marketplace.readiness.ready') : t('marketplace.readiness.blocked')}
          </span>
        </div>

        {reasons.length > 0 ? (
          <div className="listing-reasons">
            <button
              type="button"
              className="link-button"
              aria-expanded={showReasons}
              onClick={() => setShowReasons((value) => !value)}
            >
              {t('marketplace.readiness.reasons')} ({formatNumber(reasons.length)})
            </button>
            {showReasons ? (
              <ul>
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {listing.price.source ? (
          <p className="listing-source" title={listing.price.source}>
            {t('marketplace.priceSource')}: {listing.price.source}
          </p>
        ) : null}
      </div>
    </article>
  );
}
