import { Link } from '../i18n/LocalizedLink';
import { useCart } from '../cart/useCart';
import { useCartVehicles } from '../cart/useCartVehicles';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { useReferencePrices } from '../reference/useReferencePrice';
import { MoneyText } from './ui/MoneyText';

export function CartPage() {
  const { t, formatNumber } = useI18n();
  const { items, count, loading, error, pendingId, remove, refresh } = useCart();
  const { vehicles, loading: vehiclesLoading, failed } = useCartVehicles(items.map((line) => line.vehicleId));
  const { prices } = useReferencePrices();

  const priceOf = (vehicleId: string): { amount: number | null; currency: string } => {
    const reference = prices[vehicleId];
    const fallback = vehicles[vehicleId]?.price.amount;
    return {
      amount: reference?.amount ?? (typeof fallback === 'number' ? fallback : null),
      currency: reference?.currency ?? vehicles[vehicleId]?.price.currency ?? 'USD',
    };
  };

  const subtotal = items.reduce((total, line) => total + (priceOf(line.vehicleId).amount ?? 0), 0);
  const pricedCount = items.filter((line) => priceOf(line.vehicleId).amount != null).length;
  const currency = items.map((line) => priceOf(line.vehicleId).currency).find(Boolean) ?? 'USD';
  const busy = loading || (items.length > 0 && vehiclesLoading);

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell cart-page">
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
                const linePrice = priceOf(line.vehicleId);
                return (
                  <li key={line.vehicleId} className="cart-page-line">
                    <Link className="cart-page-media" to={`/vehicles/${vehicle?.seo.slug ?? line.vehicleId}`}>
                      {vehicle?.image ? (
                        <img
                          src={responsiveImage(vehicle.image.src, [320, 640]).src}
                          srcSet={responsiveImage(vehicle.image.src, [320, 640]).srcSet}
                          sizes="240px"
                          alt={vehicle.image.alt}
                          width={240}
                          height={150}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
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
                      <span>
                        <MoneyText
                          amount={linePrice.amount}
                          currency={linePrice.currency}
                          fallback={t('vehicle.priceOnRequest')}
                        />
                      </span>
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
                  <dd>
                    <MoneyText
                      amount={pricedCount === 0 ? null : subtotal}
                      currency={currency}
                      fallback="—"
                    />
                  </dd>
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