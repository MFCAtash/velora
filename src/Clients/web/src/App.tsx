import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { fetchBrands, fetchVehicles, type Brand, type VehicleCard as Vehicle } from './api/catalog';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { VehicleCard } from './components/VehicleCard';
import { Marketplace } from './components/Marketplace';
import { mocksEnabled } from './config/env';
import { useI18n } from './i18n/useI18n';
import { ThemeProvider } from './theme/ThemeProvider';

function Home() {
  const { t, formatNumber } = useI18n();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [activeBrand, setActiveBrand] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchBrands(controller.signal)
      .then((page) => setBrands(page.items))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          console.error('Failed to load brands', cause);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetchVehicles({ brand: activeBrand || undefined, search }, controller.signal)
        .then((page) => {
          setVehicles(page.items);
          setFailed(false);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            console.error('Failed to load vehicles', cause);
            setFailed(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeBrand, search, reloadKey]);

  return (
    <>
      <Header />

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
              <a className="button button-primary" href="#catalog">
                {t('hero.cta.catalog')}
              </a>
              <a className="button button-ghost" href="#brands">
                {t('hero.cta.brands')}
              </a>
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
            {mocksEnabled ? (
              <span className="mock-badge">{t('catalog.sampleBadge')}</span>
            ) : null}
          </div>

          <div id="brands">
            <FilterBar
              brands={brands}
              activeBrand={activeBrand}
              search={search}
              onBrandChange={setActiveBrand}
              onSearchChange={setSearch}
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
            <div className="vehicle-grid" aria-busy="true" aria-live="polite">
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
              <button
                type="button"
                className="button"
                onClick={() => {
                  setSearch('');
                  setActiveBrand('');
                }}
              >
                {t('catalog.clearFilters')}
              </button>
            </div>
          ) : (
            <div className="vehicle-grid">
              {vehicles.map((vehicle) => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>
          )}
        </section>

        <Marketplace />
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <p>{t('footer.note')}</p>
          <p>{t('footer.stack')}</p>
        </div>
      </footer>
    </>
  );
}
const VehicleDetailPage = lazy(() => import('./components/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage })));
const ListingDetailPage = lazy(() => import('./components/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage })));
const NotFound = lazy(() => import('./components/NotFound').then((m) => ({ default: m.NotFound })));

export default function App() {
  return (
    <ThemeProvider>
      <Suspense fallback={<div className="state-box" role="status"><p>Loading…</p></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/vehicles/:slug" element={<VehicleDetailPage />} />
          <Route path="/listings/:reference" element={<ListingDetailPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ThemeProvider>
  );
}
