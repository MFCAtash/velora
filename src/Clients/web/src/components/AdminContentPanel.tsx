import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { ApiError, api, type Paged } from '../api/sdk';
import {
  CONTENT_DRAFT_FIELDS,
  EMPTY_CONTENT_DRAFT,
  hasSensitiveContentDraft,
  sanitizeContentDraft,
  type ContentDraftValues,
} from '../admin/contentDraft';
import { useAuth } from '../auth/useAuth';
import { ADMIN_CONTENT_DRAFT_KEY, memoryDraftStore, sameDraftFields } from '../forms/formDraft';
import { createServerDraftTransport } from '../forms/serverDraftTransport';
import { useFormDraft } from '../forms/useFormDraft';
import {
  archiveArticle,
  cancelScheduledArticle,
  createStaffArticle,
  fetchArticleDiff,
  fetchStaffArticle,
  fetchStaffArticlePreview,
  fetchStaffArticles,
  publishArticle,
  rejectArticle,
  restoreArticleRevision,
  scheduleArticle,
  submitArticleForReview,
  updateStaffArticle,
  type ArticleDiffDto,
  type ArticleDto,
  type ArticleListItemDto,
  type ArticleResource,
  type ArticleRevisionDto,
} from '../admin/contentAdminApi';
import {
  articleErrorInfo,
  emptyArticleForm,
  firstFormError,
  formFromArticle,
  toTranslationInputs,
  validateArticleForm,
  type ArticleFormErrors,
  type ArticleFormState,
} from '../admin/contentAdminForm';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { AdminContentEditor } from './AdminContentEditor';
import { ArticleBlocks } from './content/ArticleBlocks';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Skeleton } from './ui/Skeleton';
import { Textarea } from './ui/Textarea';

interface AdminContentPanelProps {
  canWrite: boolean;
  canPublish: boolean;
}

interface ContentFilters {
  status: string;
  locale: string;
  search: string;
}

const EMPTY_FILTERS: ContentFilters = { status: '', locale: '', search: '' };

const CONTENT_STATUSES = ['Draft', 'InReview', 'Scheduled', 'Published', 'Archived'] as const;

const STATUS_LABELS: Record<string, MessageKey> = {
  Draft: 'admin.content.status.Draft',
  InReview: 'admin.content.status.InReview',
  Scheduled: 'admin.content.status.Scheduled',
  Published: 'admin.content.status.Published',
  Archived: 'admin.content.status.Archived',
};

type WorkflowAction = 'submit' | 'publish' | 'cancel-schedule' | 'archive';
type BusyAction = WorkflowAction | 'schedule';

interface PreviewState {
  open: boolean;
  title: string;
  loading: boolean;
  error: boolean;
  article: ArticleDto | null;
}

type ConfirmState =
  | { kind: 'archive' }
  | { kind: 'reject' }
  | { kind: 'restore'; revision: ArticleRevisionDto }
  | null;

const MAX_REJECTION_REASON = 500;

function contentPillClass(status: string): string {
  if (status === 'Published') return 'is-ok';
  if (status === 'InReview' || status === 'Scheduled') return 'is-ref';
  return 'is-off';
}

function preferredTranslation<T extends { locale: string }>(
  translations: T[],
  language: string,
): T | null {
  return translations.find((translation) => translation.locale === language) ?? translations[0] ?? null;
}

/**
 * Staff editorial queue and workflow (F6/6B, C2). Reads and mutations mirror the Content
 * module contract; every mutation sends the strong ETag as `If-Match`, and a stale/missing
 * precondition reloads the latest article instead of overwriting another editor.
 */
