import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { ApiError, type ListingDto, type Paged, type PagedResultOfListingDto } from '../api/sdk';
import { vehicleTitle } from '../api/vehicleTitle';
import { useAuth } from '../auth/useAuth';
import {
  adminCanManageMedia,
  adminCanPublishCatalog,
  adminCanPublishContent,
  adminCanReadSellerSubmissions,
  adminCanReviewSellerSubmissions,
  adminCanUpdateCatalog,
  adminCanWriteContent,
  adminHasRole,
  countWithinDays,
  weeklyBuckets,
  type WeeklyBucket,
} from '../admin/adminMetrics';
import {
  archiveVehicle,
  cancelScheduledVehiclePublish,
  fetchAdminFeatureFlags,
  fetchLeads,
  fetchPublicationChecklist,
  fetchPublicationQueue,
  fetchStaffListings,
  fetchStaffOrders,
  fetchStaffQuotations,
  publishVehicle,
  rejectVehicle,
  submitVehicleForReview,
  type AdminFeatureFlagResource,
  type LeadDto,
  type PublicationQueueItemDto,
  type StaffQuotationDto,
  type VehiclePublicationChecklistResource,
} from '../admin/adminApi';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { mediaUrl } from '../media/media';
import type { OrderDto } from '../orders/ordersApi';
import { AdminContentPanel } from './AdminContentPanel';
import { AdminFeatureFlagsPanel } from './AdminFeatureFlagsPanel';
import { AdminMarketPulsePanel } from './AdminMarketPulsePanel';
import { AdminMediaUploadPanel } from './AdminMediaUploadPanel';
import { AdminSellerQueuePanel } from './AdminSellerQueuePanel';
import { AdminStaffCockpit } from './AdminStaffCockpit';
import { DataGrid, type DataGridColumn } from './ui/DataGrid';
import { KpiCard } from './ui/KpiCard';
import { MoneyText } from './ui/MoneyText';
import { Skeleton } from './ui/Skeleton';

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
  { key: 'admin.side.publication', href: '#admin-publication' },
  { key: 'admin.side.cockpit', href: '#admin-cockpit' },
  { key: 'admin.side.marketPulse', href: '#admin-market-pulse' },
  { key: 'admin.side.sellerQueue', href: '#admin-seller-queue' },
  { key: 'admin.side.content', href: '#admin-content' },
  { key: 'admin.side.flags', href: '#admin-flags' },
  { key: 'admin.side.leads', href: '/crm' },
  { key: 'admin.side.media', href: '#admin-media' },
  { key: 'admin.side.brands' },
  { key: 'admin.side.prices' },
  { key: 'admin.side.settings' },
];

/** Mirrors Catalog `PublicationStatus` values; unknown values render raw. */
const PUBLICATION_STATUS_LABELS: Record<string, MessageKey> = {
  Draft: 'admin.publication.status.draft',
  InReview: 'admin.publication.status.inReview',
  Published: 'admin.publication.status.published',
  Rejected: 'admin.publication.status.rejected',
  Archived: 'admin.publication.status.archived',
};

/** Mirrors the checklist codes computed by Catalog (ADR-027). */
const CHECKLIST_LABELS: Record<string, MessageKey> = {
  taxonomy_linked: 'admin.publication.check.taxonomy_linked',
  specifications_present: 'admin.publication.check.specifications_present',
  specifications_verified: 'admin.publication.check.specifications_verified',
  features_present: 'admin.publication.check.features_present',
  media_present: 'admin.publication.check.media_present',
  media_verified: 'admin.publication.check.media_verified',
  brand_published: 'admin.publication.check.brand_published',
};

type PublicationAction = 'submit' | 'publish' | 'reject' | 'archive' | 'cancel-schedule';

interface PublicationActionFailure {
  key: MessageKey;
  conflict: boolean;
  refresh: boolean;
}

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
  publication: Settled<Paged<PublicationQueueItemDto>>;
  flags: Settled<AdminFeatureFlagResource[]>;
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

