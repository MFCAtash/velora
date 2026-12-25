import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicles, type VehicleCard } from '../api/catalog';
import { ApiError } from '../api/sdk';
import { vehicleTitle } from '../api/vehicleTitle';
import { adminHasRole } from '../admin/adminMetrics';
import {
  CRM_STAGES,
  dropAction,
  stageOf,
  terminalKind,
  type CrmAction,
  type CrmStage,
} from '../admin/crmStages';
import {
  createLeadQuotation,
  fetchLeads,
  markLeadClosed,
  markLeadContacted,
  markLeadLost,
  type LeadDto,
} from '../admin/adminApi';
import { useAuth } from '../auth/useAuth';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Input';
import { Textarea } from './ui/Textarea';
import { Skeleton } from './ui/Skeleton';

const COLUMN_KEYS: Record<CrmStage, MessageKey> = {
  received: 'crm.col.received',
  contacted: 'crm.col.contacted',
  quoted: 'crm.col.quoted',
  terminal: 'crm.col.terminal',
};

const TERMINAL_KEYS: Record<ReturnType<typeof terminalKind>, MessageKey> = {
  accepted: 'crm.tag.accepted',
  closed: 'crm.tag.closed',
  lost: 'crm.tag.lost',
  other: 'crm.tag.other',
};

/** Actions offered per column as buttons (drag is an enhancement, not the only path). */
const CARD_ACTIONS: Record<CrmStage, (CrmAction | 'lost')[]> = {
  received: ['contacted', 'quoted', 'lost', 'closed'],
  contacted: ['quoted', 'lost', 'closed'],
  quoted: ['lost', 'closed'],
  terminal: [],
};

const ACTION_KEYS: Record<CrmAction | 'lost', MessageKey> = {
  contacted: 'crm.action.contacted',
  quoted: 'crm.action.quoted',
  lost: 'crm.action.lost',
  closed: 'crm.action.closed',
};

interface QuoteForm {
  currency: string;
  basePrice: string;
  additionalPrice: string;
  tax: string;
  notes: string;
}

const EMPTY_QUOTE: QuoteForm = { currency: 'USD', basePrice: '', additionalPrice: '0', tax: '0', notes: '' };

function CrmBoardSkeleton() {
  return (
    <>
      {CRM_STAGES.map((stage) => (
        <Skeleton key={stage} decorative className="crm-column crm-column--skeleton">
          <Skeleton decorative preset="text" count={2} className="crm-column-head crm-column-head--skeleton" />
          <Skeleton
            decorative
            preset="card"
            variant="compact"
            count={2}
            className="crm-cards crm-cards--skeleton"
          />
        </Skeleton>
      ))}
    </>
  );
}

/**
 * CRM sales pipeline: real leads laid out in the four stages of the Commerce state machine.
 * Cards can be dragged between allowed columns (or advanced with explicit buttons); each move
 * calls the matching transition endpoint and the board refreshes from the server, so an illegal
 * move is refused rather than shown as done. Reaching "Quoted" requires a real quotation.
 */
