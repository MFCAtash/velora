import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicles, type VehicleCard } from '../api/catalog';
import { api } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { GlowButton } from './ui/GlowButton';
import { MoneyText } from './ui/MoneyText';
import { useActionButton } from './ui/useActionButton';
import { StepProgress } from './ui/StepProgress';
import { StepUpDialog } from './ui/StepUpDialog';
import { TextPromptDialog } from './ui/TextPromptDialog';
import { UploadDropzone } from './ui/UploadDropzone';

export interface QuotationSnapshotDto {
  vehicleId: string;
  brandName: string;
  modelName: string;
  modelYear: number;
  trimName: string;
  currency: string;
  basePrice: number;
  additionalPrice: number;
  tax: number;
  total: number;
  priceVerifiedBy: string;
  priceVerifiedAt: string;
  notes: string;
}

export interface QuotationDto {
  id: string;
  purchaseRequestId: string;
  ownerUserId: string | null;
  reference: string;
  status: string;
  snapshot: QuotationSnapshotDto;
  contentSha256: string;
  createdAt: string;
  expiresAt: string;
  respondedAt: string | null;
  createdBy: string;
  respondedBy: string | null;
  financeConfirmedAt: string | null;
  financeConfirmedBy: string | null;
  financeConfirmedByUserId: string | null;
  bankTransferReference: string | null;
  financeConfirmedAmount: number | null;
  financeConfirmedCurrency: string | null;
  financeProofAssetId: string | null;
  financeProofUrl: string | null;
  financeBankName: string | null;
  financeSenderName: string | null;
  financePaidAt: string | null;
  financeNotes: string | null;
}

