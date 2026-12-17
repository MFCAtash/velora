import { useEffect, useRef, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { vehicleTitle } from '../api/vehicleTitle';
import { useVehicleSummaries } from '../discovery/useVehicleSummaries';
import { useSimilarVehicles } from '../discovery/useSimilarVehicles';
import { useDiscovery } from '../discovery/discoveryStore';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { useReferencePrices } from '../reference/useReferencePrice';

const RECENT_LIMIT = 6;
const SIMILAR_LIMIT = 6;

function priceText(
  amount: number | null,
  currency: string,
  formatNumber: (value: number) => string,
  onRequest: string,
): string {
  return amount == null ? onRequest : `${formatNumber(amount)} ${currency}`;
}

interface DiscoveryRailsProps {
  currentVehicleId: string;
  bodyType: string;
  priceAmount: number | null;
}

/**
 * Two horizontal discovery rails at the foot of a product page: "recently viewed" (resolved from
 * the first-party recently-viewed cookie via the shared catalog summary cache) and "similar
 * vehicles" (real catalog neighbours ranked by body class and price). Renders nothing when both
 * are empty, so a first visit never shows an empty shelf.
 */
export function DiscoveryRails({ currentVehicleId, bodyType, priceAmount }: DiscoveryRailsProps) {
  const { t, formatNumber } = useI18n();
  const { prices } = useReferencePrices();
  const { recentIds } = useDiscovery();
  const recent = recentIds.filter((id) => id !== currentVehicleId).slice(0, RECENT_LIMIT);
  const recentSummaries = useVehicleSummaries(recent);

  // The rails sit at the foot of a long product page. Fetching "similar vehicles" on
  // initial load would add an API request (and re-render) to the critical path without
  // anything being visible; wait until the user scrolls near the rails instead.
  const [nearViewport, setNearViewport] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (nearViewport) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNearViewport(true);
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [nearViewport]);

  const similar = useSimilarVehicles({
    excludeId: currentVehicleId,
    bodyType,
    priceAmount,
    limit: SIMILAR_LIMIT,
    enabled: nearViewport,
  });

  const hasRecent = recent.length > 0;
  const hasSimilar = similar.length > 0;

  if (!hasRecent && !hasSimilar) {
    return <div ref={sentinelRef} className="discovery-sentinel" aria-hidden="true" />;
  }

  return (
    <section className="discovery-rails" aria-label={t('rail.title')}>
      {hasRecent ? (
        <div className="discovery-rail">
          <h2 className="discovery-rail-head">{t('rail.recent.title')}</h2>
          <ul className="discovery-rail-track">
            {recent.map((id) => {
              const summary = recentSummaries[id];
              const name = summary?.label ?? t('rail.loading');
              const image = summary?.image ? responsiveImage(summary.image) : null;
              return (
                <li key={id} className="discovery-card">
                  {summary?.slug ? (
                    <Link className="discovery-card-link" to={`/vehicles/${summary.slug}`}>
                      <span className="discovery-card-media">
                        {image ? (
                          <img
                            src={image.src}
                            srcSet={image.srcSet}
                            sizes="220px"
                            alt=""
                            width={220}
                            height={140}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className="discovery-card-media-empty" aria-hidden="true" />
                        )}
                      </span>
                      <strong className="discovery-card-name">{name}</strong>
                      <span className="discovery-card-price">
                        {priceText(
                          prices[id]?.amount ?? null,
                          prices[id]?.currency ?? 'USD',
                          formatNumber,
                          t('vehicle.priceOnRequest'),
                        )}
                      </span>
                    </Link>
                  ) : (
                    <span className="discovery-card-link is-loading" aria-busy="true">
                      <span className="discovery-card-media discovery-card-media-empty" aria-hidden="true" />
                      <strong className="discovery-card-name">{name}</strong>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {hasSimilar ? (
        <div className="discovery-rail">
          <h2 className="discovery-rail-head">{t('rail.similar.title')}</h2>
          <ul className="discovery-rail-track">
            {similar.map((card) => {
              const image = card.image ? responsiveImage(card.image.src) : null;
              return (
                <li key={card.id} className="discovery-card">
                  <Link className="discovery-card-link" to={`/vehicles/${card.seo.slug}`}>
                    <span className="discovery-card-media">
                      {image ? (
                        <img
                          src={image.src}
                          srcSet={image.srcSet}
                          sizes="220px"
                          alt=""
                          width={220}
                          height={140}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span className="discovery-card-media-empty" aria-hidden="true" />
                      )}
                    </span>
                    <strong className="discovery-card-name">
                      {vehicleTitle([card.brandName, card.modelName, card.trimName])}
                    </strong>
                    <span className="discovery-card-price">
                      {priceText(
                        prices[card.id]?.amount ?? card.price.amount,
                        prices[card.id]?.currency ?? card.price.currency,
                        formatNumber,
                        t('vehicle.priceOnRequest'),
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
