import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import {
  ApiError,
  api,
  createIdempotencyKey,
  type Paged,
  type SellerSubmissionDto,
  type SellerSubmissionSummaryDto,
} from '../api/sdk';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { sellerActionError } from '../seller/sellerForm';
import { Dialog } from './ui/Dialog';
import { MoneyText } from './ui/MoneyText';
import { Select } from './ui/Select';
import { Skeleton } from './ui/Skeleton';
import { Textarea } from './ui/Textarea';

interface AdminSellerQueuePanelProps {
  canRead: boolean;
  canReview: boolean;
}

type ListState = 'loading' | 'ready' | 'denied' | 'error';
type DetailState = 'idle' | 'loading' | 'ready' | 'denied' | 'error';
type ReviewAction = 'start' | 'approve';

interface SellerSubmissionResource {
  submission: SellerSubmissionDto;
  etag: string;
}

type ReasonConfirm = { kind: 'reject' | 'changes' } | null;

const SELLER_STATUSES = [
  'Draft',
  'Submitted',
  'InReview',
  'ChangesRequested',
  'Approved',
  'Rejected',
  'Withdrawn',
] as const;

const STATUS_LABELS: Record<string, MessageKey> = {
  Draft: 'seller.mine.status.Draft',
  Submitted: 'seller.mine.status.Submitted',
  InReview: 'seller.mine.status.InReview',
  ChangesRequested: 'seller.mine.status.ChangesRequested',
  Approved: 'seller.mine.status.Approved',
  Rejected: 'seller.mine.status.Rejected',
  Withdrawn: 'seller.mine.status.Withdrawn',
};

const MAX_REASON_LENGTH = 500;
const REVIEWABLE_STATUSES = new Set(['Submitted', 'InReview']);

function submissionPillClass(status: string): string {
  if (status === 'Approved') return 'is-ok';
  if (status === 'Submitted' || status === 'InReview' || status === 'ChangesRequested') return 'is-ref';
  return 'is-off';
}

function listFailureState(error: unknown): ListState {
  return error instanceof ApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error';
}

function detailFailureState(error: unknown): DetailState {
  return error instanceof ApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error';
}

/**
 * Staff review queue for seller submissions (I-20). Every mutation sends the strong
 * ETag as `If-Match` plus a fresh idempotency key; a stale/missing precondition or
 * conflict reloads the latest detail/list instead of retrying blindly. Approval is a
 * review outcome only: it never creates or publishes a public listing (ADR-006).
 */
