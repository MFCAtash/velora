import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ApiError } from '../api/sdk';
import { adminCanManageMedia, adminCanReplayOutbox } from '../admin/adminMetrics';
import {
  fetchOutboxDeadLetters,
  fetchOutboxDeferred,
  fetchOutboxStats,
  fetchQuarantineMedia,
  processQuarantinedMedia,
  replayOutboxDeadLetter,
  type OutboxMessageDto,
  type OutboxStatsDto,
  type QuarantinedVehicleMediaDto,
} from '../admin/cockpitApi';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { DataGrid, type DataGridColumn } from './ui/DataGrid';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Input';
import { Skeleton } from './ui/Skeleton';

type ResourceState = 'ok' | 'denied' | 'error';

interface Settled<T> {
  state: ResourceState;
  value?: T;
}

interface CockpitSnapshot {
  stats: Settled<OutboxStatsDto>;
  deadLetters: Settled<OutboxMessageDto[]>;
  deferred: Settled<OutboxMessageDto[]>;
  quarantine: Settled<QuarantinedVehicleMediaDto[]>;
}

type PendingAction =
  | { kind: 'replay'; message: OutboxMessageDto }
  | { kind: 'scan'; media: QuarantinedVehicleMediaDto };

function classifyError(error: unknown): ResourceState {
  return error instanceof ApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error';
}

function collect<T>(result: PromiseSettledResult<T>): Settled<T> {
  return result.status === 'fulfilled' ? { state: 'ok', value: result.value } : { state: classifyError(result.reason) };
}

function resourceMessage(state: ResourceState): MessageKey {
  return state === 'denied' ? 'admin.cockpit.denied' : 'admin.cockpit.error.loadFailed';
}

function matchesOutbox(row: OutboxMessageDto, needle: string): boolean {
  if (!needle) return true;
  return `${row.module} ${row.type} ${row.lastError ?? ''} ${row.id}`.toLowerCase().includes(needle);
}

function matchesMedia(row: QuarantinedVehicleMediaDto, needle: string): boolean {
  if (!needle) return true;
  return `${row.vehicleId} ${row.originalFileName ?? ''} ${row.file} ${row.contentType ?? ''} ${row.alt ?? ''}`
    .toLowerCase()
    .includes(needle);
}

function actionFailure(error: unknown, kind: PendingAction['kind']): { key: MessageKey; refresh: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return { key: 'admin.cockpit.error.forbidden', refresh: false };
    }
    if (error.status === 404) {
      return { key: 'admin.cockpit.error.notFound', refresh: true };
    }
    if (error.status === 409) {
      return {
        key: kind === 'replay' ? 'admin.cockpit.error.replayConflict' : 'admin.cockpit.error.notQuarantined',
        refresh: true,
      };
    }
    if (error.status === 400) {
      return { key: 'admin.cockpit.error.notQuarantined', refresh: true };
    }
    if (error.problem.code === 'media.scan.unavailable') {
      return { key: 'admin.cockpit.error.scannerUnavailable', refresh: false };
    }
  }
  return { key: 'admin.cockpit.error.failed', refresh: false };
}

interface AdminStaffCockpitProps {
  roles: string[];
}

/**
 * Unified staff operations cockpit (I-14): publication-related delayed outbox jobs, dead-letter
 * inspection/replay, and quarantined media scanning. Reads are server-gated by RBAC; actions are
 * limited to replaying one dead letter and scanning one upload after explicit confirmation. The
 * panel never displays outbox payloads and refreshes manually (SSE is a future enhancement).
 */
