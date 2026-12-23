import { useCallback, useEffect, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { vehicleTitle } from '../api/vehicleTitle';
import { useAuth } from '../auth/useAuth';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { fetchMyOrders, fetchOrderTimeline, type OrderDto, type OrderTimelineItemDto } from '../orders/ordersApi';
import { OrderTimeline } from './OrderTimeline';
import { MoneyText } from './ui/MoneyText';

function statusKey(status: string): MessageKey {
  switch (status) {
    case 'Preparation':
      return 'orders.status.preparation';
    case 'Logistics':
      return 'orders.status.logistics';
    case 'Delivered':
      return 'orders.status.delivered';
    case 'Completed':
      return 'orders.status.completed';
    case 'Cancelled':
      return 'orders.status.cancelled';
    case 'Refunded':
      return 'orders.status.refunded';
    default:
      return 'orders.status.confirmed';
  }
}

function chipClass(status: string): string {
  if (status === 'Cancelled' || status === 'Refunded') return 'order-chip is-danger';
  if (status === 'Delivered' || status === 'Completed') return 'order-chip is-done';
  return 'order-chip is-active';
}

/**
 * Customer order tracking. Shows the signed-in customer's real orders (owner-scoped) with a
 * five-stage delivery timeline built from the order status, reservation time and status history.
 * Anonymous visitors are asked to sign in; an account with no orders sees an honest empty state.
 */
export function OrderTrackingPage() {
  const { t, formatNumber, formatDateTime } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [timelines, setTimelines] = useState<Record<string, OrderTimelineItemDto[]>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const list = await fetchMyOrders(controller.signal);
        if (cancelled) return;
        const pairs = await Promise.all(
          list.map(async (order) => {
            try {
              return [order.id, await fetchOrderTimeline(order.id, controller.signal)] as const;
            } catch {
              // A missing history must not hide the order; the timeline falls back to known times.
              return [order.id, [] as OrderTimelineItemDto[]] as const;
            }
          })
        );
        if (cancelled) return;
        setOrders(list);
        setTimelines(Object.fromEntries(pairs));
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [user, reloadKey]);

  if (authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="shell order-track-page">
        <div className="state-box" role="status">{t('orders.track.loading')}</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="shell order-track-page">
        <div className="state-box">
          <h2>{t('orders.track.title')}</h2>
          <p>{t('orders.track.loginRequired')}</p>
          <Link className="button button-primary" to="/login?returnTo=%2Forders">{t('auth.login.submit')}</Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="shell order-track-page" aria-labelledby="order-track-title">
      <div className="section-heading">
        <div>
          <h2 id="order-track-title">{t('orders.track.title')}</h2>
          <p>{t('orders.track.subtitle')}</p>
        </div>
      </div>

      {failed ? (
        <div className="state-box" role="alert">
          <p>{t('orders.track.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('orders.retry')}</button>
        </div>
      ) : loading ? (
        <div className="state-box" role="status">{t('orders.track.loading')}</div>
      ) : orders.length === 0 ? (
        <div className="state-box">
          <p>{t('orders.empty')}</p>
          <Link className="button button-primary" to="/catalog">{t('orders.track.browse')}</Link>
        </div>
      ) : (
        <ul className="order-track-list">
          {orders.map((order) => {
            const events = timelines[order.id] ?? [];
            const notes = events.filter((event) => event.note);
            return (
              <li key={order.id}>
                <article className="order-card">
                  <header className="order-card-head">
                    <div>
                      <h3>{order.orderNumber}</h3>
                      <p className="order-card-vehicle">
                        {vehicleTitle([order.brandName, order.modelName, order.trimName])} {formatNumber(order.modelYear)}
                      </p>
                    </div>
                    <span className={chipClass(order.status)}>{t(statusKey(order.status))}</span>
                  </header>

                  <OrderTimeline order={order} events={events} />

                  <div className="order-summary">
                    <div>
                      <span className="order-summary-label">{t('orders.total')}</span>
                      <strong className="order-summary-value">
                        <MoneyText amount={order.totalAmount} currency={order.currency} />
                      </strong>
                    </div>
                    <div>
                      <span className="order-summary-label">{t('orders.track.reference')}</span>
                      <span className="order-summary-value">{order.quotationReference}</span>
                    </div>
                    <div>
                      <span className="order-summary-label">{t('orders.track.placedAt')}</span>
                      <span className="order-summary-value">{formatDateTime(order.createdAt)}</span>
                    </div>
                    <Link className="button button-ghost" to={`/vehicles/${encodeURIComponent(order.vehicleId)}`}>
                      {t('orders.track.viewVehicle')}
                    </Link>
                  </div>

                  {notes.length > 0 ? (
                    <details className="order-events">
                      <summary>{t('orders.track.events')}</summary>
                      <ul>
                        {notes.map((event) => (
                          <li key={event.id}>
                            <span>{event.note}</span>
                            <span className="order-event-time">{formatDateTime(event.createdAt)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}

                  <p className="order-track-note">{t('orders.track.note')}</p>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