function publicationPillClass(status: string): string {
  if (status === 'Published') return 'is-ok';
  if (status === 'InReview') return 'is-ref';
  return 'is-off';
}

function publicationActionError(error: unknown): PublicationActionFailure {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return { key: 'admin.publication.action.forbidden', conflict: false, refresh: false };
    }
    if (error.status === 428) {
      return { key: 'admin.publication.action.preconditionRequired', conflict: true, refresh: true };
    }
    if (error.status === 412) {
      return { key: 'admin.publication.action.preconditionFailed', conflict: true, refresh: true };
    }
    if (error.status === 409) {
      return { key: 'admin.publication.action.conflict', conflict: true, refresh: true };
    }
    if (error.status === 400) {
      if (error.problem.code === 'vehicle.publication.checklist_failed') {
        return { key: 'admin.publication.action.blocked', conflict: false, refresh: true };
      }
      return { key: 'admin.publication.action.conflict', conflict: true, refresh: true };
    }
  }
  return { key: 'admin.publication.action.failed', conflict: false, refresh: false };
}

function AdminConsoleSkeleton({ label }: { label: string }) {
  return (
    <main id="main-content" tabIndex={-1} className="shell admin-console admin-console--loading">
      <Skeleton label={label} className="admin-skeleton">
        <Skeleton decorative className="admin-side admin-skeleton-side" preset="text" count={8} />
        <Skeleton decorative className="admin-main admin-skeleton-main">
          <Skeleton decorative preset="text" count={2} className="admin-skeleton-head" />
          <Skeleton decorative preset="card" variant="kpi" count={4} className="admin-kpis" />
          <Skeleton decorative preset="chart" count={8} className="admin-chart admin-skeleton-panel" />
          <Skeleton decorative preset="table" count={5} columns={5} className="admin-table-card admin-skeleton-panel" />
          <Skeleton decorative preset="table" count={4} columns={5} className="admin-table-card admin-skeleton-panel" />
        </Skeleton>
      </Skeleton>
    </main>
  );
}

/**
 * Read-only operations console: real catalogue and sales activity for staff roles. Every figure is
 * derived from an existing endpoint; a resource the caller may not read renders as "no access"
 * instead of a zero, and the activity chart is drawn only from real lead timestamps.
 */