export function AdminSellerQueuePanel({ canRead, canReview }: AdminSellerQueuePanelProps) {
  const { t, formatNumber, formatDateTime } = useI18n();
  const fieldPrefix = useId();

  const [draftStatus, setDraftStatus] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [listReloadKey, setListReloadKey] = useState(0);
  const [listState, setListState] = useState<ListState>(canRead ? 'loading' : 'denied');
  const [list, setList] = useState<Paged<SellerSubmissionSummaryDto> | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailReloadKey, setDetailReloadKey] = useState(0);
  const [detailState, setDetailState] = useState<DetailState>('idle');
  const [detail, setDetail] = useState<SellerSubmissionResource | null>(null);

  const [panelMessage, setPanelMessage] = useState<{ kind: 'status' | 'alert'; key: MessageKey } | null>(
    null
  );
  const [actionBusy, setActionBusy] = useState<ReviewAction | null>(null);

  const [confirm, setConfirm] = useState<ReasonConfirm>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmReason, setConfirmReason] = useState('');
  const [confirmError, setConfirmError] = useState<MessageKey | null>(null);

  useEffect(() => {
    if (!canRead) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const page = await api.listStaffSellerSubmissions(
          { status: statusFilter || undefined, page: 1, pageSize: 50 },
          controller.signal
        );
        if (cancelled) return;
        setList(page);
        setListState('ready');
      } catch (error) {
        if (cancelled) return;
        setListState(listFailureState(error));
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [canRead, statusFilter, listReloadKey]);

  useEffect(() => {
    if (!selectedId || !canRead) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const response = await api.getStaffSellerSubmission(selectedId, controller.signal);
        if (cancelled) return;
        setDetail({ submission: response.data, etag: response.headers.get('ETag') ?? '' });
        setDetailState('ready');
      } catch (error) {
        if (cancelled) return;
        setDetail(null);
        setDetailState(detailFailureState(error));
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [canRead, selectedId, detailReloadKey]);

  const refreshList = useCallback(() => {
    if (!canRead) return;
    setListReloadKey((key) => key + 1);
  }, [canRead]);

  const refreshDetail = useCallback(() => {
    setDetail(null);
    setDetailState('loading');
    setDetailReloadKey((key) => key + 1);
  }, []);

  function applyFilters(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setPanelMessage(null);
    setSelectedId(null);
    setDetail(null);
    setDetailState('idle');
    setListState('loading');
    setStatusFilter(draftStatus);
  }

  function clearFilters(): void {
    setPanelMessage(null);
    setSelectedId(null);
    setDetail(null);
    setDetailState('idle');
    setDraftStatus('');
    setListState('loading');
    setStatusFilter('');
  }

  function openSubmission(id: string): void {
    setPanelMessage(null);
    setDetail(null);
    setDetailState('loading');
    setSelectedId(id);
  }

  function closeSubmission(): void {
    setPanelMessage(null);
    setDetail(null);
    setDetailState('idle');
    setSelectedId(null);
  }

  function handleActionFailure(error: unknown): void {
    const failure = sellerActionError(error);
    setPanelMessage({ kind: 'alert', key: failure.key });
    if (failure.refresh) {
      refreshList();
      if (failure.notFound) {
        setSelectedId(null);
        setDetail(null);
        setDetailState('idle');
      } else {
        refreshDetail();
      }
    }
  }

  async function runReviewAction(action: ReviewAction): Promise<void> {
    if (!detail || !canReview || actionBusy) return;
    if (!REVIEWABLE_STATUSES.has(detail.submission.status)) return;
    setActionBusy(action);
    setPanelMessage(null);
    try {
      const id = detail.submission.id;
      const idempotencyKey = createIdempotencyKey();
      const response =
        action === 'start'
          ? await api.startSellerSubmissionReview(id, detail.etag, idempotencyKey)
          : await api.approveSellerSubmission(id, detail.etag, idempotencyKey);
      setDetail({ submission: response.data, etag: response.headers.get('ETag') ?? '' });
      setDetailState('ready');
      setPanelMessage({ kind: 'status', key: 'admin.seller.notice.done' });
      refreshList();
    } catch (error) {
      handleActionFailure(error);
    } finally {
      setActionBusy(null);
    }
  }

  function openReasonConfirm(kind: 'reject' | 'changes'): void {
    setConfirmReason('');
    setConfirmError(null);
    setConfirm({ kind });
  }

  function closeConfirm(): void {
    if (confirmBusy) return;
    setConfirm(null);
    setConfirmError(null);
    setConfirmReason('');
  }

  async function submitReason(): Promise<void> {
    if (!confirm || !detail || !canReview || confirmBusy) return;
    const reason = confirmReason.trim();
    if (reason.length === 0) {
      setConfirmError('seller.error.reasonRequired');
      return;
    }
    if (reason.length > MAX_REASON_LENGTH) {
      setConfirmError('seller.error.reasonTooLong');
      return;
    }
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      const id = detail.submission.id;
      const idempotencyKey = createIdempotencyKey();
      const response =
        confirm.kind === 'reject'
          ? await api.rejectSellerSubmission(id, reason, detail.etag, idempotencyKey)
          : await api.requestSellerSubmissionChanges(id, reason, detail.etag, idempotencyKey);
      setDetail({ submission: response.data, etag: response.headers.get('ETag') ?? '' });
      setDetailState('ready');
      setConfirm(null);
      setConfirmReason('');
      setPanelMessage({
        kind: 'status',
        key: confirm.kind === 'reject' ? 'admin.seller.notice.rejected' : 'admin.seller.notice.changes',
      });
      refreshList();
    } catch (error) {
      const failure = sellerActionError(error);
      if (failure.conflict || failure.notFound) {
        setConfirm(null);
        setConfirmReason('');
        setPanelMessage({ kind: 'alert', key: failure.key });
        refreshList();
        if (failure.notFound) {
          setSelectedId(null);
          setDetail(null);
          setDetailState('idle');
        } else {
          refreshDetail();
        }
      } else {
        setConfirmError(failure.key);
      }
    } finally {
      setConfirmBusy(false);
    }
  }

  const items = list?.items ?? [];
  const total = list?.totalCount ?? items.length;
  const submission = detail?.submission ?? null;
  const statusKey = submission ? STATUS_LABELS[submission.status] : undefined;
  const reviewable = Boolean(canReview && submission && REVIEWABLE_STATUSES.has(submission.status));
  const reasonFieldError =
    confirmError === 'seller.error.reasonRequired' || confirmError === 'seller.error.reasonTooLong'
      ? confirmError
      : null;
  const confirmDialogError = confirmError && !reasonFieldError ? confirmError : null;

  const statusOptions = [
    { value: '', label: t('admin.seller.filter.allStatuses') },
    ...SELLER_STATUSES.map((status) => {
      const key = STATUS_LABELS[status];
      return { value: status, label: key ? t(key) : status };
    }),
  ];

  return (
    <section
      id="admin-seller-queue"
      className="admin-table-card card"
      aria-labelledby="admin-seller-queue-title"
    >
      <header className="admin-card-head">
        <div>
          <h3 id="admin-seller-queue-title">{t('admin.seller.title')}</h3>
          <p className="admin-muted">{t('admin.seller.note')}</p>
        </div>
        {canRead && listState === 'ready' ? (
          <span className="admin-count">{formatNumber(total)}</span>
        ) : null}
      </header>

      {!canRead ? (
        <p className="admin-empty">{t('admin.seller.denied')}</p>
      ) : (
        <>
          <form className="admin-content-filters admin-seller-filters" onSubmit={applyFilters}>
            <Select
              id={`${fieldPrefix}-seller-status`}
              label={t('admin.seller.filter.status')}
              value={draftStatus}
              options={statusOptions}
              onChange={(event) => setDraftStatus(event.target.value)}
            />
            <div className="admin-content-filter-actions">
              <button type="submit" className="button button-primary">
                {t('admin.seller.filter.apply')}
              </button>
              <button type="button" className="button button-ghost" onClick={clearFilters}>
                {t('admin.seller.filter.clear')}
              </button>
            </div>
          </form>

          {panelMessage ? (
            <p
              className={
                panelMessage.kind === 'alert'
                  ? 'admin-content-notice is-error'
                  : 'admin-content-notice'
              }
              role={panelMessage.kind === 'alert' ? 'alert' : 'status'}
            >
              {t(panelMessage.key)}
            </p>
          ) : null}

          {listState === 'loading' ? (
            <Skeleton
              preset="table"
              count={4}
              columns={5}
              label={t('admin.seller.loading')}
              className="admin-content-skeleton"
            />
          ) : listState === 'denied' ? (
            <p className="admin-empty">{t('admin.seller.denied')}</p>
          ) : listState === 'error' ? (
            <div className="admin-empty" role="alert">
              <p>{t('admin.seller.loadFailed')}</p>
              <button type="button" className="button button-ghost" onClick={refreshList}>
                {t('orders.retry')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <p className="admin-empty">{t('admin.seller.empty')}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table admin-seller-table">
                <caption className="visually-hidden">{t('admin.seller.title')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('admin.seller.table.vehicle')}</th>
                    <th scope="col">{t('admin.seller.table.status')}</th>
                    <th scope="col">{t('admin.seller.table.photos')}</th>
                    <th scope="col">{t('admin.seller.table.price')}</th>
                    <th scope="col">{t('admin.seller.table.submitted')}</th>
                    <th scope="col">
                      <span className="visually-hidden">{t('admin.seller.table.status')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const itemStatusKey = STATUS_LABELS[item.status];
                    return (
                      <tr key={item.id}>
                        <td>
                          <span className="admin-vehicle-name">
                            {item.make} {item.model}
                            <small>
                              {formatNumber(item.year)}
                              {item.trim ? ` · ${item.trim}` : ''} · {item.reference}
                            </small>
                          </span>
                        </td>
                        <td>
                          <span className={`admin-pill ${submissionPillClass(item.status)}`}>
                            {itemStatusKey ? t(itemStatusKey) : item.status}
                          </span>
                        </td>
                        <td>{formatNumber(item.photoCount)}</td>
                        <td>
                          {item.askingPrice != null ? (
                            <MoneyText
                              amount={item.askingPrice}
                              currency={item.currency}
                              size="sm"
                            />
                          ) : (
                            <span className="admin-muted">{t('admin.seller.table.noPrice')}</span>
                          )}
                        </td>
                        <td>{formatDateTime(item.submittedAt)}</td>
                        <td className="admin-action">
                          <button
                            type="button"
                            className="button button-ghost"
                            aria-expanded={selectedId === item.id}
                            onClick={() => openSubmission(item.id)}
                          >
                            {t('admin.seller.open')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {selectedId ? (
            <div className="admin-publication-detail admin-seller-detail" aria-live="polite">
              <header className="admin-card-head">
                <h4>
                  {t('admin.seller.detail.title')}
                  {submission ? ` · ${submission.reference}` : ''}
                </h4>
                <button type="button" className="button button-ghost" onClick={closeSubmission}>
                  {t('admin.seller.detail.close')}
                </button>
              </header>

              {detailState === 'loading' ? (
                <Skeleton
                  preset="text"
                  count={5}
                  label={t('admin.seller.detail.loading')}
                  className="admin-checklist-skeleton"
                />
              ) : detailState === 'denied' ? (
                <p className="admin-empty">{t('admin.seller.denied')}</p>
              ) : detailState === 'error' ? (
                <div className="admin-empty" role="alert">
                  <p>{t('admin.seller.detail.loadFailed')}</p>
                  <button type="button" className="button button-ghost" onClick={refreshDetail}>
                    {t('orders.retry')}
                  </button>
                </div>
              ) : detail && submission ? (
                <>
                  <p className="admin-publication-summary">
                    <span className={`admin-pill ${submissionPillClass(submission.status)}`}>
                      {statusKey ? t(statusKey) : submission.status}
                    </span>
                    <span className="admin-muted">
                      {t('admin.seller.detail.revision', {
                        revision: formatNumber(submission.revision),
                      })}
                    </span>
                    {submission.reviewedBy ? (
                      <span className="admin-muted">
                        {t('admin.seller.detail.reviewedBy')}: {submission.reviewedBy}
                      </span>
                    ) : null}
                  </p>

                  <p className="admin-content-notice" role="note">
                    {t('admin.seller.policyNote')}
                  </p>

                  {submission.reviewReason ? (
                    <div className="admin-content-rejection" role="note">
                      <strong>{t('admin.seller.detail.reason')}</strong>
                      <p>{submission.reviewReason}</p>
                      {submission.reviewedAt ? (
                        <small>{formatDateTime(submission.reviewedAt)}</small>
                      ) : null}
                    </div>
                  ) : null}

                  <dl className="seller-detail-grid">
                    <div>
                      <dt>{t('admin.seller.detail.vehicle')}</dt>
                      <dd>
                        {submission.make} {submission.model}
                        {submission.trim ? ` · ${submission.trim}` : ''}
                        {' · '}
                        {formatNumber(submission.year)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.owner')}</dt>
                      <dd>
                        <code className="admin-flag-key">{submission.ownerUserId}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.vin')}</dt>
                      <dd>{submission.vin ?? t('seller.review.noValue')}</dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.mileage')}</dt>
                      <dd>
                        {submission.mileageKm != null
                          ? formatNumber(submission.mileageKm)
                          : t('seller.review.noValue')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.price')}</dt>
                      <dd>
                        {submission.askingPrice != null ? (
                          <MoneyText
                            amount={submission.askingPrice}
                            currency={submission.currency}
                            size="sm"
                          />
                        ) : (
                          t('seller.review.noValue')
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.submitted')}</dt>
                      <dd>{formatDateTime(submission.submittedAt)}</dd>
                    </div>
                    <div>
                      <dt>{t('admin.seller.detail.reviewedAt')}</dt>
                      <dd>
                        {submission.reviewedAt
                          ? formatDateTime(submission.reviewedAt)
                          : t('seller.review.noValue')}
                      </dd>
                    </div>
                    <div className="seller-detail-wide">
                      <dt>{t('admin.seller.detail.description')}</dt>
                      <dd>{submission.description ?? t('seller.review.noValue')}</dd>
                    </div>
                  </dl>

                  {submission.photos.length > 0 ? (
                    <div className="admin-content-section">
                      <h5>{t('admin.seller.detail.photos')}</h5>
                      <ul className="seller-detail-photos">
                        {submission.photos.map((photo, index) => (
                          <li key={photo.id}>
                            <img
                              src={api.staffSellerSubmissionPhotoUrl(submission.id, photo.id)}
                              alt={t('seller.photoAlt', {
                                index: formatNumber(index + 1),
                                total: formatNumber(submission.photos.length),
                                slot: photo.slot,
                              })}
                              width={160}
                              height={110}
                              loading="lazy"
                            />
                            <small>{photo.originalName}</small>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {reviewable ? (
                    <div className="admin-publication-actions">
                      {submission.status === 'Submitted' ? (
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={actionBusy !== null || confirmBusy}
                          onClick={() => void runReviewAction('start')}
                        >
                          {actionBusy === 'start'
                            ? t('admin.seller.action.working')
                            : t('admin.seller.action.startReview')}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={actionBusy !== null || confirmBusy}
                        onClick={() => void runReviewAction('approve')}
                      >
                        {actionBusy === 'approve'
                          ? t('admin.seller.action.working')
                          : t('admin.seller.action.approve')}
                      </button>
                      <button
                        type="button"
                        className="button button-ghost"
                        disabled={actionBusy !== null || confirmBusy}
                        onClick={() => openReasonConfirm('changes')}
                      >
                        {t('admin.seller.action.requestChanges')}
                      </button>
                      <button
                        type="button"
                        className="button button-ghost"
                        disabled={actionBusy !== null || confirmBusy}
                        onClick={() => openReasonConfirm('reject')}
                      >
                        {t('admin.seller.action.reject')}
                      </button>
                    </div>
                  ) : (
                    <p className="admin-empty">{t('admin.seller.action.noActions')}</p>
                  )}
                </>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={confirm !== null}
        title={
          confirm?.kind === 'reject'
            ? t('admin.seller.action.rejectTitle')
            : t('admin.seller.action.changesTitle')
        }
        description={
          confirm?.kind === 'reject'
            ? t('admin.seller.action.rejectDescription')
            : t('admin.seller.action.changesDescription')
        }
        onClose={closeConfirm}
        busy={confirmBusy}
        state={confirmBusy ? 'loading' : confirmError ? 'error' : 'idle'}
        status={
          confirmDialogError
            ? t(confirmDialogError)
            : confirmBusy
              ? t('admin.seller.action.working')
              : undefined
        }
        className="admin-content-confirm-dialog admin-seller-confirm-dialog"
      >
        <Textarea
          id={`${fieldPrefix}-seller-reason`}
          label={t('admin.seller.action.reasonLabel')}
          hint={t('admin.seller.action.reasonHint')}
          value={confirmReason}
          required
          maxLength={MAX_REASON_LENGTH}
          disabled={confirmBusy}
          error={reasonFieldError ? t(reasonFieldError) : undefined}
          onChange={(event) => {
            setConfirmReason(event.target.value);
            setConfirmError(null);
          }}
        />
        <div className="admin-content-editor-actions">
          <button type="button" className="button button-ghost" disabled={confirmBusy} onClick={closeConfirm}>
            {t('admin.seller.action.cancel')}
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={confirmBusy}
            onClick={() => void submitReason()}
          >
            {confirmBusy
              ? t('admin.seller.action.working')
              : t(
                  confirm?.kind === 'reject'
                    ? 'admin.seller.action.confirmReject'
                    : 'admin.seller.action.confirmChanges'
                )}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