export function AdminStaffCockpit({ roles }: AdminStaffCockpitProps) {
  const { t, formatNumber, formatDateTime } = useI18n();
  const filterId = useId();
  const canReplay = adminCanReplayOutbox(roles);
  const canManageMedia = adminCanManageMedia(roles);

  const [snapshot, setSnapshot] = useState<CockpitSnapshot | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setActionError(null);
    setNotice(null);
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const [stats, deadLetters, deferred, quarantine] = await Promise.allSettled([
          fetchOutboxStats(controller.signal),
          fetchOutboxDeadLetters(controller.signal),
          fetchOutboxDeferred(controller.signal),
          fetchQuarantineMedia(controller.signal),
        ]);
        if (cancelled) return;
        setSnapshot({
          stats: collect(stats),
          deadLetters: collect(deadLetters),
          deferred: collect(deferred),
          quarantine: collect(quarantine),
        });
        setPhase('ready');
        setLastRefreshedAt(new Date().toISOString());
      } catch {
        if (!cancelled) setPhase('failed');
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadKey]);

  const closeAction = useCallback(() => {
    if (actionBusy) return;
    setPendingAction(null);
  }, [actionBusy]);

  const confirmAction = useCallback(async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      if (pendingAction.kind === 'replay') {
        await replayOutboxDeadLetter(pendingAction.message.id);
        setPendingAction(null);
        setNotice('admin.cockpit.notice.replayed');
      } else {
        const result = await processQuarantinedMedia(
          pendingAction.media.vehicleId,
          pendingAction.media.id,
        );
        setPendingAction(null);
        setNotice(
          result.status === 'Rejected'
            ? 'admin.cockpit.notice.scannedRejected'
            : 'admin.cockpit.notice.scannedProcessed',
        );
      }
      setRefreshing(true);
      setReloadKey((key) => key + 1);
    } catch (error) {
      const failure = actionFailure(error, pendingAction.kind);
      setPendingAction(null);
      setActionError(failure.key);
      if (failure.refresh) {
        setRefreshing(true);
        setReloadKey((key) => key + 1);
      }
    } finally {
      setActionBusy(false);
    }
  }, [pendingAction]);

  const needle = filter.trim().toLowerCase();
  const filteredDeadLetters = useMemo(
    () => (snapshot?.deadLetters.value ?? []).filter((row) => matchesOutbox(row, needle)),
    [snapshot, needle],
  );
  const filteredDeferred = useMemo(
    () => (snapshot?.deferred.value ?? []).filter((row) => matchesOutbox(row, needle)),
    [snapshot, needle],
  );
  const filteredQuarantine = useMemo(
    () => (snapshot?.quarantine.value ?? []).filter((row) => matchesMedia(row, needle)),
    [snapshot, needle],
  );

  const deadLetters = snapshot?.deadLetters.value ?? [];
  const deferred = snapshot?.deferred.value ?? [];
  const quarantine = snapshot?.quarantine.value ?? [];
  const selectedMessage = deadLetters.find((row) => row.id === selectedMessageId) ?? null;
  const stats = snapshot?.stats.value ?? null;
  const totalRows = deadLetters.length + deferred.length + quarantine.length;
  const shownRows = filteredDeadLetters.length + filteredDeferred.length + filteredQuarantine.length;
  const none = t('admin.cockpit.value.none');

  const deadLetterColumns: DataGridColumn<OutboxMessageDto>[] = [
    {
      key: 'type',
      header: t('admin.cockpit.deadLetters.table.type'),
      sortValue: (row) => row.type,
      cell: (row) => <span className="admin-flag-key">{row.type}</span>,
    },
    {
      key: 'module',
      header: t('admin.cockpit.deadLetters.table.module'),
      sortValue: (row) => row.module,
      cell: (row) => row.module,
    },
    {
      key: 'attempts',
      header: t('admin.cockpit.deadLetters.table.attempts'),
      align: 'end',
      sortValue: (row) => row.attempts,
      cell: (row) => formatNumber(row.attempts),
    },
    {
      key: 'deadLetteredAt',
      header: t('admin.cockpit.deadLetters.table.deadLetteredAt'),
      sortValue: (row) => row.deadLetteredAt ?? '',
      cell: (row) => (row.deadLetteredAt ? formatDateTime(row.deadLetteredAt) : none),
    },
    {
      key: 'lastError',
      header: t('admin.cockpit.deadLetters.table.lastError'),
      sortValue: (row) => row.lastError ?? '',
      cell: (row) => <span className="admin-cockpit-error">{row.lastError ?? none}</span>,
    },
    {
      key: 'action',
      header: <span className="visually-hidden">{t('admin.table.action')}</span>,
      align: 'end',
      className: 'admin-action',
      cell: (row) => (
        <span className="admin-cockpit-row-actions">
          <button
            type="button"
            className="button button-ghost"
            aria-expanded={selectedMessageId === row.id}
            onClick={() => setSelectedMessageId((current) => (current === row.id ? null : row.id))}
          >
            {t('admin.cockpit.action.details')}
          </button>
          {canReplay ? (
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setActionError(null);
                setNotice(null);
                setPendingAction({ kind: 'replay', message: row });
              }}
            >
              {t('admin.cockpit.action.replay')}
            </button>
          ) : null}
        </span>
      ),
    },
  ];

  const deferredColumns: DataGridColumn<OutboxMessageDto>[] = [
    {
      key: 'type',
      header: t('admin.cockpit.deferred.table.type'),
      sortValue: (row) => row.type,
      cell: (row) => <span className="admin-flag-key">{row.type}</span>,
    },
    {
      key: 'module',
      header: t('admin.cockpit.deferred.table.module'),
      sortValue: (row) => row.module,
      cell: (row) => row.module,
    },
    {
      key: 'scheduledFor',
      header: t('admin.cockpit.deferred.table.scheduledFor'),
      sortValue: (row) => row.nextAttemptAt ?? '',
      cell: (row) => (row.nextAttemptAt ? formatDateTime(row.nextAttemptAt) : none),
    },
    {
      key: 'attempts',
      header: t('admin.cockpit.deferred.table.attempts'),
      align: 'end',
      sortValue: (row) => row.attempts,
      cell: (row) => formatNumber(row.attempts),
    },
    {
      key: 'status',
      header: t('admin.cockpit.deferred.table.status'),
      cell: () => <span className="admin-pill is-ref">{t('admin.cockpit.deferred.status.queued')}</span>,
    },
  ];

  const quarantineColumns: DataGridColumn<QuarantinedVehicleMediaDto>[] = [
    {
      key: 'vehicle',
      header: t('admin.cockpit.media.table.vehicle'),
      sortValue: (row) => row.vehicleId,
      cell: (row) => row.vehicleId,
    },
    {
      key: 'file',
      header: t('admin.cockpit.media.table.file'),
      sortValue: (row) => row.originalFileName ?? row.file,
      cell: (row) => row.originalFileName ?? row.file,
    },
    {
      key: 'type',
      header: t('admin.cockpit.media.table.type'),
      sortValue: (row) => row.contentType ?? '',
      cell: (row) => row.contentType ?? none,
    },
    {
      key: 'size',
      header: t('admin.cockpit.media.table.size'),
      align: 'end',
      sortValue: (row) => row.sizeBytes ?? -1,
      cell: (row) =>
        row.sizeBytes === null
          ? none
          : t('admin.cockpit.media.sizeKb', { size: formatNumber(Math.round(row.sizeBytes / 1024)) }),
    },
    {
      key: 'dimensions',
      header: t('admin.cockpit.media.table.dimensions'),
      cell: (row) =>
        row.width !== null && row.height !== null
          ? t('admin.cockpit.media.dimensions', {
              width: formatNumber(row.width),
              height: formatNumber(row.height),
            })
          : none,
    },
    ...(canManageMedia
      ? [
          {
            key: 'action',
            header: <span className="visually-hidden">{t('admin.table.action')}</span>,
            align: 'end' as const,
            className: 'admin-action',
            cell: (row: QuarantinedVehicleMediaDto) => (
              <button
                type="button"
                className="button button-ghost"
                onClick={() => {
                  setActionError(null);
                  setNotice(null);
                  setPendingAction({ kind: 'scan', media: row });
                }}
              >
                {t('admin.cockpit.action.scan')}
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <section
      id="admin-cockpit"
      className="admin-table-card card admin-cockpit"
      aria-labelledby="admin-cockpit-title"
    >
      <header className="admin-card-head">
        <div>
          <h3 id="admin-cockpit-title">{t('admin.cockpit.title')}</h3>
          <p className="admin-muted">{t('admin.cockpit.note')}</p>
        </div>
        <div className="admin-cockpit-refresh">
          {lastRefreshedAt ? (
            <span className="admin-muted">
              {t('admin.cockpit.lastRefreshed', { date: formatDateTime(lastRefreshedAt) })}
            </span>
          ) : null}
          <button type="button" className="button button-ghost" onClick={refresh} disabled={refreshing}>
            {refreshing ? t('admin.cockpit.refreshing') : t('admin.cockpit.refresh')}
          </button>
        </div>
      </header>
      <p className="admin-muted admin-cockpit-refresh-note">{t('admin.cockpit.refreshNote')}</p>

      {phase === 'loading' && !snapshot ? (
        <Skeleton preset="text" count={5} label={t('admin.cockpit.loading')} />
      ) : phase === 'failed' && !snapshot ? (
        <div className="admin-cockpit-failure" role="alert">
          <p>{t('admin.cockpit.error.loadFailed')}</p>
          <button type="button" className="button" onClick={refresh}>{t('admin.cockpit.retry')}</button>
        </div>
      ) : snapshot ? (
        <>
          <div className="admin-cockpit-toolbar">
            <Input
              id={filterId}
              label={t('admin.cockpit.filter.label')}
              placeholder={t('admin.cockpit.filter.placeholder')}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            <span className="admin-muted" aria-live="polite">
              {t('admin.cockpit.filter.count', {
                shown: formatNumber(shownRows),
                total: formatNumber(totalRows),
              })}
            </span>
          </div>

          {notice ? <p className="admin-cockpit-notice" role="status">{t(notice)}</p> : null}
          {actionError ? <p className="admin-cockpit-notice is-error" role="alert">{t(actionError)}</p> : null}

          <section className="admin-cockpit-block" aria-labelledby="admin-cockpit-outbox-title">
            <h4 id="admin-cockpit-outbox-title">{t('admin.cockpit.outbox.title')}</h4>
            <p className="admin-muted">{t('admin.cockpit.outbox.note')}</p>
            {snapshot.stats.state !== 'ok' || !stats ? (
              <p className="admin-empty">{t(resourceMessage(snapshot.stats.state))}</p>
            ) : (
              <dl className="admin-cockpit-stats">
                <div>
                  <dt>{t('admin.cockpit.stats.pending')}</dt>
                  <dd>{formatNumber(stats.pending)}</dd>
                </div>
                <div>
                  <dt>{t('admin.cockpit.stats.retrying')}</dt>
                  <dd>{formatNumber(stats.retrying)}</dd>
                </div>
                <div>
                  <dt>{t('admin.cockpit.stats.deadLettered')}</dt>
                  <dd>{formatNumber(stats.deadLettered)}</dd>
                </div>
                <div>
                  <dt>{t('admin.cockpit.stats.processed')}</dt>
                  <dd>{formatNumber(stats.processed)}</dd>
                </div>
                <div>
                  <dt>{t('admin.cockpit.stats.oldest')}</dt>
                  <dd>{stats.oldestPendingAt ? formatDateTime(stats.oldestPendingAt) : t('admin.cockpit.stats.none')}</dd>
                </div>
              </dl>
            )}
          </section>

          <section className="admin-cockpit-block" aria-labelledby="admin-cockpit-dead-title">
            <h4 id="admin-cockpit-dead-title">{t('admin.cockpit.deadLetters.title')}</h4>
            {snapshot.deadLetters.state !== 'ok' ? (
              <p className="admin-empty">{t(resourceMessage(snapshot.deadLetters.state))}</p>
            ) : filteredDeadLetters.length === 0 ? (
              <p className="admin-empty">
                {deadLetters.length === 0 ? t('admin.cockpit.deadLetters.empty') : t('admin.cockpit.filter.empty')}
              </p>
            ) : (
              <DataGrid
                rows={filteredDeadLetters}
                columns={deadLetterColumns}
                rowKey={(row) => row.id}
                caption={t('admin.cockpit.deadLetters.title')}
                empty={t('admin.cockpit.deadLetters.empty')}
              />
            )}

            {selectedMessage ? (
              <div className="admin-cockpit-detail" aria-live="polite">
                <header className="admin-card-head">
                  <h5>{t('admin.cockpit.deadLetters.detailsTitle')}</h5>
                  <button
                    type="button"
                    className="button button-ghost"
                    onClick={() => setSelectedMessageId(null)}
                  >
                    {t('admin.cockpit.action.close')}
                  </button>
                </header>
                <dl className="admin-cockpit-detail-list">
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.id')}</dt>
                    <dd className="admin-flag-key">{selectedMessage.id}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.table.module')}</dt>
                    <dd>{selectedMessage.module}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.table.type')}</dt>
                    <dd className="admin-flag-key">{selectedMessage.type}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.table.attempts')}</dt>
                    <dd>{formatNumber(selectedMessage.attempts)}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.occurredAt')}</dt>
                    <dd>{formatDateTime(selectedMessage.occurredAt)}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.table.deadLetteredAt')}</dt>
                    <dd>
                      {selectedMessage.deadLetteredAt
                        ? formatDateTime(selectedMessage.deadLetteredAt)
                        : none}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.correlationId')}</dt>
                    <dd className="admin-flag-key">{selectedMessage.correlationId ?? none}</dd>
                  </div>
                  <div>
                    <dt>{t('admin.cockpit.deadLetters.table.lastError')}</dt>
                    <dd>{selectedMessage.lastError ?? none}</dd>
                  </div>
                </dl>
                <p className="admin-muted">{t('admin.cockpit.deadLetters.payloadHidden')}</p>
              </div>
            ) : null}
          </section>

          <section className="admin-cockpit-block" aria-labelledby="admin-cockpit-deferred-title">
            <h4 id="admin-cockpit-deferred-title">{t('admin.cockpit.deferred.title')}</h4>
            {snapshot.deferred.state !== 'ok' ? (
              <p className="admin-empty">{t(resourceMessage(snapshot.deferred.state))}</p>
            ) : filteredDeferred.length === 0 ? (
              <p className="admin-empty">
                {deferred.length === 0 ? t('admin.cockpit.deferred.empty') : t('admin.cockpit.filter.empty')}
              </p>
            ) : (
              <DataGrid
                rows={filteredDeferred}
                columns={deferredColumns}
                rowKey={(row) => row.id}
                caption={t('admin.cockpit.deferred.title')}
                empty={t('admin.cockpit.deferred.empty')}
              />
            )}
          </section>

          <section className="admin-cockpit-block" aria-labelledby="admin-cockpit-media-title">
            <h4 id="admin-cockpit-media-title">{t('admin.cockpit.media.title')}</h4>
            {snapshot.quarantine.state !== 'ok' ? (
              <p className="admin-empty">{t(resourceMessage(snapshot.quarantine.state))}</p>
            ) : filteredQuarantine.length === 0 ? (
              <p className="admin-empty">
                {quarantine.length === 0 ? t('admin.cockpit.media.empty') : t('admin.cockpit.filter.empty')}
              </p>
            ) : (
              <DataGrid
                rows={filteredQuarantine}
                columns={quarantineColumns}
                rowKey={(row) => `${row.vehicleId}:${row.id}`}
                caption={t('admin.cockpit.media.title')}
                empty={t('admin.cockpit.media.empty')}
              />
            )}
          </section>
        </>
      ) : null}

      <Dialog
        open={pendingAction !== null}
        title={
          pendingAction?.kind === 'scan'
            ? t('admin.cockpit.confirm.scanTitle')
            : t('admin.cockpit.confirm.replayTitle')
        }
        description={
          pendingAction?.kind === 'scan'
            ? t('admin.cockpit.confirm.scanDescription', {
                file: pendingAction.media.originalFileName ?? pendingAction.media.file,
              })
            : pendingAction
              ? t('admin.cockpit.confirm.replayDescription', { type: pendingAction.message.type })
              : undefined
        }
        onClose={closeAction}
        busy={actionBusy}
      >
        <div className="admin-cockpit-confirm-actions">
          <button
            type="button"
            className="button button-ghost"
            onClick={closeAction}
            disabled={actionBusy}
          >
            {t('admin.cockpit.confirm.cancel')}
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => void confirmAction()}
            disabled={actionBusy}
          >
            {actionBusy
              ? t('admin.cockpit.action.working')
              : pendingAction?.kind === 'scan'
                ? t('admin.cockpit.confirm.scanRun')
                : t('admin.cockpit.confirm.replayRun')}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
