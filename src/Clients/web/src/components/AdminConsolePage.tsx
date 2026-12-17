import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { ApiError, type ListingDto, type PagedResultOfListingDto } from '../api/sdk';
import { vehicleTitle } from '../api/vehicleTitle';
import { useAuth } from '../auth/useAuth';
import {
  adminHasRole,
  countWithinDays,
  weeklyBuckets,
  type WeeklyBucket,
} from '../admin/adminMetrics';
import {
  fetchLeads,
  fetchStaffListings,
  fetchStaffOrders,
  fetchStaffQuotations,
  type LeadDto,
  type StaffQuotationDto,
} from '../admin/adminApi';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import type { OrderDto } from '../orders/ordersApi';

/** Mirrors Commerce `Listing.MinimumImagesForActivation`; the activation gate asks for eight. */
const REQUIRED_IMAGES = 8;
const CHART_WEEKS = 8;
const WEEK_DAYS = 7;

/** Real listing statuses mapped to copy; an unmapped status is shown raw rather than guessed. */
const STATUS_LABELS: Record<string, MessageKey> = {
  Draft: 'admin.status.draft',
  Active: 'admin.status.active',
  Paused: 'admin.status.paused',
  Archived: 'admin.status.archived',
  Reference: 'admin.status.reference',
};

const SIDE_ITEMS: { key: MessageKey; href?: string }[] = [
  { key: 'admin.side.dashboard', href: '#admin-overview' },
  { key: 'admin.side.listings', href: '#admin-listings' },
  { key: 'admin.side.leads', href: '/crm' },
  { key: 'admin.side.media' },
  { key: 'admin.side.brands' },
  { key: 'admin.side.prices' },
  { key: 'admin.side.settings' },
];

type ResourceState = 'ok' | 'denied' | 'error';
interface Settled<T> {
  state: ResourceState;
  value?: T;
}
interface AdminSnapshot {
  listings: Settled<PagedResultOfListingDto>;
  leads: Settled<LeadDto[]>;
  quotations: Settled<StaffQuotationDto[]>;
  orders: Settled<OrderDto[]>;
}

function classifyError(error: unknown): ResourceState {
  return error instanceof ApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error';
}

function collect<T>(result: PromiseSettledResult<T>): Settled<T> {
  return result.status === 'fulfilled' ? { state: 'ok', value: result.value } : { state: classifyError(result.reason) };
}

function pillClass(status: string): string {
  if (status === 'Active') return 'is-ok';
  if (status === 'Reference') return 'is-ref';
  return 'is-off';
}

function KpiCard({ label, value, sub, muted }: { label: string; value: string; sub?: string; muted?: boolean }) {
  return (
    <div className={`admin-kpi${muted ? ' is-muted' : ''}`}>
      <span>{label}</span>
      <b>{value}</b>
      {sub ? <i>{sub}</i> : null}
    </div>
  );
}

function mediaUrl(file: string): string {
  return /^https?:\/\//.test(file) ? file : `/media/${file}`;
}

/**
 * Read-only operations console: real catalogue and sales activity for staff roles. Every figure is
 * derived from an existing endpoint; a resource the caller may not read renders as "no access"
 * instead of a zero, and the activity chart is drawn only from real lead timestamps.
 */
