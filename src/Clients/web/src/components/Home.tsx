import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchBrands, fetchVehicleFacets, fetchVehicles, type Brand, type VehicleCard as Vehicle } from '../api/catalog';
import { FilterBar, type SortOrder, type ViewMode } from './FilterBar';
import { Marketplace } from './Marketplace';
import { MarketPulse } from './decision/MarketPulse';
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
import {
  paramSearchSegment,
  parseStructuredSearch,
  removeSearchSegment,
  replaceSearchSegment,
  type SearchSegment
} from '../search/structuredSearch';
import { SearchAssist } from './SearchAssist';
import { VoiceSearchButton } from './VoiceSearchButton';
import { useServerData } from '../ssr/serverData';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';
import { responsiveImage } from '../media/media';

const PAGE_SIZE = 24;

const FEATURED_FALLBACK = {
  brandName: 'Porsche',
  modelName: '911 GT3 RS',
  powerHp: 518 as number | null,
  modelYear: 2026,
  drivetrain: 'RWD'
};

export function Home() {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  useStaticSeoHead();
  const [params, setParams] = useSearchParams();

  const serverHome = useServerData()?.home;
  const hasInitialFilter =
    Boolean(
      params.get('brand') ||
        params.get('search')?.trim() ||
        params.get('bodyType') ||
        params.get('fuelType') ||
        params.get('model') ||
        params.get('year') ||
        params.get('transmission')
    ) ||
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
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(
    Boolean(initialHome) &&
      !initialHome?.totalCapped &&
      (initialHome?.vehicles.length ?? 0) < (initialHome?.totalCount ?? 0)
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [quickView, setQuickView] = useState<Vehicle | null>(null);

  const activeBrand = params.get('brand') ?? '';
  const search = sanitizeSearchQuery(params.get('search') ?? '');
  const bodyType = params.get('bodyType') ?? '';
  const fuelType = params.get('fuelType') ?? '';
  const modelParam = params.get('model') ?? '';
  const yearParam = params.get('year') ?? '';
  const transmissionParam = params.get('transmission') ?? '';
  const rawSort = params.get('sort') ?? 'relevance';
  const sort: SortOrder = ['relevance', 'brand', 'model', 'year', 'power'].includes(rawSort) ? (rawSort as SortOrder) : 'relevance';
  const viewMode: ViewMode = params.get('view') === 'list' ? 'list' : 'grid';
  const structured = useMemo(() => parseStructuredSearch(search), [search]);

  const explicitYear = /^(?:19[89]|20[0-3])\d$/.test(yearParam) ? Number(yearParam) : undefined;
  const effectiveBrand = activeBrand || structured.filters.brand || '';
  const effectiveModel = modelParam || structured.filters.model || '';
  const effectiveYear = explicitYear ?? structured.filters.year;
  const effectiveBodyType = bodyType || structured.filters.bodyType || '';
  const effectiveFuelType = fuelType || structured.filters.fuelType || '';
  const effectiveTransmission = transmissionParam || structured.filters.transmission || '';
  const hasActiveFilter = Boolean(
    effectiveBrand ||
      effectiveModel ||
      effectiveYear != null ||
      effectiveBodyType ||
      effectiveFuelType ||
      effectiveTransmission
  );

  const explicitSegments = useMemo(() => {
    const segments: SearchSegment[] = [];
    const matchesStructured = (kind: SearchSegment['kind'], value: string) =>
      structured.segments.some(
        (segment) => segment.kind === kind && segment.value.toLowerCase() === value.toLowerCase()
      );
    const add = (
      kind: 'brand' | 'model' | 'year' | 'body' | 'fuel' | 'transmission',
      raw: string,
      value: string
    ) => {
      if (!raw.trim()) return;
      if (matchesStructured(kind, value)) return;
      segments.push(paramSearchSegment(kind, raw, value, segments.length));
    };
    add('brand', brands.find((brand) => brand.slug === activeBrand)?.name ?? activeBrand, activeBrand);
    add('model', modelParam, modelParam);
    add('year', yearParam, yearParam);
    add('body', bodyType, bodyType);
    add('fuel', fuelType, fuelType);
    add('transmission', transmissionParam, transmissionParam);
    return segments;
  }, [activeBrand, bodyType, brands, fuelType, modelParam, structured.segments, transmissionParam, yearParam]);

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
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
    },
    [setParams]
  );

  const clearFilters = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  const submitHeroSearch = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const query = String(new FormData(event.currentTarget).get('search') ?? '').trim();
      updateParams({ search: query || null });
      document.getElementById('catalog')?.scrollIntoView();
    },
    [updateParams]
  );

  const submitVoiceSearch = useCallback(
    (transcript: string) => {
      const query = sanitizeSearchQuery(transcript);
      if (!query) return;
      const input = document.querySelector<HTMLInputElement>('.hero-search input[name="search"]');
      if (input) input.value = query;
      updateParams({ search: query });
      document.getElementById('catalog')?.scrollIntoView();
    },
    [updateParams],
  );

  const currentParams = useMemo(() => {
    const entries: Record<string, string> = {};
    if (activeBrand) entries.brand = activeBrand;
    if (modelParam) entries.model = modelParam;
    if (yearParam) entries.year = yearParam;
    if (search.trim()) entries.search = search.trim();
    if (bodyType) entries.bodyType = bodyType;
    if (fuelType) entries.fuelType = fuelType;
    if (transmissionParam) entries.transmission = transmissionParam;
    if (sort !== 'relevance') entries.sort = sort;
    if (viewMode !== 'grid') entries.view = viewMode;
    return entries;
  }, [activeBrand, bodyType, fuelType, modelParam, search, sort, transmissionParam, viewMode, yearParam]);

  const paramByKind = useMemo(
    () =>
      ({
        brand: 'brand',
        model: 'model',
        year: 'year',
        body: 'bodyType',
        fuel: 'fuelType',
        transmission: 'transmission'
      }) as const,
    []
  );

  const removeSegment = useCallback(
    (segment: SearchSegment) => {
      if (segment.source === 'param') {
        if (segment.kind !== 'unknown' && segment.kind !== 'price') {
          updateParams({ [paramByKind[segment.kind]]: null });
        }
        return;
      }
      const nextSearch = removeSearchSegment(search, segment);
      const patch: Record<string, string | null> = { search: nextSearch || null };
      if (
        segment.kind === 'brand' &&
        activeBrand &&
        activeBrand.toLowerCase() === segment.value.toLowerCase()
      ) {
        patch.brand = null;
      }
      if (
        segment.kind === 'model' &&
        modelParam &&
        modelParam.toLowerCase() === segment.value.toLowerCase()
      ) {
        patch.model = null;
      }
      if (segment.kind === 'year' && yearParam === segment.value) {
        patch.year = null;
      }
      if (segment.kind === 'body' && bodyType.toLowerCase() === segment.value.toLowerCase()) {
        patch.bodyType = null;
      }
      if (segment.kind === 'fuel' && fuelType.toLowerCase() === segment.value.toLowerCase()) {
        patch.fuelType = null;
      }
      if (
        segment.kind === 'transmission' &&
        transmissionParam &&
        transmissionParam.toLowerCase() === segment.value.toLowerCase()
      ) {
        patch.transmission = null;
      }
      updateParams(patch);
    },
    [
      activeBrand,
      bodyType,
      fuelType,
      modelParam,
      paramByKind,
      search,
      transmissionParam,
      updateParams,
      yearParam
    ]
  );

  const replaceSegment = useCallback(
    (segment: SearchSegment, value: string) => {
      if (segment.source === 'param') {
        if (segment.kind !== 'unknown' && segment.kind !== 'price') {
          updateParams({ [paramByKind[segment.kind]]: value.trim() || null });
        }
        return;
      }
      const nextSearch = replaceSearchSegment(search, segment, value);
      updateParams({ search: nextSearch || null });
    },
    [paramByKind, search, updateParams]
  );

  // Explicit facet controls (brand/body/fuel) take precedence over the same filter kind
  // typed in search, so switching them strips the parsed token instead of leaving a
  // contradictory chip behind.
  const handleFacetChange = useCallback(
    (kind: SearchSegment['kind'], paramKey: string, value: string) => {
      let nextSearch = search;
      for (const segment of [...structured.segments].reverse()) {
        if (segment.kind === kind && segment.source === 'search') {
          nextSearch = removeSearchSegment(nextSearch, segment);
        }
      }
      const patch: Record<string, string | null> = { [paramKey]: value.trim() || null };
      if (nextSearch !== search) patch.search = nextSearch || null;
      updateParams(patch);
    },
    [search, structured.segments, updateParams]
  );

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
        {
          brand: effectiveBrand || undefined,
          model: effectiveModel || undefined,
          year: effectiveYear,
          search: structured.residual || undefined,
          bodyType: effectiveBodyType || undefined,
          fuelType: effectiveFuelType || undefined,
          transmission: effectiveTransmission || undefined,
          sort,
          page: 1,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
        .then((result) => {
          if (controller.signal.aborted) return;
          setVehicles(result.items);
          setPage(1);
          setHasMore(result.hasNext);
          setLoadMoreFailed(false);
          setTotalCount(result.totalCount);
          setTotalCapped(result.totalCapped ?? false);
          setFailed(false);

          if (searchValue.length >= 2 || hasActiveFilter) {
            trackEngagement('Search', undefined, result.totalCount);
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
  }, [
    effectiveBrand,
    effectiveBodyType,
    effectiveFuelType,
    effectiveModel,
    effectiveTransmission,
    effectiveYear,
    hasActiveFilter,
    reloadKey,
    search,
    sort,
    structured.residual
  ]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const next = await fetchVehicles({
        brand: effectiveBrand || undefined,
        model: effectiveModel || undefined,
        year: effectiveYear,
        search: structured.residual || undefined,
        bodyType: effectiveBodyType || undefined,
        fuelType: effectiveFuelType || undefined,
        transmission: effectiveTransmission || undefined,
        sort,
        page: page + 1,
        pageSize: PAGE_SIZE,
      });
      setVehicles((current) => {
        const seen = new Set(current.map((vehicle) => vehicle.id));
        return [...current, ...next.items.filter((vehicle) => !seen.has(vehicle.id))];
      });
      setPage(page + 1);
      setHasMore(next.hasNext);
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [
    loadingMore,
    hasMore,
    effectiveBrand,
    effectiveModel,
    effectiveYear,
    structured.residual,
    effectiveBodyType,
    effectiveFuelType,
    effectiveTransmission,
    sort,
    page
  ]);

  const closeQuickView = useCallback(() => setQuickView(null), []);
  const featuredVehicle =
    vehicles.find((vehicle) => vehicle.seo.slug === 'porsche-911-gt3-rs-2026') ??
    vehicles.find((vehicle) => /porsche/i.test(vehicle.brandName)) ??
    null;
  const featured = featuredVehicle
    ? {
        brandName: featuredVehicle.brandName,
        modelName: featuredVehicle.modelName,
        powerHp: featuredVehicle.powerHp,
        modelYear: featuredVehicle.modelYear,
        drivetrain: featuredVehicle.drivetrain
      }
    : FEATURED_FALLBACK;
  const featuredName = `${featured.brandName} ${featured.modelName}`.trim();
  const heroImage = responsiveImage('/media/curated/porsche-gt3rs-cover.jpg', [640, 1080]);

  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <img
            className="hero-backdrop"
            src={heroImage.src}
            srcSet={heroImage.srcSet}
            sizes="100vw"
            alt=""
            width={1600}
            height={900}
            fetchPriority="high"
            decoding="async"
          />
          <OrosiLight />
          <ParticleField className="hero-particles" />
          <span className="hero-scrim" aria-hidden="true" />
          <div className="shell hero-inner">
            <p className="hero-kicker">{t('hero.kicker')}</p>
            <h1 id="hero-title">
              {t('hero.title.prefix')}
              <br />
              <em>{t('hero.title.highlight')}</em>
            </h1>
            <p className="hero-lead">{t('hero.lead')}</p>
            <div className="hero-actions">
              <a className="hero-round-cta" href="#catalog">
                <span aria-hidden="true">←</span>
                {t('hero.cta.catalog')}
              </a>
              <a className="hero-text-link" href="#brands">{t('hero.cta.brands')}</a>
            </div>
            <div className="hero-meta">
              <div className="hero-meta-model">
                <strong>{featuredName}</strong>
                <small>{t('hero.meta.note')}</small>
              </div>
              <ul className="hero-meta-specs">
                <li>
                  <b>{featured.powerHp != null ? formatNumber(featured.powerHp) : '—'}</b>
                  {t('hero.meta.power')}
                </li>
                <li>
                  <b>{formatNumber(featured.modelYear)}</b>
                  {t('hero.meta.year')}
                </li>
                <li>
                  <b>{featured.drivetrain}</b>
                  {t('hero.meta.drivetrain')}
                </li>
              </ul>
              <form className="hero-search" role="search" onSubmit={submitHeroSearch}>
                <input
                  key={search}
                  type="search"
                  name="search"
                  defaultValue={search}
                  placeholder={t('hero.search.placeholder')}
                  aria-label={t('hero.search.label')}
                  autoComplete="off"
                  enterKeyHint="search"
                />
                <VoiceSearchButton onTranscript={submitVoiceSearch} />
                <button type="submit" aria-label={t('hero.search.submit')}>
                  <span aria-hidden="true">←</span>
                </button>
              </form>
            </div>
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
              activeBrand={effectiveBrand}
              search={search}
              bodyType={effectiveBodyType}
              fuelType={effectiveFuelType}
              structured={structured}
              explicitSegments={explicitSegments}
              onRemoveSegment={removeSegment}
              onReplaceSegment={replaceSegment}
              bodyTypeOptions={bodyTypeOptions}
              fuelTypeOptions={fuelTypeOptions}
              onBrandChange={(value) => handleFacetChange('brand', 'brand', value)}
              onSearchChange={(value) => updateParams({ search: value || null })}
              onBodyTypeChange={(value) => handleFacetChange('body', 'bodyType', value)}
              onFuelTypeChange={(value) => handleFacetChange('fuel', 'fuelType', value)}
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
              <button
                type="button"
                className="button"
                onClick={() => {
                  setFailed(false);
                  setLoading(true);
                  setReloadKey((key) => key + 1);
                }}
              >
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
                hasActiveFilter={hasActiveFilter}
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
              <p className="search-summary" role="status" aria-atomic="true">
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
              {vehicles.length > 0 && hasMore ? (
                <div className="load-more">
                  {loadMoreFailed ? (
                    <p className="auth-error" role="alert">{t('catalog.loadMoreError')}</p>
                  ) : null}
                  <button type="button" className="button" onClick={() => void loadMore()} disabled={loadingMore}>
                    {loadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>

        <Marketplace />
        <MarketPulse />
      </main>

      {quickView ? <QuickView vehicle={quickView} onClose={closeQuickView} /> : null}
    </>
  );
}

