import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../i18n/LocalizedLink';
import { ApiError, api, type PaymentIntentDto } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { MoneyText } from './ui/MoneyText';

type PaymentLabelKey =
  | 'payments.status.pending'
  | 'payments.status.paid'
  | 'payments.status.failed'
  | 'payments.status.expired'
  | 'payments.status.cancelled'
  | 'payments.status.disputed'
  | 'payments.status.refunded'
  | 'payments.kind.deposit'
  | 'payments.kind.full'
  | 'payments.kind.balance';

const paymentStatusKeys: Record<string, PaymentLabelKey> = {
  Pending: 'payments.status.pending',
  Paid: 'payments.status.paid',
  Failed: 'payments.status.failed',
  Expired: 'payments.status.expired',
  Cancelled: 'payments.status.cancelled',
  Disputed: 'payments.status.disputed',
  Refunded: 'payments.status.refunded',
};

const paymentKindKeys: Record<string, PaymentLabelKey> = {
  Deposit: 'payments.kind.deposit',
  Full: 'payments.kind.full',
  Balance: 'payments.kind.balance',
};

export function PaymentTrackingPage() {
  const { id = '' } = useParams();
  const { t, formatDateTime } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const [intent, setIntent] = useState<PaymentIntentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<'notFound' | 'failed' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!user || !id) return;
    const controller = new AbortController();
    void api
      .get<PaymentIntentDto>(`/api/v1/commerce/payments/intents/${encodeURIComponent(id)}`, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) setIntent(loaded);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setIntent(null);
        setError(cause instanceof ApiError && cause.status === 404 ? 'notFound' : 'failed');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, user, reloadKey]);

  if (authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell">
        <p role="status">{t('app.loading')}</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="catalog shell">
        <div className="state-box">
          <h2>{t('payments.title')}</h2>
          <p>{t('payments.loginRequired')}</p>
          <Link className="button button-primary" to={`/login?returnTo=${encodeURIComponent(`/payments/${id}`)}`}>
            {t('auth.login.submit')}
          </Link>
        </div>
      </main>
    );
  }

  const statusKey = intent ? paymentStatusKeys[intent.status] : undefined;
  const kindKey = intent ? paymentKindKeys[intent.kind] : undefined;

  return (
    <main id="main-content" tabIndex={-1} className="catalog shell payment-page">
      <section className="page-head">
        <p className="hero-kicker">{t('payments.kicker')}</p>
        <h1>{t('payments.title')}</h1>
        <p className="page-lead">{t('payments.lead')}</p>
      </section>

      {loading ? <p className="muted-note" role="status">{t('payments.loading')}</p> : null}

      {!loading && error ? (
        <div className="state-box" role="alert">
          <p>{error === 'notFound' ? t('payments.notFound') : t('payments.loadError')}</p>
          <div className="garage-vehicle-actions">
            <button type="button" className="button" onClick={reload}>{t('payments.retry')}</button>
            <Link className="link-button" to="/sales">{t('payments.backToSales')}</Link>
          </div>
        </div>
      ) : null}

      {!loading && intent ? (
        <section className="sales-admin" aria-label={t('payments.title')}>
          <div className="saved-list">
            <div>
              <strong>{statusKey ? t(statusKey) : intent.status}</strong>
              <span className="saved-params">
                {t('payments.amount')}: <MoneyText amount={intent.amount} currency={intent.currency} size="sm" />
              </span>
              <span className="saved-params">
                {t('payments.kind')}: {kindKey ? t(kindKey) : intent.kind} · {t('payments.provider')}: {intent.provider}
              </span>
              <span className="saved-params">
                {t('payments.expiresAt')}: {formatDateTime(intent.expiresAt)}
              </span>
              {intent.paidAt ? (
                <span className="saved-params">{t('payments.paidAt')}: {formatDateTime(intent.paidAt)}</span>
              ) : null}
              {intent.refundedAt ? (
                <span className="saved-params">
                  {t('payments.refundedAt')}: {formatDateTime(intent.refundedAt)}
                  {intent.refundReference ? ` · ${intent.refundReference}` : ''}
                </span>
              ) : null}
              {intent.disputedAt ? (
                <span className="saved-params">
                  {t('payments.disputedAt')}: {formatDateTime(intent.disputedAt)}
                  {intent.disputeNote ? ` · ${intent.disputeNote}` : ''}
                </span>
              ) : null}
              {intent.failureReason ? (
                <span className="saved-params">{t('payments.failureReason')}: {intent.failureReason}</span>
              ) : null}
              <div className="garage-vehicle-actions">
                {intent.status === 'Pending' && intent.checkoutUrl ? (
                  <a className="button button-primary" href={intent.checkoutUrl} rel="noreferrer" target="_blank">
                    {t('payments.openCheckout')}
                  </a>
                ) : null}
                <button type="button" className="button" onClick={reload}>{t('payments.refresh')}</button>
                <Link className="link-button" to="/sales">{t('payments.backToSales')}</Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