export function AdminConsolePage() {
  const { t, formatNumber, formatDateTime } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [checklistResource, setChecklistResource] = useState<VehiclePublicationChecklistResource | null>(null);
  const [checklistPhase, setChecklistPhase] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<MessageKey | null>(null);
  const [conflictNotice, setConflictNotice] = useState<MessageKey | null>(null);

  const allowed = user ? adminHasRole(user.roles) : false;
  const canUpdatePublication = user ? adminCanUpdateCatalog(user.roles) : false;
  const canPublishPublication = user ? adminCanPublishCatalog(user.roles) : false;
  const canWriteContent = user ? adminCanWriteContent(user.roles) : false;
  const canPublishContent = user ? adminCanPublishContent(user.roles) : false;
  const canManageMedia = user ? adminCanManageMedia(user.roles) : false;
  const canReadSellerSubmissions = user ? adminCanReadSellerSubmissions(user.roles) : false;
  const canReviewSellerSubmissions = user ? adminCanReviewSellerSubmissions(user.roles) : false;

  const reload = useCallback(() => {
    setPhase('loading');
    setReloadKey((key) => key + 1);
  }, []);

  const refreshAfterAction = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const [listings, leads, quotations, orders, publication, flags] = await Promise.allSettled([
          fetchStaffListings(controller.signal),
          fetchLeads(controller.signal),
          fetchStaffQuotations(controller.signal),
          fetchStaffOrders(controller.signal),
          fetchPublicationQueue(controller.signal),
          fetchAdminFeatureFlags(controller.signal),
        ]);
        if (cancelled) return;
        setSnapshot({
          listings: collect(listings),
          leads: collect(leads),
          quotations: collect(quotations),
          orders: collect(orders),
          publication: collect(publication),
          flags: collect(flags),
        });
        // This is the browser time of the completed read, not a server data as-of timestamp.
        // The label says "last refreshed" so it is never mistaken for source freshness.
        setLastRefreshedAt(new Date().toISOString());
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

  const togglePublicationVehicle = useCallback((vehicleId: string) => {
    setActionError(null);
    setConflictNotice(null);
    setSelectedVehicleId((current) => (current === vehicleId ? null : vehicleId));
  }, []);

  const closePublicationVehicle = useCallback(() => {
    setActionError(null);
    setConflictNotice(null);
    setSelectedVehicleId(null);
  }, []);

  useEffect(() => {
    if (!selectedVehicleId) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      setChecklistResource(null);
      setChecklistPhase('loading');
      try {
        const next = await fetchPublicationChecklist(selectedVehicleId, controller.signal);
        if (cancelled) return;
        setChecklistResource(next);
        setChecklistPhase('ready');
      } catch {
        if (!cancelled) setChecklistPhase('failed');
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedVehicleId, reloadKey]);

  const runPublicationAction = useCallback(
    async (action: PublicationAction, vehicleId: string, etag: string) => {
      setActionBusy(true);
      setActionError(null);
      setConflictNotice(null);
      try {
        if (action === 'submit') await submitVehicleForReview(vehicleId, etag);
        else if (action === 'publish') await publishVehicle(vehicleId, etag);
        else if (action === 'reject') await rejectVehicle(vehicleId, etag);
        else if (action === 'archive') await archiveVehicle(vehicleId, etag);
        else await cancelScheduledVehiclePublish(vehicleId, etag);
        refreshAfterAction();
      } catch (error) {
        const failure = publicationActionError(error);
        if (failure.conflict) {
          // Stale/missing precondition: reload the latest queue and checklist, then let the
          // editor review the fresh state before deciding whether to retry. Never blind-retry.
          setConflictNotice(failure.key);
          if (failure.refresh) refreshAfterAction();
        } else {
          setActionError(failure.key);
          if (failure.refresh) refreshAfterAction();
        }
      } finally {
        setActionBusy(false);
      }
    },
    [refreshAfterAction],
  );

  const buckets = useMemo<WeeklyBucket[]>(
    () => weeklyBuckets((snapshot?.leads.value ?? []).map((lead) => lead.createdAt), CHART_WEEKS),
    [snapshot],
  );

  if (authLoading) {
    return <AdminConsoleSkeleton label={t('admin.loading')} />;
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="shell admin-console">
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
      <main id="main-content" tabIndex={-1} className="shell admin-console">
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
      <main id="main-content" tabIndex={-1} className="shell admin-console">
        <div className="state-box" role="alert">
          <p>{t('admin.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('orders.retry')}</button>
        </div>
      </main>
    );
  }

  if (phase === 'loading' || !snapshot) {
    return <AdminConsoleSkeleton label={t('admin.loading')} />;
  }

  const items = snapshot.listings.value?.items ?? [];
  const listingsTotal = snapshot.listings.value?.totalCount ?? items.length;
  const seenVehicleIds = new Set<string>();
  const mediaVehicleOptions: { vehicleId: string; label: string }[] = [];
  for (const item of items) {
    if (!item.vehicleId || seenVehicleIds.has(item.vehicleId)) continue;
    seenVehicleIds.add(item.vehicleId);
    mediaVehicleOptions.push({
      vehicleId: item.vehicleId,
      label: [item.brandName, item.modelName, item.modelYear ?? ''].filter(Boolean).join(' '),
    });
  }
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
  const chartTotal = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const peakBucket = buckets.reduce(
    (best, bucket) => (bucket.count > best.count ? bucket : best),
    buckets[0]!
  );
  const peakWeek = buckets.indexOf(peakBucket) + 1;
  const chartSummary = t('admin.chart.summary', {
    weeks: formatNumber(buckets.length),
    total: formatNumber(chartTotal),
    peak: formatNumber(peakBucket.count),
    week: formatNumber(peakWeek)
  });
  const chartAlt = `${t('admin.chart.note')} ${chartSummary}`;

  const denied = t('admin.deniedShort');
  const unavailable = t('admin.errorShort');
  const stateValue = (state: ResourceState, value: string): string =>
    state === 'ok' ? value : state === 'denied' ? denied : unavailable;
  const stateMessage = (state: ResourceState): string =>
    state === 'denied' ? t('admin.denied') : t('admin.error');
  const leadTrend = snapshot.leads.state === 'ok' ? buckets.map((bucket) => bucket.count) : undefined;

  const listingColumns: DataGridColumn<ListingDto>[] = [
    {
      key: 'vehicle',
      header: t('admin.table.vehicle'),
      sortValue: (listing) => vehicleTitle([listing.brandName, listing.modelName]) || listing.vehicleId,
      cell: (listing) => {
        const cover = listing.images[0];
        return (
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
        );
      }
    },
    {
      key: 'status',
      header: t('admin.table.status'),
      sortValue: (listing) => listing.status,
      cell: (listing) => {
        const statusKey = STATUS_LABELS[listing.status];
        return (
          <span className={`admin-pill ${pillClass(listing.status)}`}>
            {statusKey ? t(statusKey) : listing.status}
          </span>
        );
      }
    },
    {
      key: 'images',
      header: t('admin.table.images'),
      align: 'end',
      className: 'admin-images',
      sortValue: (listing) => listing.images.length,
      cell: (listing) => `${formatNumber(listing.images.length)}/${formatNumber(REQUIRED_IMAGES)}`
    },
    {
      key: 'price',
      header: t('admin.table.price'),
      align: 'end',
      className: 'admin-price',
      sortValue: (listing) => {
        const raw = listing.price?.amount;
        const numeric = raw === null || raw === undefined ? null : Number(raw);
        return numeric !== null && Number.isFinite(numeric) ? numeric : -1;
      },
      cell: (listing) => {
        const raw = listing.price?.amount;
        const numeric = raw === null || raw === undefined ? null : Number(raw);
        if (numeric === null || !Number.isFinite(numeric)) {
          return <span className="admin-muted">{t('admin.table.noPrice')}</span>;
        }
        return (
          <>
            <MoneyText amount={numeric} currency={listing.price?.currency ?? listing.currency} />
            {listing.price?.verified ? null : (
              <small className="admin-muted">{t('admin.table.unverified')}</small>
            )}
          </>
        );
      }
    },
    {
      key: 'action',
      header: <span className="visually-hidden">{t('admin.table.action')}</span>,
      align: 'end',
      className: 'admin-action',
      cell: (listing) => (
        <Link className="button button-ghost" to={`/listings/${encodeURIComponent(listing.reference)}`}>
          {t('admin.table.view')}
        </Link>
      )
    }
  ];

  const publicationItems = snapshot.publication.value?.items ?? [];
  const publicationTotal = snapshot.publication.value?.totalCount ?? publicationItems.length;
  const selectedVehicle = publicationItems.find((item) => item.id === selectedVehicleId) ?? null;
  const activeResource =
    checklistResource && checklistResource.checklist.vehicleId === selectedVehicleId ? checklistResource : null;
  const activeChecklist = activeResource?.checklist ?? null;
  const activeEtag = activeResource?.etag ?? '';
  const selectedStatus = activeChecklist?.publicationStatus ?? selectedVehicle?.publicationStatus ?? '';
  const selectedStatusKey = PUBLICATION_STATUS_LABELS[selectedStatus];
  const canSubmit = canUpdatePublication && (selectedStatus === 'Draft' || selectedStatus === 'Rejected');
  const canPublish = canPublishPublication && selectedStatus === 'InReview';
  const canReject = canUpdatePublication && selectedStatus === 'InReview';
  const canArchive = canPublishPublication && selectedStatus !== 'Archived';
  const canCancelSchedule =
    canPublishPublication && selectedStatus === 'InReview' && Boolean(activeChecklist?.scheduledPublishAt);
  const hasPublicationActions = canSubmit || canPublish || canReject || canArchive || canCancelSchedule;

  const publicationColumns: DataGridColumn<PublicationQueueItemDto>[] = [
    {
      key: 'vehicle',
      header: t('admin.table.vehicle'),
      sortValue: (item) => vehicleTitle([item.brandName, item.modelName]) || item.id,
      cell: (item) => (
        <span className="admin-vehicle-name">
          {vehicleTitle([item.brandName, item.modelName]) || item.id}
          <small>
            {formatNumber(item.modelYear)}
            {item.trimName ? ` · ${item.trimName}` : ''}
          </small>
        </span>
      )
    },
    {
      key: 'status',
      header: t('admin.table.status'),
      sortValue: (item) => item.publicationStatus,
      cell: (item) => {
        const statusKey = PUBLICATION_STATUS_LABELS[item.publicationStatus];
        return (
          <span className={`admin-pill ${publicationPillClass(item.publicationStatus)}`}>
            {statusKey ? t(statusKey) : item.publicationStatus}
          </span>
        );
      }
    },
    {
      key: 'blockers',
      header: t('admin.publication.blockers'),
      align: 'end',
      className: 'admin-images',
      sortValue: (item) => item.blockerCount,
      cell: (item) => (
        <span title={item.unsatisfiedBlockers.join(', ') || undefined}>{formatNumber(item.blockerCount)}</span>
      )
    },
    {
      key: 'warnings',
      header: t('admin.publication.warnings'),
      align: 'end',
      className: 'admin-images',
      sortValue: (item) => item.warningCount,
      cell: (item) => formatNumber(item.warningCount)
    },
    {
      key: 'action',
      header: <span className="visually-hidden">{t('admin.table.action')}</span>,
      align: 'end',
      className: 'admin-action',
      cell: (item) => (
        <button
          type="button"
          className="button button-ghost"
          aria-expanded={selectedVehicleId === item.id}
          onClick={() => togglePublicationVehicle(item.id)}
        >
          {t('admin.publication.checklist')}
        </button>
      )
    }
  ];

  return (
    <main id="main-content" tabIndex={-1} className="shell admin-console" aria-labelledby="admin-title">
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
          <div className="admin-head-actions">
            {lastRefreshedAt ? (
              <span className="admin-refreshed" role="status">
                {t('admin.refreshedAt', { date: formatDateTime(lastRefreshedAt) })}
              </span>
            ) : null}
            <button type="button" className="button button-ghost" onClick={reload}>
              {t('admin.refresh')}
            </button>
            <span className="admin-identity">
              {t('admin.signedInAs')} <strong className="account-email" title={user.email}>{user.email}</strong>
            </span>
          </div>
        </header>

        <section id="admin-overview" className="admin-kpis" aria-label={t('admin.title')}>
          <KpiCard
            label={t('admin.kpi.listings')}
            value={stateValue(snapshot.listings.state, formatNumber(listingsTotal))}
            sub={snapshot.listings.state === 'ok' ? `${formatNumber(referenceCount)} ${t('admin.kpi.listingsSub')}` : undefined}
            muted={snapshot.listings.state !== 'ok'}
          />
          <KpiCard
            label={t('admin.kpi.leads')}
            value={stateValue(snapshot.leads.state, formatNumber(leads.length))}
            sub={snapshot.leads.state === 'ok' ? `+${formatNumber(leadsThisWeek)} ${t('admin.kpi.weekDelta')}` : undefined}
            muted={snapshot.leads.state !== 'ok'}
            trend={leadTrend}
            trendLabel={t('admin.chart.title')}
          />
          <KpiCard
            label={t('admin.kpi.quotations')}
            value={stateValue(snapshot.quotations.state, formatNumber(quotations.length))}
            sub={snapshot.quotations.state === 'ok' ? `+${formatNumber(quotationsThisWeek)} ${t('admin.kpi.weekDelta')}` : undefined}
            muted={snapshot.quotations.state !== 'ok'}
          />
          <KpiCard
            label={t('admin.kpi.orders')}
            value={stateValue(snapshot.orders.state, formatNumber(orders.length))}
            sub={snapshot.orders.state === 'ok' ? `${formatNumber(ordersInProgress)} ${t('admin.kpi.inProgress')}` : undefined}
            muted={snapshot.orders.state !== 'ok'}
          />
        </section>

        <section className="admin-chart card" aria-labelledby="admin-chart-title">
          <h3 id="admin-chart-title">{t('admin.chart.title')}</h3>
          {snapshot.leads.state !== 'ok' ? (
            <p className="admin-chart-empty">{stateMessage(snapshot.leads.state)}</p>
          ) : hasChartData ? (
            <>
              <div className="admin-bars" role="img" aria-label={chartAlt}>
                {buckets.map((bucket, index) => (
                  <i
                    key={index}
                    style={{ height: `${Math.max(6, Math.round((bucket.count / chartMax) * 100))}%` }}
                    title={formatNumber(bucket.count)}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="admin-chart-note">
                {t('admin.chart.note')} {chartSummary}
              </p>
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
            <p className="admin-empty">{stateMessage(snapshot.listings.state)}</p>
          ) : items.length === 0 ? (
            <p className="admin-empty">{t('admin.empty')}</p>
          ) : (
            <DataGrid
              rows={items}
              columns={listingColumns}
              rowKey={(listing) => listing.id}
              caption={t('admin.listings.title')}
              empty={t('admin.empty')}
            />
          )}
        </section>

        <section id="admin-publication" className="admin-table-card card" aria-labelledby="admin-publication-title">
          <header className="admin-card-head">
            <div>
              <h3 id="admin-publication-title">{t('admin.publication.title')}</h3>
              <p className="admin-muted">{t('admin.publication.note')}</p>
            </div>
            {snapshot.publication.state === 'ok' ? (
              <span className="admin-count">{formatNumber(publicationTotal)}</span>
            ) : null}
          </header>

          {snapshot.publication.state !== 'ok' ? (
            <p className="admin-empty">{stateMessage(snapshot.publication.state)}</p>
          ) : publicationItems.length === 0 ? (
            <p className="admin-empty">{t('admin.empty')}</p>
          ) : (
            <DataGrid
              rows={publicationItems}
              columns={publicationColumns}
              rowKey={(item) => item.id}
              caption={t('admin.publication.title')}
              empty={t('admin.empty')}
            />
          )}

          {selectedVehicleId ? (
            <div className="admin-publication-detail" aria-live="polite">
              <header className="admin-card-head">
                <h4>
                  {t('admin.publication.checklist')}
                  {' · '}
                  {selectedVehicle
                    ? vehicleTitle([selectedVehicle.brandName, selectedVehicle.modelName]) || selectedVehicle.id
                    : selectedVehicleId}
                </h4>
                <button type="button" className="button button-ghost" onClick={closePublicationVehicle}>
                  {t('admin.publication.close')}
                </button>
              </header>

              {checklistPhase === 'failed' ? (
                <p className="admin-empty" role="alert">{t('admin.publication.failed')}</p>
              ) : checklistPhase === 'loading' || !activeChecklist ? (
                <Skeleton
                  preset="text"
                  count={5}
                  label={t('admin.publication.loading')}
                  className="admin-checklist-skeleton"
                />
              ) : (
                <>
                  <p className="admin-publication-summary">
                    <span className={`admin-pill ${publicationPillClass(activeChecklist.publicationStatus)}`}>
                      {selectedStatusKey ? t(selectedStatusKey) : activeChecklist.publicationStatus}
                    </span>
                    <span className={`admin-pill ${activeChecklist.canPublish ? 'is-ok' : 'is-off'}`}>
                      {activeChecklist.canPublish ? t('admin.publication.ready') : t('admin.publication.blocked')}
                    </span>
                    {activeChecklist.scheduledPublishAt ? (
                      <span className="admin-muted">
                        {t('admin.publication.scheduledFor', {
                          date: formatDateTime(activeChecklist.scheduledPublishAt),
                        })}
                      </span>
                    ) : null}
                  </p>

                  {conflictNotice ? (
                    <div className="admin-publication-conflict" role="alert">
                      <p>{t(conflictNotice)}</p>
                      <button
                        type="button"
                        className="button button-ghost"
                        onClick={() => setConflictNotice(null)}
                      >
                        {t('admin.publication.conflict.reviewed')}
                      </button>
                    </div>
                  ) : null}

                  <ul className="admin-checklist">
                    {activeChecklist.items.map((item) => {
                      const labelKey = CHECKLIST_LABELS[item.code];
                      return (
                        <li
                          key={item.code}
                          className={item.satisfied ? 'is-met' : item.isBlocker ? 'is-blocker' : 'is-warning'}
                        >
                          <span className="admin-checklist-mark" aria-hidden="true">{item.satisfied ? '✓' : '!'}</span>
                          <span className="admin-checklist-body">
                            <strong>{labelKey ? t(labelKey) : item.code}</strong>
                            <small>
                              {t(item.isBlocker ? 'admin.publication.kind.blocker' : 'admin.publication.kind.warning')}
                              {' · '}
                              {t(item.satisfied ? 'admin.publication.met' : 'admin.publication.unmet')}
                            </small>
                            <span>{item.detail}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {hasPublicationActions ? (
                    <div className="admin-publication-actions">
                      {canSubmit ? (
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={actionBusy}
                          onClick={() => void runPublicationAction('submit', activeChecklist.vehicleId, activeEtag)}
                        >
                          {actionBusy ? t('admin.publication.action.working') : t('admin.publication.action.submit')}
                        </button>
                      ) : null}
                      {canPublish ? (
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={actionBusy || !activeChecklist.canPublish}
                          title={!activeChecklist.canPublish ? t('admin.publication.action.blocked') : undefined}
                          onClick={() => void runPublicationAction('publish', activeChecklist.vehicleId, activeEtag)}
                        >
                          {actionBusy ? t('admin.publication.action.working') : t('admin.publication.action.publish')}
                        </button>
                      ) : null}
                      {canReject ? (
                        <button
                          type="button"
                          className="button button-ghost"
                          disabled={actionBusy}
                          onClick={() => void runPublicationAction('reject', activeChecklist.vehicleId, activeEtag)}
                        >
                          {actionBusy ? t('admin.publication.action.working') : t('admin.publication.action.reject')}
                        </button>
                      ) : null}
                      {canCancelSchedule ? (
                        <button
                          type="button"
                          className="button button-ghost"
                          disabled={actionBusy}
                          onClick={() => void runPublicationAction('cancel-schedule', activeChecklist.vehicleId, activeEtag)}
                        >
                          {actionBusy
                            ? t('admin.publication.action.working')
                            : t('admin.publication.action.cancelSchedule')}
                        </button>
                      ) : null}
                      {canArchive ? (
                        <button
                          type="button"
                          className="button button-ghost"
                          disabled={actionBusy}
                          onClick={() => void runPublicationAction('archive', activeChecklist.vehicleId, activeEtag)}
                        >
                          {actionBusy ? t('admin.publication.action.working') : t('admin.publication.action.archive')}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="admin-empty">{t('admin.publication.noActions')}</p>
                  )}
                  {actionError ? <p className="admin-publication-error" role="alert">{t(actionError)}</p> : null}
                </>
              )}
            </div>
          ) : null}
        </section>

        <AdminStaffCockpit roles={user.roles} />

        <AdminMediaUploadPanel canManage={canManageMedia} vehicles={mediaVehicleOptions} />

        <AdminMarketPulsePanel />

        <AdminSellerQueuePanel
          canRead={canReadSellerSubmissions}
          canReview={canReviewSellerSubmissions}
        />

        <AdminContentPanel canWrite={canWriteContent} canPublish={canPublishContent} />

        <AdminFeatureFlagsPanel
          status={snapshot.flags.state}
          resources={snapshot.flags.value ?? []}
          onUpdated={refreshAfterAction}
        />
      </div>
    </main>
  );
}
