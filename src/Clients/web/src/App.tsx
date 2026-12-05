import { useEffect, useState } from 'react';
import { fetchBrands, fetchVehicles, type Brand, type VehicleCard as Vehicle } from './api/catalog';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { VehicleCard } from './components/VehicleCard';

export default function App() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [activeBrand, setActiveBrand] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
          setError(null);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            console.error('Failed to load vehicles', cause);
            setError('بارگذاری کاتالوگ ناموفق بود. لطفاً دوباره تلاش کنید.');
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
            <p className="hero-kicker">کاتالوگ تأییدشده · بازار خلیج فارس</p>
            <h1 id="hero-title">
              خودروی بعدی‌ات را
              <span> با اطمینان انتخاب کن.</span>
            </h1>
            <p className="hero-lead">
              مشخصات فنی، قیمت و موجودی — همه در یک‌جا و با منبع مشخص. بدون وعده‌ی مبهم، بدون
              داده‌ی تأییدنشده.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#catalog">
                دیدن کاتالوگ
              </a>
              <a className="button button-ghost" href="#brands">
                برندها
              </a>
            </div>
            <ul className="hero-stats">
              <li>
                <strong>{brands.length || '—'}</strong>
                <span>برند فعال</span>
              </li>
              <li>
                <strong>{loading ? '…' : vehicles.length}</strong>
                <span>خودروی نمایش‌داده‌شده</span>
              </li>
              <li>
                <strong>۱۰۰٪</strong>
                <span>داده‌ی دارای منبع</span>
              </li>
            </ul>
          </div>
        </section>

        <section id="catalog" className="catalog shell" aria-labelledby="catalog-title">
          <div className="section-heading">
            <div>
              <h2 id="catalog-title">کاتالوگ خودرو</h2>
              <p>فیلتر برند و جستجو در مدل، تیپ و سال مدل.</p>
            </div>
            <span className="mock-badge">داده‌ی نمونه (MSW)</span>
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

          {error ? (
            <div className="state-box" role="alert">
              <p>{error}</p>
              <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>
                تلاش دوباره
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
              <p>خودرویی با این فیلتر پیدا نشد.</p>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setSearch('');
                  setActiveBrand('');
                }}
              >
                پاک کردن فیلترها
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
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <p>VELORA — اسکلت فاز ۰؛ داده‌ی این صفحه نمونه است.</p>
          <p>ساخته‌شده با ASP.NET Core، React و MSW.</p>
        </div>
      </footer>
    </>
  );
}