export function AdminContentPanel({ canWrite, canPublish }: AdminContentPanelProps) {
  const { t, language, formatNumber, formatDateTime } = useI18n();
  const { user } = useAuth();
  const fieldPrefix = useId();

  const [draftFilters, setDraftFilters] = useState<ContentFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<ContentFilters>(EMPTY_FILTERS);
  const [listReloadKey, setListReloadKey] = useState(0);
  const [listState, setListState] = useState<'loading' | 'ready' | 'denied' | 'error'>('loading');
  const [list, setList] = useState<Paged<ArticleListItemDto> | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailReloadKey, setDetailReloadKey] = useState(0);
  const [detailState, setDetailState] = useState<'idle' | 'loading' | 'ready' | 'denied' | 'error'>('idle');
  const [detail, setDetail] = useState<ArticleResource | null>(null);

  const [panelMessage, setPanelMessage] = useState<{ kind: 'status' | 'alert'; key: MessageKey } | null>(null);
  const [actionBusy, setActionBusy] = useState<BusyAction | null>(null);
  const [scheduleAt, setScheduleAt] = useState('');
  const [scheduleError, setScheduleError] = useState<MessageKey | null>(null);

  const [diffRevision, setDiffRevision] = useState<number | null>(null);
  const [diffState, setDiffState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [diff, setDiff] = useState<ArticleDiffDto | null>(null);

  const [editor, setEditor] = useState<{ mode: 'create' } | { mode: 'edit'; resource: ArticleResource } | null>(null);
  const [form, setForm] = useState<ArticleFormState | null>(null);
  const [editorInitial, setEditorInitial] = useState<ContentDraftValues | null>(null);
  const [editorSession, setEditorSession] = useState(0);
  const [formErrors, setFormErrors] = useState<ArticleFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState<MessageKey | null>(null);

  // Owner-scoped server draft for the open editorial dialog (24h TTL, single active draft).
  // The local fallback is memory-only because an article can exceed the cookie size limit.
  const contentDraftTransport = useMemo(
    () => createServerDraftTransport<ContentDraftValues>(api),
    [],
  );
  const draftInitial = editorInitial ?? EMPTY_CONTENT_DRAFT;
  const draftValues = useMemo<ContentDraftValues>(
    () => (editorInitial && form ? { ...editorInitial, form } : draftInitial),
    [editorInitial, form, draftInitial],
  );
  const draftSanitize = useCallback(
    (raw: unknown): ContentDraftValues | null => {
      const parsed = sanitizeContentDraft(raw);
      if (!parsed || !editorInitial) return null;
      if (parsed.target !== editorInitial.target || parsed.articleId !== editorInitial.articleId) {
        return null;
      }
      return parsed;
    },
    [editorInitial],
  );
  const contentDraft = useFormDraft<ContentDraftValues>({
    draftKey: ADMIN_CONTENT_DRAFT_KEY,
    owner: user?.userId ?? 'guest',
    scope: `editor-${editorSession}`,
    fields: CONTENT_DRAFT_FIELDS,
    sanitize: draftSanitize,
    values: draftValues,
    initialValues: draftInitial,
    onRestore: (next) => {
      setForm(next.form);
      setFormErrors({});
      setDialogError(null);
    },
    store: memoryDraftStore,
    transport: user ? contentDraftTransport : undefined,
    enabled: editor !== null,
    hasSensitiveContent: hasSensitiveContentDraft,
  });
  const hasContentDraft = !sameDraftFields(draftValues, draftInitial, CONTENT_DRAFT_FIELDS);

  const [preview, setPreview] = useState<PreviewState>({
    open: false,
    title: '',
    loading: false,
    error: false,
    article: null,
  });

  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<MessageKey | null>(null);
  const [restoreSummary, setRestoreSummary] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const page = await fetchStaffArticles(
          { ...filters, page: 1, pageSize: 50 },
          controller.signal,
        );
        if (cancelled) return;
        setList(page);
        setListState('ready');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          setListState('denied');
        } else {
          setListState('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [filters, listReloadKey]);

  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const resource = await fetchStaffArticle(selectedId, controller.signal);
        if (cancelled) return;
        setDetail(resource);
        setDetailState('ready');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          setDetailState('denied');
        } else {
          setDetailState('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedId, detailReloadKey]);

  const refreshList = useCallback(() => {
    setListReloadKey((key) => key + 1);
  }, []);

  const refreshDetail = useCallback(() => {
    setDetailState('loading');
    setDetail(null);
    setDetailReloadKey((key) => key + 1);
  }, []);

  function applyFilters(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setPanelMessage(null);
    setSelectedId(null);
    setDetail(null);
    setDetailState('idle');
    resetDiff();
    setListState('loading');
    setFilters({ ...draftFilters });
  }

  function clearFilters(): void {
    setPanelMessage(null);
    setSelectedId(null);
    setDetail(null);
    setDetailState('idle');
    resetDiff();
    setDraftFilters(EMPTY_FILTERS);
    setListState('loading');
    setFilters(EMPTY_FILTERS);
  }

  function resetDiff(): void {
    setDiff(null);
    setDiffState('idle');
    setDiffRevision(null);
  }

  function openArticle(id: string): void {
    setPanelMessage(null);
    setScheduleError(null);
    resetDiff();
    setDetail(null);
    setDetailState('loading');
    setSelectedId(id);
  }

  function closeArticle(): void {
    setPanelMessage(null);
    setScheduleError(null);
    resetDiff();
    setDetail(null);
    setDetailState('idle');
    setSelectedId(null);
  }

  function handleActionFailure(error: unknown): void {
    const info = articleErrorInfo(error);
    setPanelMessage({ kind: 'alert', key: info.key });
    if (info.refresh) {
      refreshList();
      if (info.notFound) {
        setSelectedId(null);
        setDetail(null);
        setDetailState('idle');
      } else {
        refreshDetail();
      }
    }
  }

  async function runWorkflowAction(action: WorkflowAction): Promise<void> {
    if (!detail) return;
    const id = detail.article.id;
    const etag = detail.etag;
    setActionBusy(action);
    setPanelMessage(null);
    try {
      let next: ArticleResource;
      if (action === 'submit') next = await submitArticleForReview(id, etag);
      else if (action === 'publish') next = await publishArticle(id, etag);
      else if (action === 'cancel-schedule') next = await cancelScheduledArticle(id, etag);
      else next = await archiveArticle(id, etag);
      setDetail(next);
      setDetailState('ready');
      setScheduleError(null);
      setPanelMessage({ kind: 'status', key: 'admin.content.notice.actionDone' });
      refreshList();
    } catch (error) {
      handleActionFailure(error);
    } finally {
      setActionBusy(null);
    }
  }

  async function submitSchedule(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!detail || actionBusy) return;
    setScheduleError(null);
    if (!scheduleAt.trim()) {
      setScheduleError('admin.content.action.scheduleRequired');
      return;
    }
    const timestamp = Date.parse(scheduleAt);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
      setScheduleError('admin.content.action.scheduleFuture');
      return;
    }

    setActionBusy('schedule');
    setPanelMessage(null);
    try {
      const next = await scheduleArticle(detail.article.id, new Date(timestamp).toISOString(), detail.etag);
      setDetail(next);
      setDetailState('ready');
      setScheduleAt('');
      setPanelMessage({ kind: 'status', key: 'admin.content.notice.actionDone' });
      refreshList();
    } catch (error) {
      const info = articleErrorInfo(error);
      if (info.conflict || info.notFound || info.key === 'admin.content.action.scheduleFuture') {
        if (info.key === 'admin.content.action.scheduleFuture') {
          setScheduleError(info.key);
        } else {
          handleActionFailure(error);
        }
      } else {
        setPanelMessage({ kind: 'alert', key: info.key });
      }
    } finally {
      setActionBusy(null);
    }
  }

  function openCreate(): void {
    const initialForm = emptyArticleForm(language);
    setPanelMessage(null);
    setEditorInitial({ target: 'create', articleId: '', form: initialForm });
    setForm(initialForm);
    setEditorSession((session) => session + 1);
    setEditor({ mode: 'create' });
    setFormErrors({});
    setDialogError(null);
  }

  function openEdit(): void {
    if (!detail) return;
    const initialForm = formFromArticle(detail.article);
    setPanelMessage(null);
    setEditorInitial({ target: 'edit', articleId: detail.article.id, form: initialForm });
    setForm(initialForm);
    setEditorSession((session) => session + 1);
    setEditor({ mode: 'edit', resource: detail });
    setFormErrors({});
    setDialogError(null);
  }

  function closeEditor(): void {
    if (saving) return;
    // Keep the draft when cancelling so reopening the editor restores the work.
    void contentDraft.flush();
    setEditor(null);
    setEditorInitial(null);
    setForm(null);
    setFormErrors({});
    setDialogError(null);
  }

  async function saveEditor(): Promise<void> {
    if (!editor || !form) return;
    const errors = validateArticleForm(form);
    setFormErrors(errors);
    const firstError = firstFormError(errors);
    if (firstError) {
      setDialogError(firstError);
      return;
    }

    setSaving(true);
    setDialogError(null);
    try {
      const inputs = toTranslationInputs(form.translations);
      if (editor.mode === 'create') {
        const saved = await createStaffArticle(inputs);
        contentDraft.clear();
        setEditor(null);
        setEditorInitial(null);
        setForm(null);
        setFormErrors({});
        setDetail(null);
        setDetailState('loading');
        setSelectedId(saved.article.id);
        setListReloadKey((key) => key + 1);
        setPanelMessage({ kind: 'status', key: 'admin.content.notice.saved' });
      } else {
        const saved = await updateStaffArticle(
          editor.resource.article.id,
          inputs,
          form.changeSummary,
          editor.resource.etag,
        );
        contentDraft.clear();
        setDetail(saved);
        setDetailState('ready');
        setEditor(null);
        setEditorInitial(null);
        setForm(null);
        setFormErrors({});
        resetDiff();
        setListReloadKey((key) => key + 1);
        setPanelMessage({ kind: 'status', key: 'admin.content.notice.saved' });
      }
    } catch (error) {
      const info = articleErrorInfo(error);
      if (info.conflict || info.notFound) {
        // The form is discarded after a stale/missing article conflict; never leave a
        // draft that would resurrect edits against the old revision.
        contentDraft.clear();
        setEditor(null);
        setEditorInitial(null);
        setForm(null);
        setFormErrors({});
        setPanelMessage({ kind: 'alert', key: info.key });
        refreshList();
        if (info.notFound) {
          setSelectedId(null);
          setDetail(null);
          setDetailState('idle');
        } else {
          refreshDetail();
        }
      } else {
        setDialogError(info.key);
      }
    } finally {
      setSaving(false);
    }
  }

  async function loadPreview(): Promise<void> {
    if (!detail) return;
    const title =
      preferredTranslation(detail.article.translations, language)?.title ?? detail.article.id;
    setPreview({ open: true, title, loading: true, error: false, article: null });
    try {
      const resource = await fetchStaffArticlePreview(detail.article.id);
      setPreview({ open: true, title, loading: false, error: false, article: resource.article });
    } catch {
      setPreview({ open: true, title, loading: false, error: true, article: null });
    }
  }

  function closePreview(): void {
    if (preview.loading) return;
    setPreview({ open: false, title: '', loading: false, error: false, article: null });
  }

  async function loadDiff(revisionNumber: number): Promise<void> {
    if (!detail) return;
    setDiffRevision(revisionNumber);
    setDiffState('loading');
    setDiff(null);
    try {
      const result = await fetchArticleDiff(detail.article.id, revisionNumber);
      setDiff(result);
      setDiffState('ready');
    } catch {
      setDiffState('error');
    }
  }

  function openRestore(revision: ArticleRevisionDto): void {
    setRestoreSummary('');
    setConfirmError(null);
    setConfirm({ kind: 'restore', revision });
  }

  function openArchive(): void {
    setConfirmError(null);
    setConfirm({ kind: 'archive' });
  }

  function openReject(): void {
    setRejectReason('');
    setConfirmError(null);
    setConfirm({ kind: 'reject' });
  }

  function closeConfirm(): void {
    if (confirmBusy) return;
    setConfirm(null);
    setConfirmError(null);
    setRestoreSummary('');
    setRejectReason('');
  }

  async function runConfirm(): Promise<void> {
    if (!confirm || !detail) return;
    if (confirm.kind === 'restore' && restoreSummary.trim().length > 300) {
      setConfirmError('admin.content.error.changeSummary');
      return;
    }
    if (confirm.kind === 'reject') {
      const reason = rejectReason.trim();
      if (reason.length === 0) {
        setConfirmError('admin.content.action.rejectReasonRequired');
        return;
      }
      if (reason.length > MAX_REJECTION_REASON) {
        setConfirmError('admin.content.action.rejectReasonTooLong');
        return;
      }
    }
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      if (confirm.kind === 'restore') {
        const next = await restoreArticleRevision(
          detail.article.id,
          confirm.revision.revisionNumber,
          restoreSummary,
          detail.etag,
        );
        setDetail(next);
        setDetailState('ready');
        resetDiff();
        setPanelMessage({ kind: 'status', key: 'admin.content.notice.restored' });
      } else if (confirm.kind === 'reject') {
        const next = await rejectArticle(detail.article.id, rejectReason, detail.etag);
        setDetail(next);
        setDetailState('ready');
        setPanelMessage({ kind: 'status', key: 'admin.content.notice.rejected' });
      } else {
        const next = await archiveArticle(detail.article.id, detail.etag);
        setDetail(next);
        setDetailState('ready');
        setPanelMessage({ kind: 'status', key: 'admin.content.notice.actionDone' });
      }
      setConfirm(null);
      setRestoreSummary('');
      setRejectReason('');
      refreshList();
    } catch (error) {
      const info = articleErrorInfo(error);
      if (info.conflict || info.notFound) {
        setConfirm(null);
        setRestoreSummary('');
        setRejectReason('');
        setPanelMessage({ kind: 'alert', key: info.key });
        refreshList();
        if (info.notFound) {
          setSelectedId(null);
          setDetail(null);
          setDetailState('idle');
        } else {
          refreshDetail();
        }
      } else {
        setConfirmError(info.key);
      }
    } finally {
      setConfirmBusy(false);
    }
  }

  const items = list?.items ?? [];
  const total = list?.totalCount ?? items.length;

  const statusOptions = [
    { value: '', label: t('admin.content.filter.allStatuses') },
    ...CONTENT_STATUSES.map((status) => ({ value: status, label: t(STATUS_LABELS[status]!) })),
  ];
  const localeOptions = [
    { value: '', label: t('admin.content.filter.allLocales') },
    { value: 'fa', label: t('admin.content.editor.localeFa') },
    { value: 'en', label: t('admin.content.editor.localeEn') },
  ];

  function localeLabel(locale: string): string {
    if (locale === 'fa') return t('admin.content.editor.localeFa');
    if (locale === 'en') return t('admin.content.editor.localeEn');
    return locale;
  }

  const article = detail?.article ?? null;
  const articleStatus = article?.status ?? '';
  const statusKey = STATUS_LABELS[articleStatus];

  const canSubmit = canWrite && articleStatus === 'Draft';
  const canPublishNow = canPublish && articleStatus === 'InReview';
  const canReject = canPublish && (articleStatus === 'InReview' || articleStatus === 'Scheduled');
  const canSchedule = canPublish && articleStatus === 'InReview';
  const canCancelSchedule = canPublish && articleStatus === 'Scheduled';
  const canArchive = canPublish && articleStatus !== 'Archived';
  const canEdit = canWrite && articleStatus !== 'Archived';
  const canRestore = canWrite && articleStatus !== 'Archived';
  const hasWorkflowActions =
    canSubmit ||
    canPublishNow ||
    canReject ||
    canSchedule ||
    canCancelSchedule ||
    canArchive ||
    canEdit;

  const revisions = article
    ? [...article.revisions].sort((left, right) => right.revisionNumber - left.revisionNumber)
    : [];

  const summaryError =
    confirm?.kind === 'restore' && confirmError === 'admin.content.error.changeSummary'
      ? confirmError
      : null;
  const rejectReasonError =
    confirm?.kind === 'reject' &&
    (confirmError === 'admin.content.action.rejectReasonRequired' ||
      confirmError === 'admin.content.action.rejectReasonTooLong')
      ? confirmError
      : null;
  const confirmDialogError = confirmError && !summaryError && !rejectReasonError ? confirmError : null;

  return (
    <section id="admin-content" className="admin-table-card card" aria-labelledby="admin-content-title">
      <header className="admin-card-head">
        <div>
          <h3 id="admin-content-title">{t('admin.content.title')}</h3>
          <p className="admin-muted">{t('admin.content.note')}</p>
        </div>
        <div className="admin-content-head-actions">
          {listState === 'ready' ? <span className="admin-count">{formatNumber(total)}</span> : null}
          {canWrite && listState !== 'denied' ? (
            <button type="button" className="button button-primary" onClick={openCreate}>
              {t('admin.content.new')}
            </button>
          ) : null}
        </div>
      </header>

      <form className="admin-content-filters" onSubmit={applyFilters}>
        <Select
          id={`${fieldPrefix}-filter-status`}
          label={t('admin.content.filter.status')}
          value={draftFilters.status}
          options={statusOptions}
          onChange={(event) =>
            setDraftFilters((current) => ({ ...current, status: event.target.value }))
          }
        />
        <Select
          id={`${fieldPrefix}-filter-locale`}
          label={t('admin.content.filter.locale')}
          value={draftFilters.locale}
          options={localeOptions}
          onChange={(event) =>
            setDraftFilters((current) => ({ ...current, locale: event.target.value }))
          }
        />
        <Input
          id={`${fieldPrefix}-filter-search`}
          label={t('admin.content.filter.search')}
          placeholder={t('admin.content.filter.searchPlaceholder')}
          value={draftFilters.search}
          onChange={(event) =>
            setDraftFilters((current) => ({ ...current, search: event.target.value }))
          }
        />
        <div className="admin-content-filter-actions">
          <button type="submit" className="button button-primary">
            {t('admin.content.filter.apply')}
          </button>
          <button type="button" className="button button-ghost" onClick={clearFilters}>
            {t('admin.content.filter.clear')}
          </button>
        </div>
      </form>

      {panelMessage ? (
        <p
          className={panelMessage.kind === 'alert' ? 'admin-content-notice is-error' : 'admin-content-notice'}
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
          label={t('admin.content.loading')}
          className="admin-content-skeleton"
        />
      ) : listState === 'denied' ? (
        <p className="admin-empty">{t('admin.content.denied')}</p>
      ) : listState === 'error' ? (
        <div className="admin-empty" role="alert">
          <p>{t('admin.content.loadFailed')}</p>
          <button
            type="button"
            className="button button-ghost"
            onClick={() => setListReloadKey((key) => key + 1)}
          >
            {t('orders.retry')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="admin-empty">{t('admin.content.empty')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-content-table">
            <caption className="visually-hidden">{t('admin.content.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.content.table.title')}</th>
                <th scope="col">{t('admin.content.table.status')}</th>
                <th scope="col">{t('admin.content.table.locales')}</th>
                <th scope="col">{t('admin.content.table.version')}</th>
                <th scope="col">{t('admin.content.table.updated')}</th>
                <th scope="col">
                  <span className="visually-hidden">{t('admin.content.table.action')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const primary = preferredTranslation(item.translations, language);
                const itemStatusKey = STATUS_LABELS[item.status];
                return (
                  <tr key={item.id}>
                    <td>
                      <span className="admin-vehicle-name">
                        {primary?.title ?? item.id}
                        {primary ? <small>{`${localeLabel(primary.locale)} · ${primary.slug}`}</small> : null}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-pill ${contentPillClass(item.status)}`}>
                        {itemStatusKey ? t(itemStatusKey) : item.status}
                      </span>
                    </td>
                    <td>
                      <span className="admin-content-locales">
                        {item.translations.map((translation) => (
                          <span key={translation.locale} className="admin-content-locale-badge">
                            {translation.locale}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td>{formatNumber(item.version)}</td>
                    <td>
                      <span className="admin-vehicle-name">
                        {formatDateTime(item.updatedAt)}
                        <small>{item.updatedBy}</small>
                      </span>
                    </td>
                    <td className="admin-action">
                      <button
                        type="button"
                        className="button button-ghost"
                        aria-expanded={selectedId === item.id}
                        onClick={() => openArticle(item.id)}
                      >
                        {t('admin.content.open')}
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
        <div className="admin-publication-detail admin-content-detail" aria-live="polite">
          <header className="admin-card-head">
            <h4>
              {t('admin.content.detail.title')}
              {article
                ? ` · ${preferredTranslation(article.translations, language)?.title ?? article.id}`
                : ''}
            </h4>
            <button type="button" className="button button-ghost" onClick={closeArticle}>
              {t('admin.content.detail.close')}
            </button>
          </header>

          {detailState === 'loading' ? (
            <Skeleton
              preset="text"
              count={5}
              label={t('admin.content.detail.loading')}
              className="admin-checklist-skeleton"
            />
          ) : detailState === 'denied' ? (
            <p className="admin-empty">{t('admin.content.denied')}</p>
          ) : detailState === 'error' ? (
            <div className="admin-empty" role="alert">
              <p>{t('admin.content.detail.loadFailed')}</p>
              <button type="button" className="button button-ghost" onClick={refreshDetail}>
                {t('orders.retry')}
              </button>
            </div>
          ) : detail && article ? (
            <>
              <p className="admin-publication-summary">
                <span className={`admin-pill ${contentPillClass(article.status)}`}>
                  {statusKey ? t(statusKey) : article.status}
                </span>
                <span className="admin-muted">
                  {t('admin.content.detail.version', { version: formatNumber(article.version) })}
                </span>
                {article.scheduledPublishAt ? (
                  <span className="admin-muted">
                    {t('admin.content.detail.scheduledFor', {
                      date: formatDateTime(article.scheduledPublishAt),
                    })}
                  </span>
                ) : null}
                {article.publishedAt ? (
                  <span className="admin-muted">
                    {t('admin.content.detail.publishedAt', {
                      date: formatDateTime(article.publishedAt),
                    })}
                  </span>
                ) : null}
                <span className="admin-muted">
                  {t('admin.content.detail.updated', {
                    date: formatDateTime(article.updatedAt),
                    by: article.updatedBy,
                  })}
                </span>
              </p>

              {article.rejectionReason ? (
                <div className="admin-content-rejection" role="note">
                  <strong>{t('admin.content.detail.rejectionTitle')}</strong>
                  <p>{article.rejectionReason}</p>
                  <small>
                    {t('admin.content.detail.rejectionMeta', {
                      by: article.rejectedBy ?? '—',
                      date: article.rejectedAt ? formatDateTime(article.rejectedAt) : '—',
                    })}
                  </small>
                </div>
              ) : null}

              <div className="admin-content-detail-tools">
                <button type="button" className="button button-ghost" onClick={() => void loadPreview()}>
                  {t('admin.content.detail.preview')}
                </button>
                {canEdit ? (
                  <button type="button" className="button button-ghost" onClick={openEdit}>
                    {t('admin.content.detail.edit')}
                  </button>
                ) : null}
              </div>

              <div className="admin-content-section">
                <h5>{t('admin.content.detail.translations')}</h5>
                <ul className="admin-content-translation-list">
                  {article.translations.map((translation) => (
                    <li key={`${translation.locale}-${translation.slug}`}>
                      <strong>{translation.title}</strong>
                      <small>
                        {localeLabel(translation.locale)}
                        {' · '}
                        {t('admin.content.detail.slug', { slug: translation.slug })}
                      </small>
                      {translation.summary ? <p>{translation.summary}</p> : null}
                      <span className="admin-muted">
                        {t('admin.content.detail.blockCount', {
                          count: formatNumber(translation.blocks.length),
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="admin-content-section">
                <h5>{t('admin.content.detail.revisions')}</h5>
                <p className="admin-muted admin-content-retention">
                  {t('admin.content.detail.retentionNote')}
                </p>
                {revisions.length === 0 ? (
                  <p className="admin-muted">{t('admin.content.detail.noRevisions')}</p>
                ) : (
                  <ul className="admin-content-revision-list">
                    {revisions.map((revision) => (
                      <li key={revision.id} className="admin-content-revision">
                        <span className="admin-content-revision-meta">
                          {t('admin.content.detail.revisionMeta', {
                            number: formatNumber(revision.revisionNumber),
                            summary: revision.changeSummary,
                            by: revision.editedBy,
                            date: formatDateTime(revision.createdAt),
                          })}
                        </span>
                        <span className="admin-content-revision-actions">
                          <button
                            type="button"
                            className="button button-ghost admin-content-block-btn"
                            disabled={diffState === 'loading'}
                            aria-pressed={diffRevision === revision.revisionNumber}
                            onClick={() => void loadDiff(revision.revisionNumber)}
                          >
                            {t('admin.content.detail.diff')}
                          </button>
                          {canRestore ? (
                            <button
                              type="button"
                              className="button button-ghost admin-content-block-btn"
                              disabled={actionBusy !== null || confirmBusy}
                              onClick={() => openRestore(revision)}
                            >
                              {t('admin.content.detail.restore')}
                            </button>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {diffState !== 'idle' ? (
                  <div className="admin-content-diff" aria-live="polite">
                    {diffState === 'loading' ? (
                      <p className="admin-muted" role="status">{t('admin.content.detail.diffLoading')}</p>
                    ) : diffState === 'error' ? (
                      <p className="admin-content-field-error" role="alert">
                        {t('admin.content.detail.diffFailed')}
                      </p>
                    ) : diff ? (
                      <>
                        <h6>
                          {t('admin.content.detail.diffTitle', {
                            from: formatNumber(diff.fromRevision),
                            to: formatNumber(diff.toRevision),
                          })}
                        </h6>
                        {diff.changes.length === 0 ? (
                          <p className="admin-muted">{t('admin.content.detail.diffEmpty')}</p>
                        ) : (
                          <div className="admin-table-wrap">
                            <table className="admin-table admin-content-diff-table">
                              <caption className="visually-hidden">
                                {t('admin.content.detail.diffTitle', {
                                  from: formatNumber(diff.fromRevision),
                                  to: formatNumber(diff.toRevision),
                                })}
                              </caption>
                              <thead>
                                <tr>
                                  <th scope="col">{t('admin.content.editor.locale')}</th>
                                  <th scope="col">{t('admin.content.detail.diffField')}</th>
                                  <th scope="col">{t('admin.content.detail.diffBefore')}</th>
                                  <th scope="col">{t('admin.content.detail.diffAfter')}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {diff.changes.map((change, index) => (
                                  <tr key={`${change.locale}-${change.field}-${index}`}>
                                    <td>{localeLabel(change.locale)}</td>
                                    <td><code className="admin-flag-key">{change.field}</code></td>
                                    <td>{change.before ?? '—'}</td>
                                    <td>{change.after ?? '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="admin-publication-actions">
                {canSubmit ? (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={actionBusy !== null}
                    onClick={() => void runWorkflowAction('submit')}
                  >
                    {actionBusy === 'submit'
                      ? t('admin.content.action.working')
                      : t('admin.content.action.submit')}
                  </button>
                ) : null}
                {canPublishNow ? (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={actionBusy !== null}
                    onClick={() => void runWorkflowAction('publish')}
                  >
                    {actionBusy === 'publish'
                      ? t('admin.content.action.working')
                      : t('admin.content.action.publish')}
                  </button>
                ) : null}
                {canReject ? (
                  <button
                    type="button"
                    className="button button-ghost"
                    disabled={actionBusy !== null || confirmBusy}
                    onClick={openReject}
                  >
                    {t('admin.content.action.reject')}
                  </button>
                ) : null}
                {canCancelSchedule ? (
                  <button
                    type="button"
                    className="button button-ghost"
                    disabled={actionBusy !== null}
                    onClick={() => void runWorkflowAction('cancel-schedule')}
                  >
                    {actionBusy === 'cancel-schedule'
                      ? t('admin.content.action.working')
                      : t('admin.content.action.cancelSchedule')}
                  </button>
                ) : null}
                {canArchive ? (
                  <button
                    type="button"
                    className="button button-ghost"
                    disabled={actionBusy !== null || confirmBusy}
                    onClick={openArchive}
                  >
                    {t('admin.content.action.archive')}
                  </button>
                ) : null}
              </div>

              {canSchedule ? (
                <form className="admin-content-schedule" onSubmit={(event) => void submitSchedule(event)}>
                  <Input
                    id={`${fieldPrefix}-schedule-at`}
                    label={t('admin.content.action.scheduleLabel')}
                    hint={t('admin.content.action.scheduleHint')}
                    type="datetime-local"
                    value={scheduleAt}
                    disabled={actionBusy !== null}
                    error={scheduleError ? t(scheduleError) : undefined}
                    onChange={(event) => {
                      setScheduleAt(event.target.value);
                      setScheduleError(null);
                    }}
                  />
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={actionBusy !== null}
                  >
                    {actionBusy === 'schedule'
                      ? t('admin.content.action.working')
                      : t('admin.content.action.schedule')}
                  </button>
                </form>
              ) : null}

              {!hasWorkflowActions && !canSchedule ? (
                <p className="admin-empty">{t('admin.content.action.noActions')}</p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      <AdminContentEditor
        open={editor !== null}
        mode={editor?.mode ?? 'create'}
        form={form}
        errors={formErrors}
        saving={saving}
        dialogError={dialogError}
        onChange={(next) => {
          setForm(next);
          setDialogError(null);
          setFormErrors({});
        }}
        onSubmit={() => void saveEditor()}
        onCancel={closeEditor}
        draftStatus={contentDraft.status}
        draftMessageKey={contentDraft.messageKey}
        draftCanDiscard={hasContentDraft}
        onDiscardDraft={contentDraft.discard}
      />

      <Dialog
        open={preview.open}
        title={t('admin.content.detail.previewTitle', { title: preview.title })}
        description={t('admin.content.detail.previewNote')}
        onClose={closePreview}
        busy={preview.loading}
        state={preview.loading ? 'loading' : preview.error ? 'error' : 'idle'}
        status={
          preview.loading
            ? t('admin.content.detail.loading')
            : preview.error
              ? t('admin.content.detail.previewFailed')
              : undefined
        }
        className="admin-content-preview-dialog"
      >
        {preview.article ? (
          <div className="admin-content-preview">
            {preview.article.translations.map((translation, index) => (
              <section
                key={`${translation.locale}-${translation.slug}-${index}`}
                className="admin-content-preview-locale"
                aria-label={localeLabel(translation.locale)}
              >
                <header>
                  <h3>{translation.title}</h3>
                  <p className="admin-muted">
                    {localeLabel(translation.locale)}
                    {' · '}
                    {t('admin.content.detail.slug', { slug: translation.slug })}
                  </p>
                  {translation.summary ? <p>{translation.summary}</p> : null}
                </header>
                <ArticleBlocks blocks={translation.blocks} />
              </section>
            ))}
          </div>
        ) : null}
        <div className="admin-content-editor-actions">
          <button type="button" className="button button-ghost" disabled={preview.loading} onClick={closePreview}>
            {t('admin.content.detail.close')}
          </button>
        </div>
      </Dialog>

      <Dialog
        open={confirm !== null}
        title={
          confirm?.kind === 'restore'
            ? t('admin.content.action.confirmTitle', {
                number: formatNumber(confirm.revision.revisionNumber),
              })
            : confirm?.kind === 'reject'
              ? t('admin.content.action.confirmRejectTitle')
              : t('admin.content.action.confirmArchiveTitle')
        }
        description={
          confirm?.kind === 'restore'
            ? t('admin.content.action.confirmDescription')
            : confirm?.kind === 'reject'
              ? t('admin.content.action.confirmRejectDescription')
              : t('admin.content.action.confirmArchiveDescription')
        }
        onClose={closeConfirm}
        busy={confirmBusy}
        state={confirmBusy ? 'loading' : confirmError ? 'error' : 'idle'}
        status={
          confirmDialogError
            ? t(confirmDialogError)
            : confirmBusy
              ? t('admin.content.action.working')
              : undefined
        }
        className="admin-content-confirm-dialog"
      >
        {confirm?.kind === 'restore' ? (
          <Input
            id={`${fieldPrefix}-restore-summary`}
            label={t('admin.content.action.changeSummary')}
            hint={t('admin.content.action.changeSummaryHint')}
            value={restoreSummary}
            disabled={confirmBusy}
            error={summaryError ? t(summaryError) : undefined}
            onChange={(event) => {
              setRestoreSummary(event.target.value);
              setConfirmError(null);
            }}
          />
        ) : null}
        {confirm?.kind === 'reject' ? (
          <Textarea
            id={`${fieldPrefix}-reject-reason`}
            label={t('admin.content.action.rejectReason')}
            hint={t('admin.content.action.rejectReasonHint')}
            value={rejectReason}
            required
            maxLength={MAX_REJECTION_REASON}
            disabled={confirmBusy}
            error={rejectReasonError ? t(rejectReasonError) : undefined}
            onChange={(event) => {
              setRejectReason(event.target.value);
              setConfirmError(null);
            }}
          />
        ) : null}
        <div className="admin-content-editor-actions">
          <button type="button" className="button button-ghost" disabled={confirmBusy} onClick={closeConfirm}>
            {t('admin.content.action.cancel')}
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={confirmBusy}
            onClick={() => void runConfirm()}
          >
            {confirmBusy
              ? t('admin.content.action.working')
              : t(
                  confirm?.kind === 'restore'
                    ? 'admin.content.action.confirmRestore'
                    : confirm?.kind === 'reject'
                      ? 'admin.content.action.confirmReject'
                      : 'admin.content.action.confirmArchive',
                )}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
