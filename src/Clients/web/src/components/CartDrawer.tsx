import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart/useCart';
import { useCartVehicles } from '../cart/useCartVehicles';
import { useI18n } from '../i18n/useI18n';

export function CartDrawer() {
  const { t, formatNumber } = useI18n();
  const { items, drawerOpen, closeDrawer, remove, pendingId, error, refresh, loading } = useCart();
  const { vehicles } = useCartVehicles(items.map((line) => line.vehicleId));

  useEffect(() => {
    if (!drawerOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeDrawer();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  const subtotal = items.reduce((total, line) => {
    const amount = vehicles[line.vehicleId]?.price.amount;
    return total + (typeof amount === 'number' ? amount : 0);
  }, 0);
  const pricedCount = items.filter((line) => typeof vehicles[line.vehicleId]?.price.amount === 'number').length;
  const currency = items.map((line) => vehicles[line.vehicleId]?.price.currency).find(Boolean) ?? 'USD';

  return (
    <div className="cart-drawer-root">
      <button type="button" className="cart-drawer-scrim" aria-label={t('cart.close')} onClick={closeDrawer} />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
        <header className="cart-drawer-head">
          <div>
            <p className="cart-drawer-kicker">{t('header.nav.cart')}</p>
            <h2 id="cart-drawer-title">{t('cart.drawer.title')}</h2>
          </div>
          <button type="button" className="icon-chip cart-drawer-close" onClick={closeDrawer} aria-label={t('cart.close')}>
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div className="cart-drawer-body">
          {loading ? (
            <p className="cart-muted">{t('cart.loading')}</p>
          ) : error ? (
            <div className="cart-error">
              <p>{t('cart.loadError')}</p>
              <button type="button" className="button button-ghost" onClick={refresh}>{t('cart.retry')}</button>
            </div>
          ) : items.length === 0 ? (
            <div className="cart-empty">
              <p>{t('cart.empty')}</p>
              <Link className="button" to="/#catalog" onClick={closeDrawer}>{t('cart.emptyCta')}</Link>
            </div>
          ) : (
            <ul className="cart-drawer-list">
              {items.map((line) => {
                const vehicle = vehicles[line.vehicleId];
                return (
                  <li key={line.vehicleId} className="cart-line">
                    <div className="cart-line-media">
                      {vehicle?.image ? <img src={vehicle.image.src} alt={vehicle.image.alt} width={96} height={64} loading="lazy" /> : null}
                    </div>
                    <div className="cart-line-text">
                      <p className="cart-line-brand">{vehicle?.brandName ?? '—'}</p>
                      <Link className="cart-line-name" to={`/vehicles/${vehicle?.seo.slug ?? line.vehicleId}`} onClick={closeDrawer}>
                        {vehicle?.modelName ?? line.vehicleId}
                      </Link>
                      <p className="cart-line-price">
                        {vehicle?.price.amount == null
                          ? t('vehicle.priceOnRequest')
                          : `${formatNumber(vehicle.price.amount)} ${vehicle.price.currency}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="link-button cart-line-remove"
                      onClick={() => void remove(line.vehicleId)}
                      disabled={pendingId === line.vehicleId}
                    >
                      {t('cart.remove')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="cart-drawer-foot">
          <div className="cart-drawer-total">
            <span>{t('cart.subtotal')}</span>
            <strong>{items.length === 0 || pricedCount === 0 ? '—' : `${formatNumber(subtotal)} ${currency}`}</strong>
          </div>
          <Link className="button button-primary cart-drawer-cta" to="/cart" onClick={closeDrawer}>
            {t('cart.drawer.view')}
          </Link>
          <p className="cart-note">{t('cart.priceNote')}</p>
        </footer>
      </aside>
    </div>
  );
}