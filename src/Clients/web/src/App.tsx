import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useSearchParams } from 'react-router-dom';
import { fetchBrands, fetchVehicleFacets, fetchVehicles, type Brand, type VehicleCard as Vehicle } from './api/catalog';
import { FilterBar, type SortOrder, type ViewMode } from './components/FilterBar';
import { Marketplace } from './components/Marketplace';
import { QuickView } from './components/QuickView';
import { SiteLayout } from './components/SiteLayout';
import { VehicleCard } from './components/VehicleCard';
import { AuthProvider } from './auth/AuthProvider';
import { CartProvider } from './cart/CartProvider';
import { CartDrawer } from './components/CartDrawer';
import { mocksEnabled } from './config/env';
import { addRecentSearch, trackEngagement } from './discovery/discoveryStore';
import { useI18n } from './i18n/useI18n';
import { ReferencePriceProvider } from './reference/ReferencePriceProvider';
import { ThemeProvider } from './theme/ThemeProvider';

function Home() {
  const { t, formatNumber } = useI18n();
  const [params, setParams] = useSearchParams();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalCapped, setTotalCapped] = useState(false);
  const [bodyTypeOptions, setBodyTypeOptions] = useState<string[]>([]);
  const [fuelTypeOptions, setFuelTypeOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [quickView, setQuickView] = useState<Vehicle | null>(null);

  const activeBrand = params.get('brand') ?? '';
  const search = params.get('search') ?? '';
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
    const controller = new AbortController();

    fetchBrands(controller.signal)
      .then((page) => setBrands(page.items))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) console.error('Failed to load brands', cause);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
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
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);

      const trimmedSearch = search.trim();
      if (trimmedSearch.length >= 2) addRecentSearch(trimmedSearch);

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

          if (trimmedSearch.length >= 2 || activeBrand || bodyType || fuelType) {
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
      <main>
        <section className="hero" aria-labelledby="hero-title">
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
            <div className={viewMode === 'list' ? 'vehicle-grid is-list' : 'vehicle-grid'} aria-busy="true" aria-live="polite">
              {Array.from({ length: 6 }, (_, index) => (
                <div className="vehicle-card skeleton" key={index}>
                  <div className="skeleton-media" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line short" />
                  <div className="skeleton-line" />
                </div>
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="state-box">
              <p>{t('catalog.empty')}</p>
              <button type="button" className="button" onClick={clearFilters}>{t('catalog.clearFilters')}</button>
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

const VehicleDetailPage = lazy(() => import('./components/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage })));
const ListingDetailPage = lazy(() => import('./components/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage })));
const ComparePage = lazy(() => import('./components/ComparePage').then((m) => ({ default: m.ComparePage })));
const FavoritesPage = lazy(() => import('./components/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const GaragePage = lazy(() => import('./components/GaragePage').then((m) => ({ default: m.GaragePage })));
const AlertsPage = lazy(() => import('./components/AlertsPage').then((m) => ({ default: m.AlertsPage })));
const AdminConsolePage = lazy(() => import('./components/AdminConsolePage').then((m) => ({ default: m.AdminConsolePage })));
const CrmPipelinePage = lazy(() => import('./components/CrmPipelinePage').then((m) => ({ default: m.CrmPipelinePage })));
const OrderTrackingPage = lazy(() => import('./components/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })));
const SalesPage = lazy(() => import('./components/SalesPage').then((m) => ({ default: m.SalesPage })));
const NotFound = lazy(() => import('./components/NotFound').then((m) => ({ default: m.NotFound })));
const LoginPage = lazy(() => import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./components/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyEmailPage = lazy(() => import('./components/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('./components/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./components/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const MfaPage = lazy(() => import('./components/auth/MfaPage').then((m) => ({ default: m.MfaPage })));
const CatalogPage = lazy(() => import('./components/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const StyleGuidePage = lazy(() => import('./components/StyleGuidePage').then((m) => ({ default: m.StyleGuidePage })));
const CartPage = lazy(() => import('./components/CartPage').then((m) => ({ default: m.CartPage })));

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <ReferencePriceProvider>
            <Suspense fallback={<div className="state-box" role="status"><p>Loading…</p></div>}>
              <Routes>
                <Route element={<SiteLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/vehicles/:slug" element={<VehicleDetailPage />} />
                  <Route path="/listings/:reference" element={<ListingDetailPage />} />
                  <Route path="/catalog" element={<CatalogPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/styleguide" element={<StyleGuidePage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/garage" element={<GaragePage />} />
                  <Route path="/alerts" element={<AlertsPage />} />
                  <Route path="/orders" element={<OrderTrackingPage />} />
                  <Route path="/admin" element={<AdminConsolePage />} />
                  <Route path="/crm" element={<CrmPipelinePage />} />
                  <Route path="/sales" element={<SalesPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/mfa" element={<MfaPage />} />
              </Routes>
            </Suspense>
            <CartDrawer />
          </ReferencePriceProvider>
        </CartProvider>
      </AuthProvider>
      {/* Compare tray is rendered on catalog; Compare/Favorites pages keep their own controls. */}
    </ThemeProvider>
  );
}