export function CrmPipelinePage() {
  const { t, formatNumber, formatDate } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [leads, setLeads] = useState<LeadDto[] | null>(null);
  const [vehicles, setVehicles] = useState<Map<string, VehicleCard>>(new Map());
  const [phase, setPhase] = useState<'loading' | 'ready' | 'denied' | 'failed'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [quotingLead, setQuotingLead] = useState<LeadDto | null>(null);
  const [quoteForm, setQuoteForm] = useState<QuoteForm>(EMPTY_QUOTE);

  const allowed = user ? adminHasRole(user.roles) : false;
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchVehicles({ pageSize: 60 }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setVehicles(new Map(page.items.map((card) => [card.id, card])));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    let cancelled = false;

    void (async () => {
      try {
        const list = await fetchLeads(controller.signal);
        if (cancelled) return;
        setLeads(list);
        setPhase('ready');
      } catch (error) {
        if (cancelled) return;
        setPhase(error instanceof ApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'failed');
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [allowed, reloadKey]);

  const byStage = useMemo(() => {
    const groups: Record<CrmStage, LeadDto[]> = { received: [], contacted: [], quoted: [], terminal: [] };
    for (const lead of leads ?? []) groups[stageOf(lead.status)].push(lead);
    return groups;
  }, [leads]);

  function vehicleLabel(lead: LeadDto): string {
    const card = vehicles.get(lead.vehicleId);
    if (!card) return lead.vehicleId;
    return vehicleTitle([card.brandName, card.modelName, card.trimName, card.modelYear ? String(card.modelYear) : null]);
  }

  async function runAction(lead: LeadDto, action: CrmAction | 'lost'): Promise<void> {
    if (action === 'quoted') {
      setErrorKey(null);
      setQuoteForm(EMPTY_QUOTE);
      setQuotingLead(lead);
      return;
    }

    setBusyLeadId(lead.id);
    setErrorKey(null);
    try {
      if (action === 'contacted') await markLeadContacted(lead.id);
      else if (action === 'closed') await markLeadClosed(lead.id);
      else await markLeadLost(lead.id, null);
      reload();
    } catch (error) {
      setErrorKey(error instanceof ApiError && error.status === 409 ? 'crm.error.conflict' : 'crm.error.generic');
    } finally {
      setBusyLeadId(null);
    }
  }

  async function submitQuotation(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!quotingLead) return;
    const card = vehicles.get(quotingLead.vehicleId);
    const base = Number(quoteForm.basePrice);
    if (!card) {
      setErrorKey('crm.quote.missingVehicle');
      return;
    }
    if (!Number.isFinite(base) || base <= 0) {
      setErrorKey('crm.quote.invalidPrice');
      return;
    }

    setBusyLeadId(quotingLead.id);
    setErrorKey(null);
    try {
      await createLeadQuotation(quotingLead.id, {
        brandName: card.brandName,
        modelName: card.modelName,
        modelYear: card.modelYear ?? null,
        trimName: card.trimName ?? '',
        currency: quoteForm.currency.trim() || 'USD',
        basePrice: base,
        additionalPrice: Number(quoteForm.additionalPrice) || 0,
        tax: Number(quoteForm.tax) || 0,
        priceVerifiedBy: user?.email ?? '',
        notes: quoteForm.notes,
      });
      setQuotingLead(null);
      reload();
    } catch (error) {
      setErrorKey(error instanceof ApiError && error.status === 409 ? 'crm.error.conflict' : 'crm.error.generic');
    } finally {
      setBusyLeadId(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, target: CrmStage): void {
    event.preventDefault();
    const leadId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    const lead = (leads ?? []).find((item) => item.id === leadId);
    if (!lead) return;
    const action = dropAction(target, lead.status);
    if (!action) {
      setErrorKey('crm.error.invalidMove');
      return;
    }
    void runAction(lead, action);
  }

  if (authLoading) {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page">
        <Skeleton label={t('crm.loading')} className="crm-page-skeleton">
          <Skeleton decorative preset="text" count={2} className="crm-heading-skeleton" />
          <Skeleton decorative className="crm-board">
            <CrmBoardSkeleton />
          </Skeleton>
        </Skeleton>
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page">
        <div className="state-box">
          <h2>{t('crm.title')}</h2>
          <p>{t('crm.loginRequired')}</p>
          <Link className="button button-primary" to="/login?returnTo=%2Fcrm">{t('auth.login.submit')}</Link>
        </div>
      </main>
    );
  }

  if (!allowed) {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page">
        <div className="state-box" role="alert">
          <h2>{t('crm.title')}</h2>
          <p>{t('crm.staffRequired')}</p>
          <Link className="button button-ghost" to="/catalog">{t('orders.track.browse')}</Link>
        </div>
      </main>
    );
  }

  if (phase === 'denied') {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page">
        <div className="state-box" role="alert">
          <h2>{t('crm.title')}</h2>
          <p>{t('crm.denied')}</p>
        </div>
      </main>
    );
  }

  if (phase === 'failed') {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page">
        <div className="state-box" role="alert">
          <p>{t('crm.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('crm.retry')}</button>
        </div>
      </main>
    );
  }

  if (phase === 'loading') {
    return (
      <main id="main-content" tabIndex={-1} className="shell crm-page" aria-labelledby="crm-title">
        <div className="section-heading">
          <div>
            <h2 id="crm-title">{t('crm.title')}</h2>
            <p>{t('crm.subtitle')}</p>
          </div>
          <span className="crm-hint">{t('crm.dragHint')}</span>
        </div>
        <Skeleton label={t('crm.loading')} className="crm-board">
          <CrmBoardSkeleton />
        </Skeleton>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="shell crm-page" aria-labelledby="crm-title">
      <div className="section-heading">
        <div>
          <h2 id="crm-title">{t('crm.title')}</h2>
          <p>{t('crm.subtitle')}</p>
        </div>
        <span className="crm-hint">{t('crm.dragHint')}</span>
      </div>

      {errorKey ? (
        <p className="crm-error" role="alert">{t(errorKey)}</p>
      ) : null}

      <div className="crm-board">
        {CRM_STAGES.map((stage) => {
          const column = byStage[stage];
          return (
            <div
              key={stage}
              className={`crm-column${draggingId ? ' is-droppable' : ''}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleDrop(event, stage)}
            >
              <header className="crm-column-head">
                <h3>{t(COLUMN_KEYS[stage])}</h3>
                <b>{formatNumber(column.length)}</b>
              </header>

              {column.length === 0 ? (
                <p className="crm-column-empty">{t('crm.empty')}</p>
              ) : (
                <ul className="crm-cards">
                  {column.map((lead) => {
                    const actions = CARD_ACTIONS[stage];
                    const kind = stageOf(lead.status) === 'terminal' ? terminalKind(lead.status) : null;
                    return (
                      <li
                        key={lead.id}
                        className={`crm-card${draggingId === lead.id ? ' is-dragging' : ''}`}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', lead.id);
                          event.dataTransfer.effectAllowed = 'move';
                          setDraggingId(lead.id);
                        }}
                        onDragEnd={() => setDraggingId(null)}
                      >
                        <div className="crm-card-top">
                          <strong>{lead.customerName}</strong>
                          {kind ? <span className={`crm-tag is-${kind}`}>{t(TERMINAL_KEYS[kind])}</span> : null}
                        </div>
                        <span className="crm-card-vehicle">{vehicleLabel(lead)}</span>
                        <span className="crm-card-contact" dir="ltr">{lead.customerPhone}</span>

                        {lead.followUpAt || lead.assignedTo || lead.lostReason ? (
                          <div className="crm-card-meta">
                            {lead.followUpAt ? (
                              <span>{t('crm.meta.followUp')}: {formatDate(lead.followUpAt)}</span>
                            ) : null}
                            {lead.assignedTo ? <span>{t('crm.meta.assigned')}: {lead.assignedTo}</span> : null}
                            {lead.lostReason ? <span>{t('crm.meta.lostReason')}: {lead.lostReason}</span> : null}
                          </div>
                        ) : null}

                        {actions.length > 0 ? (
                          <div className="crm-card-actions">
                            {actions.map((action) => (
                              <button
                                key={action}
                                type="button"
                                className="link-button"
                                disabled={busyLeadId === lead.id}
                                onClick={() => void runAction(lead, action)}
                              >
                                {t(ACTION_KEYS[action])}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <Dialog
        open={Boolean(quotingLead)}
        title={t('crm.quote.title')}
        description={
          quotingLead
            ? `${t('crm.quote.for')} ${quotingLead.customerName} — ${vehicleLabel(quotingLead)}`
            : undefined
        }
        state={errorKey ? 'error' : 'idle'}
        status={quotingLead && errorKey ? t(errorKey) : undefined}
        busy={Boolean(quotingLead && busyLeadId === quotingLead.id)}
        onClose={() => {
          if (quotingLead && busyLeadId === quotingLead.id) return;
          setQuotingLead(null);
        }}
      >
        {quotingLead ? (
          <form className="crm-quote-form" onSubmit={(event) => void submitQuotation(event)}>
            <div className="crm-quote-grid">
              <Input
                id="crm-quote-currency"
                label={t('crm.quote.currency')}
                value={quoteForm.currency}
                onChange={(event) => setQuoteForm({ ...quoteForm, currency: event.target.value })}
                required
              />
              <Input
                id="crm-quote-base-price"
                type="number"
                min="0"
                step="any"
                label={t('crm.quote.basePrice')}
                value={quoteForm.basePrice}
                onChange={(event) => setQuoteForm({ ...quoteForm, basePrice: event.target.value })}
                required
              />
              <Input
                id="crm-quote-additional"
                type="number"
                min="0"
                step="any"
                label={t('crm.quote.additional')}
                value={quoteForm.additionalPrice}
                onChange={(event) => setQuoteForm({ ...quoteForm, additionalPrice: event.target.value })}
              />
              <Input
                id="crm-quote-tax"
                type="number"
                min="0"
                step="any"
                label={t('crm.quote.tax')}
                value={quoteForm.tax}
                onChange={(event) => setQuoteForm({ ...quoteForm, tax: event.target.value })}
              />
            </div>
            <Textarea
              id="crm-quote-notes"
              label={t('crm.quote.notes')}
              fieldClassName="crm-quote-notes"
              rows={3}
              value={quoteForm.notes}
              onChange={(event) => setQuoteForm({ ...quoteForm, notes: event.target.value })}
            />

            <div className="crm-modal-actions">
              <button
                type="button"
                className="button button-ghost"
                disabled={busyLeadId === quotingLead.id}
                onClick={() => setQuotingLead(null)}
              >
                {t('crm.quote.cancel')}
              </button>
              <button type="submit" className="button button-primary" disabled={busyLeadId === quotingLead.id}>
                {t('crm.quote.submit')}
              </button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </main>
  );
}