export interface PurchaseRequestDto {
  id: string;
  ownerUserId: string | null;
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  note: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  assignedTo: string | null;
  followUpAt: string | null;
  lostReason: string | null;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  quotationId: string;
  purchaseRequestId: string;
  ownerUserId: string | null;
  vehicleId: string;
  brandName: string;
  modelName: string;
  modelYear: number;
  trimName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  currency: string;
  totalAmount: number;
  quotationReference: string;
  bankTransferReference: string | null;
  status: string;
  sagaStep: string;
  vehicleReservedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTimelineItemDto {
  id: string;
  orderId: string;
  kind: string;
  fromStatus: string | null;
  toStatus: string | null;
  actor: string;
  note: string | null;
  createdAt: string;
}

export interface OrderDeliveryDto {
  id: string;
  orderId: string;
  city: string | null;
  address: string | null;
  scheduledAt: string | null;
  notes: string | null;
  updatedBy: string | null;
  updatedAt: string;
}

const salesBase = '/api/v1/commerce/sales';

export function SalesPage() {
  const { t, formatNumber, formatDateTime } = useI18n();
  const { user } = useAuth();
  const purchaseAction = useActionButton();

  const [vehicles, setVehicles] = useState<VehicleCard[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [note, setNote] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myQuotations, setMyQuotations] = useState<QuotationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Admin / CRM (staff only)
  const [leads, setLeads] = useState<PurchaseRequestDto[]>([]);
  const [quoteLeadId, setQuoteLeadId] = useState('');
  const [quoteCurrency, setQuoteCurrency] = useState('USD');
  const [quoteBase, setQuoteBase] = useState('');
  const [quoteAdditional, setQuoteAdditional] = useState('0');
  const [quoteTax, setQuoteTax] = useState('0');
  const [quoteTrim, setQuoteTrim] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [leadPrompt, setLeadPrompt] = useState<{
    leadId: string;
    kind: 'lost' | 'assign';
    initialValue: string;
  } | null>(null);

  // Finance confirmation (Finance/Admin + MFA server-side)
  const [staffQuotations, setStaffQuotations] = useState<QuotationDto[]>([]);
  const [financeQuotationId, setFinanceQuotationId] = useState('');
  const [financeReference, setFinanceReference] = useState('');
  const [financeAmount, setFinanceAmount] = useState('');
  const [financeCurrency, setFinanceCurrency] = useState('USD');
  const [financePaidAt, setFinancePaidAt] = useState('');
  const [financeProofAssetId, setFinanceProofAssetId] = useState('');
  const [financeProofUrl, setFinanceProofUrl] = useState('');
  const [financeBankName, setFinanceBankName] = useState('');
  const [financeSenderName, setFinanceSenderName] = useState('');
  const [financeNotes, setFinanceNotes] = useState('');
  const [financeProofFile, setFinanceProofFile] = useState<File | null>(null);
  const [financeConfirmOpen, setFinanceConfirmOpen] = useState(false);
  const [financeBusy, setFinanceBusy] = useState(false);

  // Phase B orders (saga-created after finance confirmation)
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orderTimeline, setOrderTimeline] = useState<OrderTimelineItemDto[]>([]);
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryScheduledAt, setDeliveryScheduledAt] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [savedDelivery, setSavedDelivery] = useState<OrderDeliveryDto | null>(null);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const isStaff = useMemo(() => {
    const roles = user?.roles ?? [];
    return roles.some((role) => ['Admin', 'SalesAgent', 'SalesManager', 'Finance', 'Support'].includes(role));
  }, [user]);

  const isFinance = useMemo(() => {
    const roles = user?.roles ?? [];
    return roles.some((role) => ['Admin', 'Finance'].includes(role));
  }, [user]);

  const canManageOrders = useMemo(() => {
    const roles = user?.roles ?? [];
    return roles.some((role) => ['Admin', 'SalesAgent', 'SalesManager'].includes(role));
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchVehicles({ pageSize: 60 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setVehicles(page.items);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    void (async () => {
      try {
        const quotations = await api.get<QuotationDto[]>(`${salesBase}/me/quotations`);
        if (cancelled) return;
        setMyQuotations(quotations);
        if (isStaff) {
          const loadedLeads = await api.get<PurchaseRequestDto[]>(`${salesBase}/leads`);
          if (!cancelled) setLeads(loadedLeads);
        }
        if (isFinance) {
          const financeQuotations = await api.get<QuotationDto[]>(`${salesBase}/finance-quotations`);
          if (!cancelled) setStaffQuotations(financeQuotations);
        }
        if (canManageOrders) {
          const loadedOrders = await api.get<OrderDto[]>(`${salesBase}/orders`);
          if (!cancelled) setOrders(loadedOrders);
        } else {
          const myOrders = await api.get<OrderDto[]>(`${salesBase}/me/orders`);
          if (!cancelled) setOrders(myOrders);
        }
        if (!cancelled) setError(null);
      } catch {
        if (!cancelled) setError(t('sales.failed'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey, isStaff, isFinance, canManageOrders]);

  async function submitPurchaseRequest(event: FormEvent): Promise<void> {
    event.preventDefault();
    await purchaseAction.run(async () => {
      setError(null);
      try {
        await api.post(`${salesBase}/purchase-requests`, {
          vehicleId,
          customerName,
          customerEmail,
          customerPhone,
          note: note || null,
        });
        setRequestSent(true);
        setNote('');
        reload();
        return true;
      } catch (cause) {
        setError(cause instanceof Error && cause.message ? cause.message : t('sales.failed'));
        return false;
      }
    });
  }

  function requestFinanceConfirm(event: FormEvent): void {
    event.preventDefault();
    setError(null);
    if (!financeQuotationId) {
      setError(t('sales.failed'));
      return;
    }
    setFinanceConfirmOpen(true);
  }

  async function confirmFinance(): Promise<void> {
    setFinanceBusy(true);
    setError(null);

    try {
      let proofAssetId = financeProofAssetId || null;
      if (financeProofFile) {
        const formData = new FormData();
        formData.append('file', financeProofFile);
        const uploaded = await api.postForm<{ proofAssetId: string }>(`${salesBase}/finance-proof`, formData);
        proofAssetId = uploaded.proofAssetId;
      }

      await api.post(`${salesBase}/quotations/${financeQuotationId}/confirm-finance`, {
        bankTransferReference: financeReference,
        amount: Number(financeAmount || '0'),
        currency: financeCurrency.toUpperCase(),
        paidAt: financePaidAt ? new Date(financePaidAt).toISOString() : new Date().toISOString(),
        proofAssetId,
        proofUrl: financeProofUrl || null,
        bankName: financeBankName || null,
        senderName: financeSenderName || null,
        notes: financeNotes || null,
      });

      setFinanceReference('');
      setFinanceAmount('');
      setFinancePaidAt('');
      setFinanceProofAssetId('');
      setFinanceProofUrl('');
      setFinanceBankName('');
      setFinanceSenderName('');
      setFinanceNotes('');
      setFinanceProofFile(null);
      setFinanceQuotationId('');
      reload();
    } catch {
      setError(t('sales.failed'));
    } finally {
      setFinanceBusy(false);
      setFinanceConfirmOpen(false);
    }
  }

  async function leadAction(id: string, action: 'contacted' | 'lost' | 'closed' | 'assign' | 'follow-up', body?: unknown): Promise<void> {
    try {
      await api.post(`${salesBase}/leads/${id}/${action}`, body ?? {});
      reload();
    } catch {
      setError(t('sales.failed'));
    }
  }

  function confirmLeadPrompt(value: string): void {
    if (!leadPrompt) return;
    const { leadId, kind } = leadPrompt;
    setLeadPrompt(null);
    if (kind === 'lost') {
      void leadAction(leadId, 'lost', { reason: value || null });
    } else if (value) {
      void leadAction(leadId, 'assign', { assignedTo: value });
    }
  }

  async function respond(id: string, action: 'accept' | 'reject'): Promise<void> {
    try {
      await api.post(`${salesBase}/quotations/${id}/${action}`, {});
      reload();
    } catch {
      setError(t('sales.failed'));
    }
  }

  useEffect(() => {
    if (!selectedOrderId) {
      return;
    }

    let cancelled = false;
    void api
      .get<OrderTimelineItemDto[]>(`${salesBase}/orders/${selectedOrderId}/timeline`)
      .then((items) => {
        if (!cancelled) setOrderTimeline(items);
      })
      .catch(() => {
        if (!cancelled) setError(t('sales.failed'));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrderId, reloadKey]);

  async function transitionOrder(id: string, toStatus: string): Promise<void> {
    try {
      await api.post(`${salesBase}/orders/${id}/transitions`, { toStatus, note: null });
      reload();
    } catch {
      setError(t('sales.failed'));
    }
  }

  async function submitDelivery(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!selectedOrderId) return;

    try {
      const saved = await api.put<OrderDeliveryDto>(`${salesBase}/orders/${selectedOrderId}/delivery`, {
        city: deliveryCity || null,
        address: deliveryAddress || null,
        scheduledAt: deliveryScheduledAt ? new Date(deliveryScheduledAt).toISOString() : null,
        notes: deliveryNotes || null,
      });
      setSavedDelivery(saved);
      reload();
    } catch {
      setError(t('sales.failed'));
    }
  }

  function orderStatusLabel(status: string): string {
    switch (status) {
      case 'Preparation':
        return t('orders.status.preparation');
      case 'Logistics':
        return t('orders.status.logistics');
      case 'Delivered':
        return t('orders.status.delivered');
      case 'Completed':
        return t('orders.status.completed');
      case 'Cancelled':
        return t('orders.status.cancelled');
      case 'Refunded':
        return t('orders.status.refunded');
      default:
        return t('orders.status.confirmed');
    }
  }

  const selectedOrder = orders.find((order) => order.id === selectedOrderId) ?? null;
  const financeQuotation = staffQuotations.find((quotation) => quotation.id === financeQuotationId) ?? null;
  const visibleTimeline = selectedOrderId ? orderTimeline : [];
  const purchaseStep = orders.length > 0 ? 3 : myQuotations.length > 0 ? 2 : 1;
  const nextOrderStatuses: Record<string, string[]> = {
    Confirmed: ['Preparation', 'Cancelled'],
    Preparation: ['Logistics', 'Cancelled'],
    Logistics: ['Delivered', 'Cancelled'],
    Delivered: ['Completed', 'Refunded'],
    Completed: ['Refunded'],
  };

  async function submitQuotation(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);

    try {
      await api.post(`${salesBase}/leads/${quoteLeadId}/quotations`, {
        trimName: quoteTrim,
        currency: quoteCurrency,
        basePrice: Number(quoteBase || '0'),
        additionalPrice: Number(quoteAdditional || '0'),
        tax: Number(quoteTax || '0'),
        priceVerifiedBy: user?.email ?? 'staff', // server overrides with the authenticated caller
        notes: quoteNotes,
      });
      setQuoteBase('');
      setQuoteAdditional('0');
      setQuoteTax('0');
      setQuoteLeadId('');
      setQuoteNotes('');
      reload();
    } catch {
      setError(t('sales.failed'));
    }
  }

  if (!user) {
    return (
      <>
        <main id="main-content" tabIndex={-1} className="catalog shell sales-page">
          <div className="state-box">
            <h2>{t('sales.title')}</h2>
            <p>{t('sales.loginRequired')}</p>
            <Link className="button button-primary" to="/login?returnTo=%2Fsales">{t('auth.login.submit')}</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="catalog shell sales-page" aria-labelledby="sales-title">
        <div className="section-heading">
          <div>
            <h2 id="sales-title">{t('sales.title')}</h2>
            <p>{t('sales.subtitle')}</p>
          </div>
        </div>

        <StepProgress
          className="sales-progress"
          label={t('sales.progress')}
          steps={[
            t('header.nav.cart'),
            t('sales.requestTitle'),
            t('sales.myQuotations'),
            t('orders.title')
          ]}
          current={purchaseStep}
        />

        {error ? <p className="auth-error" role="alert">{error}</p> : null}

        <div className="sales-grid">
          <form className="auth-form" onSubmit={(event) => void submitPurchaseRequest(event)}>
            <h3>{t('sales.requestTitle')}</h3>
            <label><span>{t('sales.vehicle')}</span>
              <select value={vehicleId} required onChange={(event) => setVehicleId(event.target.value)}>
                <option value="">{t('garage.chooseVehicle')}</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.brandName} {vehicle.modelName} {vehicle.trimName ?? ''} ({vehicle.modelYear})
                  </option>
                ))}
              </select>
            </label>
            <label><span>{t('sales.name')}</span><input type="text" value={customerName} maxLength={120} required onChange={(event) => setCustomerName(event.target.value)} /></label>
            <label><span>{t('auth.email')}</span><input type="email" value={customerEmail} maxLength={320} required onChange={(event) => setCustomerEmail(event.target.value)} /></label>
            <label><span>{t('sales.phone')}</span><input type="tel" value={customerPhone} maxLength={32} required onChange={(event) => setCustomerPhone(event.target.value)} /></label>
            <label><span>{t('sales.note')}</span><textarea value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} /></label>
            <GlowButton
              type="submit"
              appearance="classic"
              status={purchaseAction.status}
              labels={{
                loading: t('button.sales.loading'),
                success: t('button.sales.success'),
                error: t('button.sales.error')
              }}
              suppressErrorAnnouncement
            >
              {t('sales.requestCta')}
            </GlowButton>
            {requestSent ? <p className="auth-success" role="status">{t('sales.requestSent')}</p> : null}
          </form>

          <section className="sales-quotations" aria-label={t('sales.myQuotations')}>
            <h3>{t('sales.myQuotations')}</h3>
            {loading ? <p className="muted-note">{t('garage.loading')}</p> : null}
            {!loading && myQuotations.length === 0 ? <p className="muted-note">{t('sales.quotationsEmpty')}</p> : null}
            <ul className="saved-list">
              {myQuotations.map((quotation) => (
                <li key={quotation.id}>
                  <strong>{quotation.snapshot.brandName} {quotation.snapshot.modelName} — {quotation.reference}</strong>
                  <span className="saved-params">
                    <MoneyText amount={quotation.snapshot.total} currency={quotation.snapshot.currency} size="sm" /> · {quotation.status} · {formatDateTime(quotation.expiresAt)}
                  </span>
                  <span className="saved-params">SHA-256: {quotation.contentSha256}</span>
                  {quotation.financeConfirmedAt ? (
                    <span className="saved-params">
                      {t('sales.financeConfirmed')} · {formatDateTime(quotation.financeConfirmedAt)} · {quotation.bankTransferReference ?? ''}
                    </span>
                  ) : null}
                  <div className="garage-vehicle-actions">
                    {quotation.status === 'Sent' ? (
                      <>
                        <button type="button" className="button" onClick={() => void respond(quotation.id, 'accept')}>{t('sales.accept')}</button>
                        <button type="button" className="link-button danger-link" onClick={() => void respond(quotation.id, 'reject')}>{t('sales.reject')}</button>
                      </>
                    ) : null}
                    <a className="link-button" href={`${salesBase}/quotations/${quotation.id}/document.html`} target="_blank" rel="noreferrer">
                      {t('sales.openDocument')}
                    </a>
                    <a className="link-button" href={`${salesBase}/quotations/${quotation.id}/document.pdf`} target="_blank" rel="noreferrer" aria-label={t('sales.openPdf')}>
                      {t('sales.openPdf')}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="sales-admin" aria-label={t('orders.title')}>
          <h3>{t('orders.title')}</h3>
          {orders.length === 0 ? <p className="muted-note">{t('orders.empty')}</p> : null}
          <ul className="saved-list">
            {orders.map((order) => (
              <li key={order.id}>
                <strong>{order.orderNumber} — {order.brandName} {order.modelName} {order.trimName}</strong>
                <span className="saved-params">
                  {t('orders.customer')}: {order.customerName} · <MoneyText amount={order.totalAmount} currency={order.currency} size="sm" /> · {orderStatusLabel(order.status)}
                  {order.sagaStep === 'Reserved' ? ` · ${t('orders.sagaReserved')}` : null}
                </span>
                <span className="saved-params">{order.quotationReference} · {formatDateTime(order.createdAt)}</span>
                <div className="garage-vehicle-actions">
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setSelectedOrderId(order.id);
                      setSavedDelivery(null);
                    }}
                  >
                    {t('orders.viewTimeline')}
                  </button>
                  {canManageOrders
                    ? (nextOrderStatuses[order.status] ?? []).map((next) => (
                        <button key={next} type="button" className="button" onClick={() => void transitionOrder(order.id, next)}>
                          {orderStatusLabel(next)}
                        </button>
                      ))
                    : null}
                </div>
              </li>
            ))}
          </ul>

          {selectedOrder ? (
            <>
              <h4>{t('orders.timeline')} — {selectedOrder.orderNumber}</h4>
              {visibleTimeline.length === 0 ? <p className="muted-note">{t('orders.timelineEmpty')}</p> : null}
              <ul className="saved-list">
                {visibleTimeline.map((item) => (
                  <li key={item.id}>
                    <strong>{item.kind}</strong>
                    <span className="saved-params">
                      {item.fromStatus && item.toStatus ? `${orderStatusLabel(item.fromStatus)} → ${orderStatusLabel(item.toStatus)} · ` : ''}
                      {item.actor} · {formatDateTime(item.createdAt)}
                    </span>
                    {item.note ? <span className="saved-params">{item.note}</span> : null}
                  </li>
                ))}
              </ul>

              {canManageOrders ? (
                <form className="auth-form" onSubmit={(event) => void submitDelivery(event)}>
                  <h4>{t('orders.delivery')}</h4>
                  <label><span>{t('orders.deliveryCity')}</span><input value={deliveryCity} maxLength={120} onChange={(event) => setDeliveryCity(event.target.value)} /></label>
                  <label><span>{t('orders.deliveryAddress')}</span><input value={deliveryAddress} maxLength={500} onChange={(event) => setDeliveryAddress(event.target.value)} /></label>
                  <label><span>{t('orders.deliveryScheduledAt')}</span><input type="datetime-local" value={deliveryScheduledAt} onChange={(event) => setDeliveryScheduledAt(event.target.value)} /></label>
                  <label><span>{t('orders.deliveryNotes')}</span><textarea value={deliveryNotes} maxLength={1000} onChange={(event) => setDeliveryNotes(event.target.value)} /></label>
                  <button type="submit" className="button button-primary">{t('orders.saveDelivery')}</button>
                  {savedDelivery ? (
                    <p className="auth-success" role="status">
                      {t('orders.savedDelivery')} {savedDelivery.city ?? ''} {savedDelivery.scheduledAt ? `· ${formatDateTime(savedDelivery.scheduledAt)}` : ''}
                    </p>
                  ) : null}
                </form>
              ) : null}
            </>
          ) : null}
        </section>

        {isFinance ? (
          <section className="sales-admin" aria-label={t('sales.finance')}>
            <h3>{t('sales.finance')}</h3>
            <a className="button" href={`${salesBase}/leads/finance-export.csv`}>{t('sales.exportFinanceCsv')}</a>

            <form className="auth-form" onSubmit={requestFinanceConfirm}>
              <h4>{t('sales.confirmFinance')}</h4>
              <label><span>{t('sales.quotation')}</span>
                <select
                  value={financeQuotationId}
                  required
                  onChange={(event) => {
                    const id = event.target.value;
                    setFinanceQuotationId(id);
                    const selected = staffQuotations.find((q) => q.id === id);
                    if (selected) {
                      setFinanceAmount(String(selected.snapshot.total));
                      setFinanceCurrency(selected.snapshot.currency || 'USD');
                    }
                  }}
                >
                  <option value="">{t('garage.chooseVehicle')}</option>
                  {staffQuotations.filter((q) => !q.financeConfirmedAt && (q.status === 'Sent' || q.status === 'Accepted')).map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.reference} — {q.snapshot.brandName} {q.snapshot.modelName} — {q.snapshot.currency} {formatNumber(q.snapshot.total)}
                    </option>
                  ))}
                </select>
              </label>
              <label><span>{t('sales.bankTransferReference')}</span><input value={financeReference} maxLength={200} required onChange={(event) => setFinanceReference(event.target.value)} /></label>
              <label><span>{t('sales.amount')}</span><input type="number" min={0} step="0.01" value={financeAmount} required onChange={(event) => setFinanceAmount(event.target.value)} /></label>
              <label><span>{t('sales.currency')}</span><input value={financeCurrency} maxLength={3} required onChange={(event) => setFinanceCurrency(event.target.value.toUpperCase())} /></label>
              <label><span>{t('sales.paidAt')}</span><input type="datetime-local" value={financePaidAt} required onChange={(event) => setFinancePaidAt(event.target.value)} /></label>
              <label><span>{t('sales.bankName')}</span><input value={financeBankName} maxLength={200} onChange={(event) => setFinanceBankName(event.target.value)} /></label>
              <label><span>{t('sales.senderName')}</span><input value={financeSenderName} maxLength={200} onChange={(event) => setFinanceSenderName(event.target.value)} /></label>
              <UploadDropzone
                file={financeProofFile}
                onFile={setFinanceProofFile}
                label={t('upload.financeHint')}
              />
              <label><span>{t('sales.proofAssetId')}</span><input value={financeProofAssetId} maxLength={200} onChange={(event) => setFinanceProofAssetId(event.target.value)} /></label>
              <label><span>{t('sales.proofUrl')}</span><input type="url" value={financeProofUrl} maxLength={2048} placeholder="https://" onChange={(event) => setFinanceProofUrl(event.target.value)} /></label>
              <label><span>{t('sales.financeNotes')}</span><textarea value={financeNotes} maxLength={2000} onChange={(event) => setFinanceNotes(event.target.value)} /></label>
              <button type="submit" className="button button-primary">{t('sales.confirmFinance')}</button>
            </form>
          </section>
        ) : null}

        {isStaff ? (
          <section className="sales-admin" aria-label={t('sales.admin')}>
            <h3>{t('sales.admin')}</h3>

            <a className="button" href={`${salesBase}/leads/export.csv`}>{t('sales.exportCsv')}</a>

            <div className="sales-grid">
              <form className="auth-form" onSubmit={(event) => void submitQuotation(event)}>
                <h4>{t('sales.createQuotation')}</h4>
                <label><span>{t('sales.lead')}</span>
                  <select value={quoteLeadId} required onChange={(event) => setQuoteLeadId(event.target.value)}>
                    <option value="">{t('garage.chooseVehicle')}</option>
                    {leads.map((lead) => (
                      <option key={lead.id} value={lead.id}>{lead.customerName} — {lead.vehicleId} — {lead.status}</option>
                    ))}
                  </select>
                </label>
                <label><span>{t('sales.currency')}</span><input value={quoteCurrency} maxLength={3} required onChange={(event) => setQuoteCurrency(event.target.value.toUpperCase())} /></label>
                <label><span>{t('sales.basePrice')}</span><input type="number" min={0} step="0.01" value={quoteBase} required onChange={(event) => setQuoteBase(event.target.value)} /></label>
                <label><span>{t('sales.additionalPrice')}</span><input type="number" min={0} step="0.01" value={quoteAdditional} onChange={(event) => setQuoteAdditional(event.target.value)} /></label>
                <label><span>{t('sales.tax')}</span><input type="number" min={0} step="0.01" value={quoteTax} onChange={(event) => setQuoteTax(event.target.value)} /></label>
                <label><span>{t('sales.trim')}</span><input value={quoteTrim} maxLength={120} onChange={(event) => setQuoteTrim(event.target.value)} /></label>
                <label><span>{t('sales.notes')}</span><textarea value={quoteNotes} maxLength={2000} onChange={(event) => setQuoteNotes(event.target.value)} /></label>
                <button type="submit" className="button">{t('sales.createQuotation')}</button>
              </form>

              <ul className="saved-list">
                {leads.map((lead) => (
                  <li key={lead.id}>
                    <strong>{lead.customerName}</strong>
                    <span className="saved-params">{lead.customerEmail} · {lead.customerPhone}</span>
                    <span className="saved-params">{lead.vehicleId} · {lead.status}</span>
                    {lead.assignedTo ? <span className="saved-params">{t('sales.assignedTo')}: {lead.assignedTo}</span> : null}
                    {lead.followUpAt ? <span className="saved-params">{t('sales.followUpAt')}: {formatDateTime(lead.followUpAt)}</span> : null}
                    {lead.lostReason ? <span className="saved-params">{t('sales.lostReason')}: {lead.lostReason}</span> : null}
                    <div className="garage-vehicle-actions">
                      <button type="button" className="link-button" onClick={() => void leadAction(lead.id, 'contacted')}>{t('sales.markContacted')}</button>
                      <button type="button" className="link-button" onClick={() => setLeadPrompt({ leadId: lead.id, kind: 'lost', initialValue: lead.lostReason ?? '' })}>{t('sales.markLost')}</button>
                      <button type="button" className="link-button" onClick={() => void leadAction(lead.id, 'closed')}>{t('sales.markClosed')}</button>
                      <button type="button" className="link-button" onClick={() => setLeadPrompt({ leadId: lead.id, kind: 'assign', initialValue: lead.assignedTo ?? '' })}>{t('sales.assign')}</button>
                      <button type="button" className="link-button" onClick={() => void leadAction(lead.id, 'follow-up', { followUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() })}>{t('sales.scheduleFollowUp')}</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
      </main>

      <StepUpDialog
        open={financeConfirmOpen}
        title={t('sales.confirmFinanceTitle')}
        description={t('sales.confirmFinanceBody')}
        detail={t('sales.confirmFinanceDetail', {
          reference: financeQuotation?.reference ?? '—',
          amount: financeAmount || '—',
          currency: financeCurrency || '—'
        })}
        confirmLabel={t('sales.confirmFinance')}
        onConfirm={() => void confirmFinance()}
        onCancel={() => {
          if (!financeBusy) setFinanceConfirmOpen(false);
        }}
        busy={financeBusy}
      />

      {leadPrompt ? (
        <TextPromptDialog
          key={`${leadPrompt.leadId}-${leadPrompt.kind}`}
          open
          title={leadPrompt.kind === 'assign' ? t('sales.assignPromptTitle') : t('sales.lostPromptTitle')}
          label={leadPrompt.kind === 'assign' ? t('sales.assignedTo') : t('sales.lostReason')}
          confirmLabel={leadPrompt.kind === 'assign' ? t('sales.assign') : t('sales.markLost')}
          initialValue={leadPrompt.initialValue}
          required={leadPrompt.kind === 'assign'}
          onConfirm={confirmLeadPrompt}
          onCancel={() => setLeadPrompt(null)}
        />
      ) : null}
    </>
  );
}
