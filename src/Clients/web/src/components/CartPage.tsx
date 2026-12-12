import { Link } from 'react-router-dom';
import { useCart } from '../cart/useCart';
import { useCartVehicles } from '../cart/useCartVehicles';
import { useI18n } from '../i18n/useI18n';
import { Header } from './Header';

export function CartPage() {
  const { t, formatNumber } = useI18n();
  const { items, count, loading, error, pendingId, remove, refresh } = useCart();
  const { vehicles, loading: vehiclesLoading, failed } = useCartVehicles(items.map((line) => line.vehicleId));

  const subtotal = items.reduce((total, line) => {
    const amount = vehicles[line.vehicleId]?.price.amount;
    return total + (typeof amount === 'number' ? amount : 0);
  }, 0);
  const pricedCount = items.filter((line) => typeof vehicles[line.vehicleId]?.price.amount === 'number').length;
  const currency = items.map((line) => vehicles[line.vehicleId]?.price.currency).find(Boolean) ?? 'USD';
  const busy = loading || (items.length > 0 && vehiclesLoading);

  return (
    <>
      <Header />
      <main className="shell cart-page">
        <section className="page-head">
          <p className="hero-kicker">{t('header.nav.cart')}</p>
          <h1>{t('cart.title')}</h1>
          <p className="page-lead">{t('cart.lead')}</p>
        </section>

        {busy ? (
          <p className="cart-muted" role="status">{t('cart.loading')}</p>
        ) : error || failed ? (
          <div className="state-box" role="alert">
            <p>{t('cart.loadError')}</p>
            <button type="button" className="button" onClick={refresh}>{t('cart.retry')}</button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-box cart-empty-page">
            <p>{t('cart.empty')}</p>
            <Link className="button button-primary" to="/#catalog">{t('cart.emptyCta')}</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <ul className="cart-page-list">
              {items.map((line) => {
                const vehicle = vehicles[line.vehicleId];
                return (
                  <li key={line.vehicleId} className="cart-page-line">
                    <Link className="cart-page-media" to={`/vehicles/${vehicle?.seo.slug ?? line.vehicleId}`}>
                      {vehicle?.image ? <img src={vehicle.image.src} alt={vehicle.image.alt} width={240} height={150} loading="lazy" /> : null}
                    </Link>
                    <div className="cart-page-info">
                      <p className="cart-line-brand">{vehicle?.brandName ?? '—'}</p>
                      <h2>
                        <Link to={`/vehicles/${vehicle?.seo.slug ?? line.vehicleId}`}>
                          {vehicle?.modelName ?? line.vehicleId}
                        </Link>
                      </h2>
                      <p className="cart-page-meta">
                        {vehicle?.generation ? `${vehicle.generation} · ` : ''}{vehicle?.modelYear ?? ''}
                        {vehicle?.powerHp ? ` · ${formatNumber(vehicle.powerHp)} ${t('vehicle.powerUnit')}` : ''}
                      </p>
                    </div>
                    <div className="cart-page-price">
                      <span>{vehicle?.price.amount == null ? t('vehicle.priceOnRequest') : `${formatNumber(vehicle.price.amount)} ${vehicle.price.currency}`}</span>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => void remove(line.vehicleId)}
                        disabled={pendingId === line.vehicleId}
                      >
                        {t('cart.remove')}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside className="cart-summary">
              <h2>{t('cart.title')}</h2>
              <p className="cart-summary-count">
                {formatNumber(count)} {t('cart.itemCount')}
              </p>
              <dl className="cart-summary-rows">
                <div>
                  <dt>{t('cart.subtotal')}</dt>
                  <dd>{pricedCount === 0 ? '—' : `${formatNumber(subtotal)} ${currency}`}</dd>
                </div>
              </dl>
              <Link className="button button-primary cart-summary-cta" to="/sales">{t('cart.checkout')}</Link>
              <p className="cart-note">{t('cart.priceNote')}</p>
              <p className="cart-note">{t('cart.checkoutNote')}</p>
              <Link className="link-button" to="/#catalog">{t('cart.emptyCta')}</Link>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}