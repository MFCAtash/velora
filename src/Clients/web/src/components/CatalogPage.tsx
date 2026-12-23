import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchBrands, fetchVehicleFacets, type Brand, type VehicleFacets } from '../api/catalog';
import { Link } from '../i18n/LocalizedLink';
import { useI18n } from '../i18n/useI18n';
import { useServerData } from '../ssr/serverData';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';

export function CatalogPage() {
  const { t, formatNumber } = useI18n();
  useStaticSeoHead();
  const serverCatalog = useServerData()?.catalog;
  const skipInitialFetch = useRef(Boolean(serverCatalog));
  const [brands, setBrands] = useState<Brand[]>(serverCatalog?.brands ?? []);
  const [facets, setFacets] = useState<VehicleFacets | null>(serverCatalog?.facets ?? null);
  const [loading, setLoading] = useState(!serverCatalog);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }

    const controller = new AbortController();
    Promise.all([fetchBrands(controller.signal), fetchVehicleFacets(controller.signal)])
      .then(([brandPage, vehicleFacets]) => {
        if (controller.signal.aborted) return;
        setBrands(brandPage.items);
        setFacets(vehicleFacets);
        setFailed(false);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailed(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setFailed(false);
    setReloadKey((key) => key + 1);
  }

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const facet of facets?.brands ?? []) map[facet.value] = facet.count;
    return map;
  }, [facets]);

  const ordered = useMemo(
    () => [...brands].sort((a, b) => (counts[b.slug] ?? 0) - (counts[a.slug] ?? 0) || a.name.localeCompare(b.name)),
    [brands, counts]
  );

  const totalModels = useMemo(() => Object.values(counts).reduce((sum, value) => sum + value, 0), [counts]);

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell catalog-page">
        <section className="page-head">
          <p className="hero-kicker">{t('catalogPage.kicker')}</p>
          <h1>{t('catalogPage.title')}</h1>
          <p className="page-lead">{t('catalogPage.lead')}</p>
          <ul className="page-stats">
            <li>
              <strong>{loading ? '…' : formatNumber(brands.length)}</strong>
              <span>{t('catalogPage.stat.brands')}</span>
            </li>
            <li>
              <strong>{loading ? '…' : formatNumber(totalModels)}</strong>
              <span>{t('catalogPage.stat.models')}</span>
            </li>
          </ul>
        </section>

        {failed ? (
          <div className="state-box" role="alert">
            <p>{t('catalogPage.error')}</p>
            <button type="button" className="button" onClick={retry}>
              {t('catalogPage.retry')}
            </button>
          </div>
        ) : loading ? (
          <div className="brand-grid" aria-busy="true">
            {Array.from({ length: 8 }, (_, index) => (
              <div className="brand-tile skeleton" key={index}>
                <div className="skeleton-line short" />
                <div className="skeleton-line" />
              </div>
            ))}
          </div>
        ) : (
          <ul className="brand-grid">
            {ordered.map((brand) => (
              <li key={brand.id} className="brand-tile">
                <span className="brand-tile-monogram" aria-hidden="true">{brand.name.slice(0, 2).toUpperCase()}</span>
                <div className="brand-tile-body">
                  <h2>{brand.name}</h2>
                  <p>{`${formatNumber(counts[brand.slug] ?? 0)} ${t('catalogPage.models')}`}</p>
                </div>
                <Link className="brand-tile-link" to={`/?brand=${encodeURIComponent(brand.slug)}#catalog`}>
                  {t('catalogPage.viewBrand')}
                  <span aria-hidden="true">←</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}