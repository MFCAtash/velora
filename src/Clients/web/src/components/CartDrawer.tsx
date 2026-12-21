import { useEffect } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { useCart } from '../cart/useCart';
import { useCartVehicles } from '../cart/useCartVehicles';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { useReferencePrices } from '../reference/useReferencePrice';
import { MoneyText } from './ui/MoneyText';

export function CartDrawer() {
  const { t } = useI18n();
  const { items, drawerOpen, closeDrawer, remove, pendingId, error, refresh, loading } = useCart();
  const { vehicles } = useCartVehicles(items.map((line) => line.vehicleId));
  const { prices } = useReferencePrices();

  // Cart lines carry only ids; the amount comes from the public reference listing,
  // falling back to the catalog card when it happens to carry a price.
  const priceOf = (vehicleId: string): { amount: number | null; currency: string } => {
    const reference = prices[vehicleId];
    const fallback = vehicles[vehicleId]?.price.amount;
    return {
      amount: reference?.amount ?? (typeof fallback === 'number' ? fallback : null),
      currency: reference?.currency ?? vehicles[vehicleId]?.price.currency ?? 'USD',
    };
  };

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

  const subtotal = items.reduce((total, line) => total + (priceOf(line.vehicleId).amount ?? 0), 0);
  const pricedCount = items.filter((line) => priceOf(line.vehicleId).amount != null).length;
  const currency = items.map((line) => priceOf(line.vehicleId).currency).find(Boolean) ?? 'USD';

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
                const linePrice = priceOf(line.vehicleId);
                return (
                  <li key={line.vehicleId} className="cart-line">
                    <div className="cart-line-media">
                      {vehicle?.image ? (
                        <img
                          src={responsiveImage(vehicle.image.src, [320]).src}
                          alt={vehicle.image.alt}
                          width={96}
                          height={64}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                    </div>
                    <div className="cart-line-text">
                      <p className="cart-line-brand">{vehicle?.brandName ?? '—'}</p>
                      <Link className="cart-line-name" to={`/vehicles/${vehicle?.seo.slug ?? line.vehicleId}`} onClick={closeDrawer}>
                        {vehicle?.modelName ?? line.vehicleId}
                      </Link>
                      <p className="cart-line-price">
                        <MoneyText
                          amount={linePrice.amount}
                          currency={linePrice.currency}
                          fallback={t('vehicle.priceOnRequest')}
                          size="sm"
                        />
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
            <strong>
              <MoneyText
                amount={items.length === 0 || pricedCount === 0 ? null : subtotal}
                currency={currency}
                fallback="—"
              />
            </strong>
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