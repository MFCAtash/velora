import { useRef, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { api } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { useCartVehicles } from '../cart/useCartVehicles';
import { stableIdempotencyKey, type SubmissionKeyRef } from '../forms/formSubmission';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { useReferencePrices } from '../reference/useReferencePrice';
import { Input } from './ui/Input';
import { Textarea } from './ui/Textarea';
import { MoneyText } from './ui/MoneyText';

const salesBase = '/api/v1/commerce/sales';

export function CartPage() {
  const { t, formatNumber } = useI18n();
  const { user } = useAuth();
  const { items, count, loading, loadError, mutationError, pendingId, remove, clear, refresh } = useCart();
  const { vehicles, loading: vehiclesLoading, failed } = useCartVehicles(items.map((line) => line.vehicleId));
  const { prices } = useReferencePrices();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState(user?.displayName ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [note, setNote] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutDone, setCheckoutDone] = useState(false);
  const keysRef = useRef<Record<string, string>>({});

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

  async function submitCheckout(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (checkoutBusy || items.length === 0) return;
    const name = customerName.trim();
    const email = customerEmail.trim();
    const phone = customerPhone.trim();
    if (!name || !email || !phone) {
      setCheckoutError(t('cart.checkoutRequired'));
      return;
    }
    setCheckoutBusy(true);
    setCheckoutError(null);
    const failedVehicles: string[] = [];
    for (const line of items) {
      const payload = {
        vehicleId: line.vehicleId,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        note: note.trim() || null,
      };
      const signature = `${line.vehicleId}:${JSON.stringify(payload)}`;
      const keyRef: SubmissionKeyRef = {
        current: keysRef.current[signature]
          ? { signature, key: keysRef.current[signature] }
          : null,
      };
      const idempotencyKey = stableIdempotencyKey(keyRef, signature);
      keysRef.current[signature] = keyRef.current?.key ?? idempotencyKey;
      try {
        await api.post(`${salesBase}/purchase-requests`, payload, undefined, { idempotencyKey });
        delete keysRef.current[signature];
        await remove(line.vehicleId);
      } catch {
        failedVehicles.push(line.vehicleId);
      }
    }
    setCheckoutBusy(false);
    if (failedVehicles.length > 0) {
      setCheckoutError(t('cart.checkoutPartial', { count: formatNumber(failedVehicles.length) }));
      return;
    }
    keysRef.current = {};
    setCheckoutOpen(false);
    setCheckoutDone(true);
    setNote('');
  }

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
        ) : loadError ? (
          <div className="state-box" role="alert">
            <p>{t('cart.loadError')}</p>
            <button type="button" className="button" onClick={refresh}>{t('cart.retry')}</button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-box cart-empty-page">
            {checkoutDone ? (
              <p className="auth-success" role="status">{t('cart.checkoutSuccess')}</p>
            ) : null}
            <p>{t('cart.empty')}</p>
            <div className="garage-vehicle-actions">
              <Link className="button button-primary" to="/#catalog">{t('cart.emptyCta')}</Link>
              {checkoutDone ? (
                <Link className="link-button" to="/sales">{t('sales.myQuotations')}</Link>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="cart-layout">
            {mutationError || failed ? (
              <div className="state-box" role="alert">
                <p>{t(mutationError ? 'cart.mutationError' : 'cart.loadError')}</p>
                {failed ? (
                  <button type="button" className="button" onClick={refresh}>{t('cart.retry')}</button>
                ) : null}
              </div>
            ) : null}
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
              {!user ? (
                <>
                  <Link
                    className="button button-primary cart-summary-cta"
                    to="/login?returnTo=%2Fcart"
                  >
                    {t('cart.checkoutLogin')}
                  </Link>
                  <p className="cart-note">{t('cart.checkoutNote')}</p>
                </>
              ) : checkoutOpen ? (
                <form className="auth-form" onSubmit={(event) => void submitCheckout(event)}>
                  <h3>{t('cart.checkoutTitle')}</h3>
                  <Input
                    id="cart-checkout-name"
                    label={t('sales.name')}
                    value={customerName}
                    maxLength={120}
                    required
                    onChange={(event) => setCustomerName(event.target.value)}
                  />
                  <Input
                    id="cart-checkout-email"
                    type="email"
                    label={t('auth.email')}
                    value={customerEmail}
                    maxLength={320}
                    required
                    onChange={(event) => setCustomerEmail(event.target.value)}
                  />
                  <Input
                    id="cart-checkout-phone"
                    type="tel"
                    label={t('sales.phone')}
                    value={customerPhone}
                    maxLength={32}
                    required
                    onChange={(event) => setCustomerPhone(event.target.value)}
                  />
                  <Textarea
                    id="cart-checkout-note"
                    label={t('sales.note')}
                    value={note}
                    maxLength={2000}
                    onChange={(event) => setNote(event.target.value)}
                  />
                  {checkoutError ? <p className="auth-error" role="alert">{checkoutError}</p> : null}
                  <button type="submit" className="button button-primary" disabled={checkoutBusy}>
                    {checkoutBusy ? t('cart.checkoutSubmitting') : t('cart.checkoutSubmit')}
                  </button>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setCheckoutOpen(false)}
                    disabled={checkoutBusy}
                  >
                    {t('cart.cancel')}
                  </button>
                  <p className="cart-note">{t('cart.checkoutNote')}</p>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="button button-primary cart-summary-cta"
                    onClick={() => {
                      setCheckoutOpen(true);
                      setCheckoutError(null);
                      if (!customerName) setCustomerName(user.displayName ?? '');
                      if (!customerEmail) setCustomerEmail(user.email);
                    }}
                  >
                    {t('cart.checkout')}
                  </button>
                  <p className="cart-note">{t('cart.priceNote')}</p>
                  <p className="cart-note">{t('cart.checkoutNote')}</p>
                </>
              )}
              <Link className="link-button" to="/#catalog">{t('cart.emptyCta')}</Link>
              {items.length > 0 && user ? (
                <button
                  type="button"
                  className="link-button danger-link"
                  onClick={() => void clear()}
                  disabled={pendingId !== null}
                >
                  {t('cart.clear')}
                </button>
              ) : null}
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
