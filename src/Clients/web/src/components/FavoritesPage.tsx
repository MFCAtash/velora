import { useEffect, useMemo, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { useDiscovery } from '../discovery/discoveryStore';
import { clearFavoritesWithToast } from '../discovery/discoveryToasts';
import { useI18n } from '../i18n/useI18n';
import { VehicleCard } from './VehicleCard';

export function FavoritesPage() {
  const { t, formatNumber } = useI18n();
  const { favoriteIds } = useDiscovery();
  const [result, setResult] = useState<{ key: string; vehicles: Vehicle[]; failed: boolean }>({
    key: '',
    vehicles: [],
    failed: false,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const idsKey = useMemo(() => favoriteIds.join(','), [favoriteIds]);
  const requestKey = `${idsKey}#${reloadKey}`;

  useEffect(() => {
    const controller = new AbortController();

    if (favoriteIds.length === 0) return;

    void Promise.allSettled(favoriteIds.map((id) => fetchVehicle(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;

      const loaded = results
        .filter((result): result is PromiseFulfilledResult<VehicleDetail> => result.status === 'fulfilled')
        .map((result) => result.value.card);
      const anyRejected = results.some((result) => result.status === 'rejected');

      // Preserve favorite order.
      const order = new Map(favoriteIds.map((id, index) => [id, index]));
      loaded.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

      setResult({ key: requestKey, vehicles: loaded, failed: anyRejected });
    });

    return () => controller.abort();
    // requestKey + idsKey capture membership changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const loading = favoriteIds.length > 0 && result.key !== requestKey;
  const failed = !loading && result.failed;
  const vehicles = result.vehicles;

  return (
    <main id="main-content" tabIndex={-1} className="catalog shell favorites-page" aria-labelledby="favorites-title">
      <div className="section-heading">
        <div>
          <h2 id="favorites-title">{t('discovery.favorites')}</h2>
          <p>{t('compare.subtitle')}</p>
        </div>
        {favoriteIds.length > 0 ? (
          <button type="button" className="button button-ghost" onClick={() => clearFavoritesWithToast(formatNumber)}>{t('discovery.clearFavorites')}</button>
        ) : null}
      </div>

      {favoriteIds.length === 0 ? (
        <div className="state-box">
          <p>{t('discovery.favoritesEmpty')}</p>
          <Link className="button" to="/#catalog">{t('hero.cta.catalog')}</Link>
        </div>
      ) : loading ? (
        <div className="vehicle-grid" aria-busy="true">
          {favoriteIds.slice(0, 6).map((id) => (
            <div className="vehicle-card skeleton" key={id}>
              <div className="skeleton-media" />
              <div className="skeleton-line" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {failed ? (
            <div className="state-box" role="alert">
              <p>{t('compare.failed')}</p>
              <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>{t('compare.retry')}</button>
            </div>
          ) : null}
          <div className="vehicle-grid">
            {vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} />)}
          </div>
        </>
      )}
    </main>
  );
}
