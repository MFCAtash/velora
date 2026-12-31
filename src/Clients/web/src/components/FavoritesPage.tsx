import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { restoreFavoritesSnapshot, useDiscovery } from '../discovery/discoveryStore';
import { clearFavoritesWithToast } from '../discovery/discoveryToasts';
import { localizePath } from '../i18n/locale';
import { useI18n } from '../i18n/useI18n';
import { VehicleCard } from './VehicleCard';
import { Skeleton } from './ui/Skeleton';

const MAX_SHARED_FAVORITES = 50;

function parseSharedIds(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw.split(',')) {
    const value = part.trim().slice(0, 64);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    ids.push(value);
    if (ids.length >= MAX_SHARED_FAVORITES) break;
  }
  return ids;
}

export function FavoritesPage() {
  const { t, formatNumber, language } = useI18n();
  const { favoriteIds } = useDiscovery();
  const [params] = useSearchParams();
  const sharedIds = useMemo(() => parseSharedIds(params.get('ids')), [params]);
  const fromLink = sharedIds.length > 0;
  const activeIds = fromLink ? sharedIds : favoriteIds;
  const [result, setResult] = useState<{ key: string; vehicles: Vehicle[]; failed: boolean }>({
    key: '',
    vehicles: [],
    failed: false,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [copyResult, setCopyResult] = useState<{ url: string; state: 'copied' | 'failed' } | null>(null);
  const [imported, setImported] = useState(false);

  const idsKey = useMemo(() => activeIds.join(','), [activeIds]);
  const requestKey = `${idsKey}#${reloadKey}`;

  useEffect(() => {
    const controller = new AbortController();

    if (activeIds.length === 0) return;

    void Promise.allSettled(activeIds.map((id) => fetchVehicle(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;

      const loaded = results
        .filter((result): result is PromiseFulfilledResult<VehicleDetail> => result.status === 'fulfilled')
        .map((result) => result.value.card);
      const anyRejected = results.some((result) => result.status === 'rejected');

      // Preserve favorite order.
      const order = new Map(activeIds.map((id, index) => [id, index]));
      loaded.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

      setResult({ key: requestKey, vehicles: loaded, failed: anyRejected });
    });

    return () => controller.abort();
    // requestKey + idsKey capture membership changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const loading = activeIds.length > 0 && result.key !== requestKey;
  const failed = !loading && result.failed;
  const vehicles = result.vehicles;

  const shareUrl = useMemo(() => {
    const origin = typeof window === 'undefined' ? '' : window.location.origin;
    const query = new URLSearchParams();
    if (activeIds.length > 0) query.set('ids', activeIds.join(','));
    const search = query.toString();
    return `${origin}${localizePath('/favorites', language)}${search ? `?${search}` : ''}`;
  }, [activeIds, language]);
  const copyState = copyResult?.url === shareUrl ? copyResult.state : 'idle';

  async function copyShareLink(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(shareUrl);
      setCopyResult({ url: shareUrl, state: 'copied' });
    } catch {
      setCopyResult({ url: shareUrl, state: 'failed' });
    }
  }

  function importShared(): void {
    restoreFavoritesSnapshot(activeIds);
    setImported(true);
  }

  return (
    <main id="main-content" tabIndex={-1} className="catalog shell favorites-page" aria-labelledby="favorites-title">
      <div className="section-heading">
        <div>
          <h2 id="favorites-title">{t('discovery.favorites')}</h2>
          <p>{t('favorites.subtitle')}</p>
        </div>
        {!fromLink && favoriteIds.length > 0 ? (
          <button type="button" className="button button-ghost" onClick={() => clearFavoritesWithToast(formatNumber)}>{t('discovery.clearFavorites')}</button>
        ) : null}
      </div>

      {activeIds.length === 0 ? (
        <div className="state-box">
          <p>{t('discovery.favoritesEmpty')}</p>
          <Link className="button" to="/#catalog">{t('hero.cta.catalog')}</Link>
        </div>
      ) : loading ? (
        <Skeleton
          preset="card"
          count={Math.min(activeIds.length, 6)}
          label={t('skeleton.favorites')}
          className="vehicle-grid"
        />
      ) : (
        <>
          {fromLink ? (
            <div className="compare-note" role="status">
              <p>{t('favorites.share.fromLink')}</p>
              <button type="button" className="button" onClick={importShared}>
                {t('favorites.share.import')}
              </button>
              {imported ? <p className="auth-success">{t('favorites.share.imported')}</p> : null}
            </div>
          ) : null}
          {failed ? (
            <div className="state-box" role="alert">
              <p>{t('favorites.failed')}</p>
              <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>{t('favorites.retry')}</button>
            </div>
          ) : null}
          <div className="vehicle-grid">
            {vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} />)}
          </div>
          <section className="compare-share" aria-labelledby="favorites-share-title">
            <div className="compare-share-copy">
              <h2 id="favorites-share-title">{t('favorites.share.title')}</h2>
              <p className="compare-share-note">{t('favorites.share.note')}</p>
              <div className="compare-share-row">
                <input
                  className="compare-share-input"
                  readOnly
                  value={shareUrl}
                  aria-label={t('favorites.share.linkLabel')}
                  onFocus={(event) => event.currentTarget.select()}
                />
                <button type="button" className="button button-primary" onClick={() => void copyShareLink()}>
                  {t('favorites.share.copy')}
                </button>
              </div>
              {copyState === 'copied' ? <p className="compare-share-status" role="status">{t('favorites.share.copied')}</p> : null}
              {copyState === 'failed' ? <p className="compare-share-status is-error" role="alert">{t('favorites.share.copyFailed')}</p> : null}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
