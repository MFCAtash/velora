import { useEffect, useState } from 'react';
import { fetchListings, type ListingCard as Listing } from '../api/listings';
import { ListingCard } from './ListingCard';
import { Skeleton } from './ui/Skeleton';
import { mocksEnabled } from '../config/env';
import { useI18n } from '../i18n/useI18n';

export function Marketplace() {
  const { t, formatNumber } = useI18n();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchListings(controller.signal)
      .then((page) => {
        setListings(page.items);
        setFailed(false);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          console.error('Failed to load listings', cause);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadKey]);

  const readyCount = listings.filter((listing) => listing.activation.canActivate).length;

  return (
    <section id="marketplace" className="catalog shell" aria-labelledby="marketplace-title">
      <div className="section-heading">
        <div>
          <h2 id="marketplace-title">{t('marketplace.title')}</h2>
          <p>{t('marketplace.subtitle')}</p>
        </div>
        {mocksEnabled ? (
          <span className="mock-badge">{t('marketplace.badge')}</span>
        ) : null}
      </div>

      {failed ? (
        <div className="state-box" role="alert">
          <p>{t('marketplace.error')}</p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setFailed(false);
              setLoading(true);
              setReloadKey((key) => key + 1);
            }}
          >
            {t('marketplace.retry')}
          </button>
        </div>
      ) : loading ? (
        <Skeleton
          preset="card"
          count={3}
          label={t('skeleton.listings')}
          className="vehicle-grid"
        />
      ) : listings.length === 0 ? (
        <div className="state-box">
          <p>{t('marketplace.empty')}</p>
        </div>
      ) : (
        <>
          <p className="marketplace-summary">
            {t('marketplace.readiness.ready')}: {formatNumber(readyCount)} / {formatNumber(listings.length)}
          </p>
          <div className="vehicle-grid">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