export function AdminConsolePage() {
  const { t, formatNumber } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  const allowed = user ? adminHasRole(user.roles) : false;

  const reload = useCallback(() => {
    setPhase('loading');
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const [listings, leads, quotations, orders] = await Promise.allSettled([
          fetchStaffListings(controller.signal),
          fetchLeads(controller.signal),
          fetchStaffQuotations(controller.signal),
          fetchStaffOrders(controller.signal),
        ]);
        if (cancelled) return;
        setSnapshot({
          listings: collect(listings),
          leads: collect(leads),
          quotations: collect(quotations),
          orders: collect(orders),
        });
        setPhase('ready');
      } catch {
        if (!cancelled) setPhase('failed');
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [allowed, reloadKey]);

  const buckets = useMemo<WeeklyBucket[]>(
    () => weeklyBuckets((snapshot?.leads.value ?? []).map((lead) => lead.createdAt), CHART_WEEKS),
    [snapshot],
  );

  if (authLoading) {
    return (
      <main className="shell admin-console">
        <div className="state-box" role="status">{t('admin.loading')}</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="shell admin-console">
        <div className="state-box">
          <h2>{t('admin.title')}</h2>
          <p>{t('admin.loginRequired')}</p>
          <Link className="button button-primary" to="/login?returnTo=%2Fadmin">{t('auth.login.submit')}</Link>
        </div>
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="shell admin-console">
        <div className="state-box" role="alert">
          <h2>{t('admin.title')}</h2>
          <p>{t('admin.staffRequired')}</p>
          <p className="muted-note">{t('admin.staffRequiredHint')}</p>
          <Link className="button button-ghost" to="/catalog">{t('orders.track.browse')}</Link>
        </div>
      </main>
    );
  }

  if (phase === 'failed') {
    return (
      <main className="shell admin-console">
        <div className="state-box" role="alert">
          <p>{t('admin.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('orders.retry')}</button>
        </div>
      </main>
    );
  }

  if (phase === 'loading' || !snapshot) {
    return (
      <main className="shell admin-console">
        <div className="state-box" role="status">{t('admin.loading')}</div>
      </main>
    );
  }

  const items = snapshot.listings.value?.items ?? [];
  const listingsTotal = snapshot.listings.value?.totalCount ?? items.length;
  const referenceCount = items.filter((listing) => listing.status === 'Reference').length;
  const leads = snapshot.leads.value ?? [];
  const quotations = snapshot.quotations.value ?? [];
  const orders = snapshot.orders.value ?? [];
  const leadsThisWeek = countWithinDays(leads.map((lead) => lead.createdAt), WEEK_DAYS);
  const quotationsThisWeek = countWithinDays(quotations.map((quotation) => quotation.createdAt), WEEK_DAYS);
  const ordersInProgress = orders.filter(
    (order) => !['Completed', 'Cancelled', 'Refunded'].includes(order.status),
  ).length;
  const chartMax = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const hasChartData = buckets.some((bucket) => bucket.count > 0);

  const denied = t('admin.deniedShort');

  return (
    <main className="shell admin-console" aria-labelledby="admin-title">
      <aside className="admin-side">
        <div className="admin-brand">{t('admin.brand')}</div>
        <nav className="admin-nav" aria-label={t('admin.title')}>
          {SIDE_ITEMS.map((item, index) => {
            if (!item.href) {
              return (
                <span key={item.key} className="is-soon" aria-disabled="true">
                  {t(item.key)}
                  <em>{t('admin.soon')}</em>
                </span>
              );
            }
            const className = index === 0 ? 'is-active' : undefined;
            return item.href.startsWith('/') ? (
              <Link key={item.key} className={className} to={item.href}>{t(item.key)}</Link>
            ) : (
              <a key={item.key} className={className} href={item.href}>{t(item.key)}</a>
            );
          })}
        </nav>
      </aside>

      <div className="admin-main">
        <header className="admin-head">
          <div>
            <h2 id="admin-title">{t('admin.title')}</h2>
            <p>{t('admin.subtitle')}</p>
          </div>
          <span className="admin-identity">
            {t('admin.signedInAs')} <strong className="account-email" title={user.email}>{user.email}</strong>
          </span>
        </header>

        <section id="admin-overview" className="admin-kpis" aria-label={t('admin.title')}>
          <KpiCard
            label={t('admin.kpi.listings')}
            value={snapshot.listings.state === 'ok' ? formatNumber(listingsTotal) : denied}
            sub={snapshot.listings.state === 'ok' ? `${formatNumber(referenceCount)} ${t('admin.kpi.listingsSub')}` : undefined}
            muted={snapshot.listings.state !== 'ok'}
          />
          <KpiCard
            label={t('admin.kpi.leads')}
            value={snapshot.leads.state === 'ok' ? formatNumber(leads.length) : denied}
            sub={snapshot.leads.state === 'ok' ? `+${formatNumber(leadsThisWeek)} ${t('admin.kpi.weekDelta')}` : undefined}
            muted={snapshot.leads.state !== 'ok'}
          />
          <KpiCard
            label={t('admin.kpi.quotations')}
            value={snapshot.quotations.state === 'ok' ? formatNumber(quotations.length) : denied}
            sub={snapshot.quotations.state === 'ok' ? `+${formatNumber(quotationsThisWeek)} ${t('admin.kpi.weekDelta')}` : undefined}
            muted={snapshot.quotations.state !== 'ok'}
          />
          <KpiCard
            label={t('admin.kpi.orders')}
            value={snapshot.orders.state === 'ok' ? formatNumber(orders.length) : denied}
            sub={snapshot.orders.state === 'ok' ? `${formatNumber(ordersInProgress)} ${t('admin.kpi.inProgress')}` : undefined}
            muted={snapshot.orders.state !== 'ok'}
          />
        </section>

        <section className="admin-chart card" aria-labelledby="admin-chart-title">
          <h3 id="admin-chart-title">{t('admin.chart.title')}</h3>
          {snapshot.leads.state !== 'ok' ? (
            <p className="admin-chart-empty">{t('admin.denied')}</p>
          ) : hasChartData ? (
            <>
              <div className="admin-bars" role="img" aria-label={t('admin.chart.note')}>
                {buckets.map((bucket, index) => (
                  <i
                    key={index}
                    style={{ height: `${Math.max(6, Math.round((bucket.count / chartMax) * 100))}%` }}
                    title={formatNumber(bucket.count)}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="admin-chart-note">{t('admin.chart.note')}</p>
            </>
          ) : (
            <p className="admin-chart-empty">{t('admin.chart.empty')}</p>
          )}
        </section>

        <section id="admin-listings" className="admin-table-card card" aria-labelledby="admin-listings-title">
          <header className="admin-card-head">
            <h3 id="admin-listings-title">{t('admin.listings.title')}</h3>
            {snapshot.listings.state === 'ok' ? (
              <span className="admin-count">{formatNumber(listingsTotal)}</span>
            ) : null}
          </header>

          {snapshot.listings.state !== 'ok' ? (
            <p className="admin-empty">{t('admin.denied')}</p>
          ) : items.length === 0 ? (
            <p className="admin-empty">{t('admin.empty')}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">{t('admin.table.vehicle')}</th>
                    <th scope="col">{t('admin.table.status')}</th>
                    <th scope="col">{t('admin.table.images')}</th>
                    <th scope="col">{t('admin.table.price')}</th>
                    <th scope="col"><span className="visually-hidden">{t('admin.table.action')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((listing: ListingDto) => {
                    const cover = listing.images[0];
                    const amount = listing.price?.amount;
                    const numeric = amount === null || amount === undefined ? null : Number(amount);
                    const priceReady = numeric !== null && Number.isFinite(numeric);
                    const statusKey = STATUS_LABELS[listing.status];
                    return (
                      <tr key={listing.id}>
                        <td>
                          <span className="admin-vehicle">
                            {cover ? (
                              <img src={mediaUrl(cover.file)} alt="" width={56} height={40} loading="lazy" />
                            ) : (
                              <span className="admin-noimage" aria-hidden="true" />
                            )}
                            <span className="admin-vehicle-name">
                              {vehicleTitle([listing.brandName, listing.modelName]) || listing.vehicleId}
                              {listing.modelYear ? <small>{formatNumber(listing.modelYear)}</small> : null}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className={`admin-pill ${pillClass(listing.status)}`}>
                            {statusKey ? t(statusKey) : listing.status}
                          </span>
                        </td>
                        <td className="admin-images">
                          {formatNumber(listing.images.length)}/{formatNumber(REQUIRED_IMAGES)}
                        </td>
                        <td className="admin-price">
                          {priceReady ? (
                            <>
                              <span>{formatNumber(numeric as number)} {listing.currency}</span>
                              {listing.price?.verified ? null : (
                                <small className="admin-muted">{t('admin.table.unverified')}</small>
                              )}
                            </>
                          ) : (
                            <span className="admin-muted">{t('admin.table.noPrice')}</span>
                          )}
                        </td>
                        <td className="admin-action">
                          <Link className="button button-ghost" to={`/listings/${encodeURIComponent(listing.reference)}`}>
                            {t('admin.table.view')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
