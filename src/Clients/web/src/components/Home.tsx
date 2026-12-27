import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchBrands, fetchVehicleFacets, fetchVehicles, type Brand, type VehicleCard as Vehicle } from '../api/catalog';
import { FilterBar, type SortOrder, type ViewMode } from './FilterBar';
import { Marketplace } from './Marketplace';
import { QuickView } from './QuickView';
import { VehicleCard } from './VehicleCard';
import { Skeleton } from './ui/Skeleton';
import { GirihDivider } from './identity/GirihDivider';
import { OrosiLight } from './identity/OrosiLight';
import { ParticleField } from './identity/ParticleField';
import { mocksEnabled } from '../config/env';
import { addRecentSearch, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { useI18n } from '../i18n/useI18n';
import { hasFoldableSearchCharacters, sanitizeSearchQuery } from '../search/searchText';
import { SearchAssist } from './SearchAssist';
import { useServerData } from '../ssr/serverData';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';
export function Home() {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  useStaticSeoHead();
  const [params, setParams] = useSearchParams();

  const serverHome = useServerData()?.home;
  const hasInitialFilter =
    Boolean(params.get('brand') || params.get('search')?.trim() || params.get('bodyType') || params.get('fuelType')) ||
    (params.get('sort') ?? 'relevance') !== 'relevance';
  const initialHome = hasInitialFilter ? undefined : serverHome;
  const skipBrandsFetch = useRef(Boolean(initialHome));
  const skipFacetsFetch = useRef(Boolean(initialHome));
  const skipVehiclesFetch = useRef(Boolean(initialHome));

  const [brands, setBrands] = useState<Brand[]>(initialHome?.brands ?? []);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialHome?.vehicles ?? []);
  const [totalCount, setTotalCount] = useState(initialHome?.totalCount ?? 0);
  const [totalCapped, setTotalCapped] = useState(initialHome?.totalCapped ?? false);
  const [bodyTypeOptions, setBodyTypeOptions] = useState<string[]>(() =>
    (initialHome?.facets.bodyTypes ?? []).map((f) => f.value).filter(Boolean).sort((a, b) => a.localeCompare(b)),
  );
  const [fuelTypeOptions, setFuelTypeOptions] = useState<string[]>(() =>
    (initialHome?.facets.fuelTypes ?? []).map((f) => f.value).filter(Boolean).sort((a, b) => a.localeCompare(b)),
  );
  const [loading, setLoading] = useState(!initialHome);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [quickView, setQuickView] = useState<Vehicle | null>(null);

  const activeBrand = params.get('brand') ?? '';
  const search = sanitizeSearchQuery(params.get('search') ?? '');
  const bodyType = params.get('bodyType') ?? '';
  const fuelType = params.get('fuelType') ?? '';
  const rawSort = params.get('sort') ?? 'relevance';
  const sort: SortOrder = ['relevance', 'brand', 'model', 'year', 'power'].includes(rawSort) ? (rawSort as SortOrder) : 'relevance';
  const viewMode: ViewMode = params.get('view') === 'list' ? 'list' : 'grid';

  function updateParams(patch: Record<string, string | null>): void {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(patch)) {
          if (value && value.trim()) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  const clearFilters = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  const currentParams = useMemo(() => {
    const entries: Record<string, string> = {};
    if (activeBrand) entries.brand = activeBrand;
    if (search.trim()) entries.search = search.trim();
    if (bodyType) entries.bodyType = bodyType;
    if (fuelType) entries.fuelType = fuelType;
    if (sort !== 'relevance') entries.sort = sort;
    if (viewMode !== 'grid') entries.view = viewMode;
    return entries;
  }, [activeBrand, bodyType, fuelType, search, sort, viewMode]);

  useEffect(() => {
    if (skipBrandsFetch.current) {
      skipBrandsFetch.current = false;
      return;
    }

    const controller = new AbortController();

    fetchBrands(controller.signal)
      .then((page) => setBrands(page.items))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) console.error('Failed to load brands', cause);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (skipFacetsFetch.current) {
      skipFacetsFetch.current = false;
      return;
    }

    const controller = new AbortController();

    fetchVehicleFacets(controller.signal)
      .then((facets) => {
        if (controller.signal.aborted) return;
        setBodyTypeOptions(facets.bodyTypes.map((f) => f.value).filter(Boolean).sort((a, b) => a.localeCompare(b)));
        setFuelTypeOptions(facets.fuelTypes.map((f) => f.value).filter(Boolean).sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => {
        /* Facets are progressive enhancement; filters still work without them. */
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (skipVehiclesFetch.current) {
      skipVehiclesFetch.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);

      const searchValue = search.trim();
      if (searchValue.length >= 2) addRecentSearch(searchValue);

      fetchVehicles(
        { brand: activeBrand || undefined, search, bodyType: bodyType || undefined, fuelType: fuelType || undefined, sort },
        controller.signal,
      )
        .then((page) => {
          if (controller.signal.aborted) return;
          setVehicles(page.items);
          setTotalCount(page.totalCount);
          setTotalCapped(page.totalCapped ?? false);
          setFailed(false);

          if (searchValue.length >= 2 || activeBrand || bodyType || fuelType) {
            trackEngagement('Search', undefined, page.totalCount);
          }
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            console.error('Failed to load vehicles', cause);
            setFailed(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeBrand, search, bodyType, fuelType, sort, reloadKey]);

  const closeQuickView = useCallback(() => setQuickView(null), []);

  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <OrosiLight />
          <ParticleField className="hero-particles" />
          <div className="shell hero-inner">
            <p className="hero-kicker">{t('hero.kicker')}</p>
            <h1 id="hero-title">
              {t('hero.title.prefix')}
              <span> {t('hero.title.highlight')}</span>
            </h1>
            <p className="hero-lead">{t('hero.lead')}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#catalog">{t('hero.cta.catalog')}</a>
              <a className="button button-ghost" href="#brands">{t('hero.cta.brands')}</a>
            </div>
            <ul className="hero-stats">
              <li>
                <strong>{brands.length ? formatNumber(brands.length) : '—'}</strong>
                <span>{t('hero.stat.brands')}</span>
              </li>
              <li>
                <strong>{loading ? '…' : formatNumber(vehicles.length)}</strong>
                <span>{t('hero.stat.vehicles')}</span>
              </li>
              <li>
                <strong>{t('hero.stat.sourcedValue')}</strong>
                <span>{t('hero.stat.sourced')}</span>
              </li>
            </ul>
          </div>
        </section>

        <GirihDivider className="home-girih" />

        <section id="catalog" className="catalog shell" aria-labelledby="catalog-title">
          <div className="section-heading">
            <div>
              <h2 id="catalog-title">{t('catalog.title')}</h2>
              <p>{t('catalog.subtitle')}</p>
            </div>
            {mocksEnabled ? <span className="mock-badge">{t('catalog.sampleBadge')}</span> : null}
          </div>

          <div id="brands">
            <FilterBar
              brands={brands}
              activeBrand={activeBrand}
              search={search}
              bodyType={bodyType}
              fuelType={fuelType}
              bodyTypeOptions={bodyTypeOptions}
              fuelTypeOptions={fuelTypeOptions}
              onBrandChange={(value) => updateParams({ brand: value || null })}
              onSearchChange={(value) => updateParams({ search: value || null })}
              onBodyTypeChange={(value) => updateParams({ bodyType: value || null })}
              onFuelTypeChange={(value) => updateParams({ fuelType: value || null })}
              sort={sort}
              onSortChange={(value) => updateParams({ sort: value === 'relevance' ? null : value })}
              view={viewMode}
              onViewChange={(value) => updateParams({ view: value === 'grid' ? null : value })}
              currentParams={currentParams}
              onRestoreSaved={(saved) => setParams(new URLSearchParams(saved.params), { replace: true })}
              onClearFilters={clearFilters}
            />
          </div>

          {failed ? (
            <div className="state-box" role="alert">
              <p>{t('catalog.error')}</p>
              <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>
                {t('catalog.retry')}
              </button>
            </div>
          ) : loading ? (
            <Skeleton
              preset="card"
              count={6}
              label={t('skeleton.vehicles')}
              className={viewMode === 'list' ? 'vehicle-grid is-list' : 'vehicle-grid'}
            />
          ) : vehicles.length === 0 ? (
            <div className="state-box">
              <p>{t('catalog.empty')}</p>
              {search.trim() ? (
                <p className="state-box-hint">
                  {t('catalog.empty.searchHint', { query: search.trim() })}
                </p>
              ) : null}
              {search.trim() && hasFoldableSearchCharacters(search) ? (
                <p className="state-box-hint">{t('catalog.empty.foldHint')}</p>
              ) : null}
              <SearchAssist
                search={search}
                hasActiveFilter={Boolean(activeBrand || bodyType || fuelType)}
                onApplyBrand={(brand) => updateParams({ brand, search: null })}
                onApplySearch={(query) => updateParams({ search: query })}
              />
              <div className="state-box-actions">
                {search.trim() ? (
                  <button
                    type="button"
                    className="button"
                    onClick={() => updateParams({ search: null })}
                  >
                    {t('catalog.results.clearSearch')}
                  </button>
                ) : null}
                <button type="button" className="button" onClick={clearFilters}>
                  {t('catalog.clearFilters')}
                </button>
              </div>
              {brands.length > 0 ? (
                <div className="state-box-suggestions">
                  <p className="state-box-suggestions-title">{t('catalog.empty.suggestedBrands')}</p>
                  <div className="state-box-chips">
                    {brands.slice(0, 5).map((brand) => (
                      <button
                        key={brand.slug}
                        type="button"
                        className="chip"
                        onClick={() => updateParams({ brand: brand.slug, search: null })}
                      >
                        {brand.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {discovery.recentSearches.length > 0 ? (
                <div className="state-box-suggestions">
                  <p className="state-box-suggestions-title">{t('catalog.empty.recent')}</p>
                  <div className="state-box-chips">
                    {discovery.recentSearches.slice(0, 5).map((recent) => (
                      <button
                        key={recent}
                        type="button"
                        className="chip"
                        onClick={() => updateParams({ search: recent })}
                      >
                        {recent}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <p className="search-summary" role="status">
                <span className="search-summary-count">
                  {totalCapped
                    ? t('catalog.results.countCapped', { count: formatNumber(totalCount) })
                    : t('catalog.results.count', { count: formatNumber(totalCount) })}
                </span>
                {search.trim() ? (
                  <>
                    <span className="search-summary-query">
                      {t('catalog.results.for', { query: search.trim() })}
                    </span>
                    <button
                      type="button"
                      className="link-button search-summary-clear"
                      onClick={() => updateParams({ search: null })}
                    >
                      {t('catalog.results.clearSearch')}
                    </button>
                  </>
                ) : null}
              </p>
              <div className={viewMode === 'list' ? 'vehicle-grid is-list' : 'vehicle-grid'}>
                {vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} onQuickView={setQuickView} />)}
              </div>
            </>
          )}
        </section>

        <Marketplace />
      </main>

      {quickView ? <QuickView vehicle={quickView} onClose={closeQuickView} /> : null}
    </>
  );
}

