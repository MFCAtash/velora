import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicles, type VehicleCard } from '../api/catalog';
import { ApiError, api, createIdempotencyKey, type PaymentIntentDto } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Textarea } from './ui/Textarea';
import { MoneyText } from './ui/MoneyText';
import { useActionButton } from './ui/useActionButton';
import { StepProgress } from './ui/StepProgress';
import { StepUpDialog } from './ui/StepUpDialog';
import { TextPromptDialog } from './ui/TextPromptDialog';
import { UploadDropzone } from './ui/UploadDropzone';
import { FormErrorSummary } from '../forms/FormErrorSummary';
import { FormDraftBar } from '../forms/FormDraftBar';
import {
  PURCHASE_REQUEST_DRAFT_KEY,
  memoryDraftStore,
  sameDraftFields
} from '../forms/formDraft';
import {
  PURCHASE_REQUEST_EMPTY,
  PURCHASE_REQUEST_FIELDS,
  PURCHASE_REQUEST_FIELD_ORDER,
  PURCHASE_REQUEST_LABEL_KEYS,
  buildPurchaseRequestPayload,
  focusFirstErrorField,
  formErrorId,
  formFieldId,
  hasSensitiveSalesContent,
  parsePurchaseRequestProblem,
  validatePurchaseRequest,
  type FieldErrors,
  type PurchaseRequestField,
  type PurchaseRequestFormValues
} from '../forms/formValidation';
import { useFormDraft } from '../forms/useFormDraft';
import { createServerDraftTransport } from '../forms/serverDraftTransport';
import { clearSubmissionKey, stableIdempotencyKey, type SubmissionKeyRef } from '../forms/formSubmission';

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
const PURCHASE_FORM_ID = 'purchase-request';

export function SalesPage() {
  const { t, formatNumber, formatDateTime } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const purchaseAction = useActionButton();
  const [paymentIntents, setPaymentIntents] = useState<PaymentIntentDto[]>([]);
  const [paymentBusyId, setPaymentBusyId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const [vehicles, setVehicles] = useState<VehicleCard[]>([]);
  const [purchaseValues, setPurchaseValues] = useState<PurchaseRequestFormValues>(PURCHASE_REQUEST_EMPTY);
  const [purchaseErrors, setPurchaseErrors] = useState<FieldErrors>({});
  const [purchaseFormError, setPurchaseFormError] = useState<string | null>(null);
  const [requestSent, setRequestSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const purchaseKeyRef = useRef<SubmissionKeyRef['current']>(null);

  const restorePurchaseValues = useCallback(
    (next: PurchaseRequestFormValues): void => {
      setPurchaseValues(next);
      setPurchaseErrors({});
      setPurchaseFormError(null);
      purchaseAction.reset();
    },
    [purchaseAction]
  );

  // Purchase requests contain PII: never cookies or web storage. Signed-in users may use the
  // owner-scoped server draft (24h TTL, ETag/If-Match); guests stay in memory only.
  const purchaseDraftTransport = useMemo(
    () => createServerDraftTransport<PurchaseRequestFormValues>(api),
    []
  );
  const purchaseDraft = useFormDraft<PurchaseRequestFormValues>({
    draftKey: PURCHASE_REQUEST_DRAFT_KEY,
    owner: user?.userId ?? 'guest',
    fields: PURCHASE_REQUEST_FIELDS,
    values: purchaseValues,
    initialValues: PURCHASE_REQUEST_EMPTY,
    onRestore: restorePurchaseValues,
    store: memoryDraftStore,
    transport: user ? purchaseDraftTransport : undefined,
    enabled: Boolean(user),
    hasSensitiveContent: hasSensitiveSalesContent
  });
  const hasPurchaseDraftContent = !sameDraftFields(
    purchaseValues,
    PURCHASE_REQUEST_EMPTY,
    PURCHASE_REQUEST_FIELDS
  );

  function updatePurchaseField(field: PurchaseRequestField, value: string): void {
    setPurchaseValues((current) => ({ ...current, [field]: value }));
    setPurchaseFormError(null);
    setPurchaseErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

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
  const [financeError, setFinanceError] = useState<string | null>(null);

  // Phase B orders (saga-created after finance confirmation)
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orderTimeline, setOrderTimeline] = useState<{ orderId: string; items: OrderTimelineItemDto[] }>({
    orderId: '',
    items: []
  });
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryScheduledAt, setDeliveryScheduledAt] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [savedDelivery, setSavedDelivery] = useState<OrderDeliveryDto | null>(null);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // RBAC mirrors the server matrix: Support reads leads/orders but has no Quotation grant;
  // Finance confirms payments but has no Lead grant. A 403 on one panel must not blank the page.
  const roles = user?.roles ?? [];
  const canReadLeads = roles.some((role) => ['Admin', 'SalesAgent', 'SalesManager', 'Support'].includes(role));
  const canManageQuotations = roles.some((role) => ['Admin', 'SalesAgent', 'SalesManager'].includes(role));
  const canReadAllOrders = canReadLeads;
  const isFinance = roles.some((role) => ['Admin', 'Finance'].includes(role));
  const canManageOrders = canManageQuotations;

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
      // Each section loads independently: a 403 on an optional staff panel must not hide
      // the user's own quotations/orders.
      const tasks: Promise<void>[] = [
        api.get<QuotationDto[]>(`${salesBase}/me/quotations`).then((quotations) => {
          if (!cancelled) setMyQuotations(quotations);
        }),
      ];
      if (canReadLeads) {
        tasks.push(
          api.get<PurchaseRequestDto[]>(`${salesBase}/leads`).then((loadedLeads) => {
            if (!cancelled) setLeads(loadedLeads);
          })
        );
      }
      if (isFinance) {
        tasks.push(
          api.get<QuotationDto[]>(`${salesBase}/finance-quotations`).then((financeQuotations) => {
            if (!cancelled) setStaffQuotations(financeQuotations);
          })
        );
      }
      tasks.push(
        api.get<PaymentIntentDto[]>('/api/v1/commerce/payments/me/intents').then((loadedIntents) => {
          if (!cancelled) setPaymentIntents(loadedIntents);
        })
      );
      tasks.push(
        (canReadAllOrders
          ? api.get<OrderDto[]>(`${salesBase}/orders`)
          : api.get<OrderDto[]>(`${salesBase}/me/orders`)
        ).then((loadedOrders) => {
          if (!cancelled) setOrders(loadedOrders);
        })
      );
      const results = await Promise.allSettled(tasks);
      if (cancelled) return;
      const anyFailed = results.some((result) => result.status === 'rejected');
      setError(anyFailed ? t('sales.failed') : null);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey, canReadLeads, canReadAllOrders, isFinance]);

  async function submitPurchaseRequest(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (purchaseAction.locked) return;
    setError(null);
    const clientErrors = validatePurchaseRequest(purchaseValues);
    if (Object.keys(clientErrors).length > 0) {
      setPurchaseErrors(clientErrors);
      setPurchaseFormError(null);
      focusFirstErrorField(PURCHASE_FORM_ID, clientErrors, PURCHASE_REQUEST_FIELD_ORDER);
      return;
    }

    await purchaseAction.run(async () => {
      setPurchaseErrors({});
      setPurchaseFormError(null);
      setRequestSent(false);
      await purchaseDraft.flush();
      const payload = buildPurchaseRequestPayload(purchaseValues);
      const signature = JSON.stringify(payload);
      const idempotencyKey = stableIdempotencyKey(purchaseKeyRef, signature);
      try {
        await api.post(`${salesBase}/purchase-requests`, payload, undefined, { idempotencyKey });
        clearSubmissionKey(purchaseKeyRef);
        purchaseDraft.clear();
        setPurchaseValues(PURCHASE_REQUEST_EMPTY);
        setRequestSent(true);
        reload();
        return true;
      } catch (cause) {
        if (cause instanceof ApiError) {
          const parsed = parsePurchaseRequestProblem(cause.problem, purchaseValues);
          if (Object.keys(parsed.fieldErrors).length > 0) {
            setPurchaseErrors(parsed.fieldErrors);
            focusFirstErrorField(PURCHASE_FORM_ID, parsed.fieldErrors, PURCHASE_REQUEST_FIELD_ORDER);
          }
          if (parsed.formError) {
            setPurchaseFormError(t(parsed.formError));
          } else if (Object.keys(parsed.fieldErrors).length === 0) {
            setPurchaseFormError(
              cause.problem?.detail || cause.problem?.title || cause.message || t('sales.failed')
            );
          }
          return false;
        }
        setPurchaseFormError(t('sales.failed'));
        return false;
      }
    });
  }

  function requestFinanceConfirm(event: FormEvent): void {
    event.preventDefault();
    setError(null);
    setFinanceError(null);
    if (!financeQuotationId) {
      setError(t('sales.failed'));
      return;
    }
    setFinanceConfirmOpen(true);
  }

  async function confirmFinance(): Promise<void> {
    setFinanceBusy(true);
    setError(null);
    setFinanceError(null);

    try {
      let proofAssetId = financeProofAssetId || null;
      if (financeProofFile) {
        const formData = new FormData();
        formData.append('file', financeProofFile);
        const uploaded = await api.postForm<{ proofAssetId: string }>(`${salesBase}/finance-proof`, formData);
        proofAssetId = uploaded.proofAssetId;
        // Remember the uploaded asset so retrying the confirmation does not upload it again.
        setFinanceProofAssetId(proofAssetId);
        setFinanceProofFile(null);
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
      setFinanceConfirmOpen(false);
      reload();
    } catch {
      // Keep the dialog and the filled fields open so the operator can correct and retry.
      const message = t('sales.failed');
      setError(message);
      setFinanceError(message);
    } finally {
      setFinanceBusy(false);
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

  async function startPayment(quotationId: string, kind: 'Deposit' | 'Full'): Promise<void> {
    if (paymentBusyId) return;
    setPaymentBusyId(`${quotationId}:${kind}`);
    setPaymentError(null);
    try {
      const intent = await api.post<PaymentIntentDto>(
        '/api/v1/commerce/payments/intents',
        { quotationId, kind },
        undefined,
        { idempotencyKey: createIdempotencyKey() }
      );
      navigate(`/payments/${intent.id}`);
    } catch (cause) {
      const detail =
        cause instanceof ApiError ? cause.problem?.detail || cause.problem?.title : undefined;
      setPaymentError(detail || t('payments.createFailed'));
    } finally {
      setPaymentBusyId(null);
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
        if (!cancelled) setOrderTimeline({ orderId: selectedOrderId, items });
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
  // Keyed by order id so a previous order's timeline never flashes under the new selection.
  const visibleTimeline =
    selectedOrderId && orderTimeline.orderId === selectedOrderId ? orderTimeline.items : [];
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
          <form
            className="auth-form purchase-form"
            noValidate
            onSubmit={(event) => void submitPurchaseRequest(event)}
          >
            <h3>{t('sales.requestTitle')}</h3>
            <FormErrorSummary
              idPrefix={PURCHASE_FORM_ID}
              fieldErrors={purchaseErrors}
              order={PURCHASE_REQUEST_FIELD_ORDER}
              labels={PURCHASE_REQUEST_LABEL_KEYS}
              formError={purchaseFormError}
              className="purchase-form-summary"
            />
            <Select
              id={formFieldId(PURCHASE_FORM_ID, 'vehicleId')}
              label={t('sales.vehicle')}
              value={purchaseValues.vehicleId}
              required
              placeholder={t('garage.chooseVehicle')}
              options={vehicles.map((vehicle) => ({
                value: vehicle.id,
                label: `${vehicle.brandName} ${vehicle.modelName} ${vehicle.trimName ?? ''} (${vehicle.modelYear})`
              }))}
              error={purchaseErrors.vehicleId ? t(purchaseErrors.vehicleId) : undefined}
              errorId={formErrorId(PURCHASE_FORM_ID, 'vehicleId')}
              onChange={(event) => updatePurchaseField('vehicleId', event.target.value)}
            />
            <Input
              id={formFieldId(PURCHASE_FORM_ID, 'customerName')}
              type="text"
              label={t('sales.name')}
              value={purchaseValues.customerName}
              maxLength={120}
              required
              error={purchaseErrors.customerName ? t(purchaseErrors.customerName) : undefined}
              errorId={formErrorId(PURCHASE_FORM_ID, 'customerName')}
              onChange={(event) => updatePurchaseField('customerName', event.target.value)}
            />
            <Input
              id={formFieldId(PURCHASE_FORM_ID, 'customerEmail')}
              type="email"
              label={t('auth.email')}
              value={purchaseValues.customerEmail}
              maxLength={320}
              required
              error={purchaseErrors.customerEmail ? t(purchaseErrors.customerEmail) : undefined}
              errorId={formErrorId(PURCHASE_FORM_ID, 'customerEmail')}
              onChange={(event) => updatePurchaseField('customerEmail', event.target.value)}
            />
            <Input
              id={formFieldId(PURCHASE_FORM_ID, 'customerPhone')}
              type="tel"
              label={t('sales.phone')}
              value={purchaseValues.customerPhone}
              maxLength={32}
              required
              error={purchaseErrors.customerPhone ? t(purchaseErrors.customerPhone) : undefined}
              errorId={formErrorId(PURCHASE_FORM_ID, 'customerPhone')}
              onChange={(event) => updatePurchaseField('customerPhone', event.target.value)}
            />
            <Textarea
              id={formFieldId(PURCHASE_FORM_ID, 'note')}
              label={t('sales.note')}
              value={purchaseValues.note}
              maxLength={2000}
              error={purchaseErrors.note ? t(purchaseErrors.note) : undefined}
              errorId={formErrorId(PURCHASE_FORM_ID, 'note')}
              onChange={(event) => updatePurchaseField('note', event.target.value)}
            />
            <Button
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
            </Button>
            <FormDraftBar
              status={purchaseDraft.status}
              messageKey={purchaseDraft.messageKey}
              hintKey={user ? 'form.draft.serverHint' : 'form.draft.memoryHint'}
              canDiscard={hasPurchaseDraftContent}
              onDiscard={purchaseDraft.discard}
            />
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
                    {quotation.status === 'Accepted' && !quotation.financeConfirmedAt ? (
                      <>
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={paymentBusyId !== null}
                          onClick={() => void startPayment(quotation.id, 'Full')}
                        >
                          {t('payments.payFull')}
                        </button>
                        <button
                          type="button"
                          className="button"
                          disabled={paymentBusyId !== null}
                          onClick={() => void startPayment(quotation.id, 'Deposit')}
                        >
                          {t('payments.payDeposit')}
                        </button>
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
            {paymentError ? <p className="auth-error" role="alert">{paymentError}</p> : null}
            {paymentIntents.length > 0 ? (
              <div className="sales-payments">
                <h4>{t('payments.myPayments')}</h4>
                <ul className="saved-list">
                  {paymentIntents.map((intent) => (
                    <li key={intent.id}>
                      <strong>{intent.kind} — {intent.provider}</strong>
                      <span className="saved-params">
                        <MoneyText amount={intent.amount} currency={intent.currency} size="sm" /> · {intent.status}
                      </span>
                      <div className="garage-vehicle-actions">
                        <Link className="link-button" to={`/payments/${intent.id}`}>{t('payments.track')}</Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
                  <Input
                    id="order-delivery-city"
                    label={t('orders.deliveryCity')}
                    value={deliveryCity}
                    maxLength={120}
                    onChange={(event) => setDeliveryCity(event.target.value)}
                  />
                  <Input
                    id="order-delivery-address"
                    label={t('orders.deliveryAddress')}
                    value={deliveryAddress}
                    maxLength={500}
                    onChange={(event) => setDeliveryAddress(event.target.value)}
                  />
                  <Input
                    id="order-delivery-scheduled"
                    type="datetime-local"
                    label={t('orders.deliveryScheduledAt')}
                    value={deliveryScheduledAt}
                    onChange={(event) => setDeliveryScheduledAt(event.target.value)}
                  />
                  <Textarea
                    id="order-delivery-notes"
                    label={t('orders.deliveryNotes')}
                    value={deliveryNotes}
                    maxLength={1000}
                    onChange={(event) => setDeliveryNotes(event.target.value)}
                  />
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
              <Select
                id="finance-quotation"
                label={t('sales.quotation')}
                value={financeQuotationId}
                required
                options={[
                  { value: '', label: t('garage.chooseVehicle') },
                  ...staffQuotations
                    .filter((q) => !q.financeConfirmedAt && (q.status === 'Sent' || q.status === 'Accepted'))
                    .map((q) => ({
                      value: q.id,
                      label: `${q.reference} — ${q.snapshot.brandName} ${q.snapshot.modelName} — ${q.snapshot.currency} ${formatNumber(q.snapshot.total)}`
                    }))
                ]}
                onChange={(event) => {
                  const id = event.target.value;
                  setFinanceQuotationId(id);
                  const selected = staffQuotations.find((q) => q.id === id);
                  if (selected) {
                    setFinanceAmount(String(selected.snapshot.total));
                    setFinanceCurrency(selected.snapshot.currency || 'USD');
                  }
                }}
              />
              <Input
                id="finance-reference"
                label={t('sales.bankTransferReference')}
                value={financeReference}
                maxLength={200}
                required
                onChange={(event) => setFinanceReference(event.target.value)}
              />
              <Input
                id="finance-amount"
                type="number"
                min={0}
                step="0.01"
                label={t('sales.amount')}
                value={financeAmount}
                required
                onChange={(event) => setFinanceAmount(event.target.value)}
              />
              <Input
                id="finance-currency"
                label={t('sales.currency')}
                value={financeCurrency}
                maxLength={3}
                required
                onChange={(event) => setFinanceCurrency(event.target.value.toUpperCase())}
              />
              <Input
                id="finance-paid-at"
                type="datetime-local"
                label={t('sales.paidAt')}
                value={financePaidAt}
                required
                onChange={(event) => setFinancePaidAt(event.target.value)}
              />
              <Input
                id="finance-bank-name"
                label={t('sales.bankName')}
                value={financeBankName}
                maxLength={200}
                onChange={(event) => setFinanceBankName(event.target.value)}
              />
              <Input
                id="finance-sender-name"
                label={t('sales.senderName')}
                value={financeSenderName}
                maxLength={200}
                onChange={(event) => setFinanceSenderName(event.target.value)}
              />
              <UploadDropzone
                file={financeProofFile}
                onFile={setFinanceProofFile}
                label={t('upload.financeHint')}
              />
              <Input
                id="finance-proof-asset"
                label={t('sales.proofAssetId')}
                value={financeProofAssetId}
                maxLength={200}
                onChange={(event) => setFinanceProofAssetId(event.target.value)}
              />
              <Input
                id="finance-proof-url"
                type="url"
                label={t('sales.proofUrl')}
                value={financeProofUrl}
                maxLength={2048}
                placeholder="https://"
                onChange={(event) => setFinanceProofUrl(event.target.value)}
              />
              <Textarea
                id="finance-notes"
                label={t('sales.financeNotes')}
                value={financeNotes}
                maxLength={2000}
                onChange={(event) => setFinanceNotes(event.target.value)}
              />
              <button type="submit" className="button button-primary">{t('sales.confirmFinance')}</button>
            </form>
          </section>
        ) : null}

        {canReadLeads ? (
          <section className="sales-admin" aria-label={t('sales.admin')}>
            <h3>{t('sales.admin')}</h3>

            <a className="button" href={`${salesBase}/leads/export.csv`}>{t('sales.exportCsv')}</a>

            <div className="sales-grid">
              {canManageQuotations ? (
                <form className="auth-form" onSubmit={(event) => void submitQuotation(event)}>
                  <h4>{t('sales.createQuotation')}</h4>
                  <Select
                    id="quotation-lead"
                    label={t('sales.lead')}
                    value={quoteLeadId}
                    required
                    options={[
                      { value: '', label: t('garage.chooseVehicle') },
                      ...leads.map((lead) => ({
                        value: lead.id,
                        label: `${lead.customerName} — ${lead.vehicleId} — ${lead.status}`
                      }))
                    ]}
                    onChange={(event) => setQuoteLeadId(event.target.value)}
                  />
                  <Input
                    id="quotation-currency"
                    label={t('sales.currency')}
                    value={quoteCurrency}
                    maxLength={3}
                    required
                    onChange={(event) => setQuoteCurrency(event.target.value.toUpperCase())}
                  />
                  <Input
                    id="quotation-base-price"
                    type="number"
                    min={0}
                    step="0.01"
                    label={t('sales.basePrice')}
                    value={quoteBase}
                    required
                    onChange={(event) => setQuoteBase(event.target.value)}
                  />
                  <Input
                    id="quotation-additional-price"
                    type="number"
                    min={0}
                    step="0.01"
                    label={t('sales.additionalPrice')}
                    value={quoteAdditional}
                    onChange={(event) => setQuoteAdditional(event.target.value)}
                  />
                  <Input
                    id="quotation-tax"
                    type="number"
                    min={0}
                    step="0.01"
                    label={t('sales.tax')}
                    value={quoteTax}
                    onChange={(event) => setQuoteTax(event.target.value)}
                  />
                  <Input
                    id="quotation-trim"
                    label={t('sales.trim')}
                    value={quoteTrim}
                    maxLength={120}
                    onChange={(event) => setQuoteTrim(event.target.value)}
                  />
                  <Textarea
                    id="quotation-notes"
                    label={t('sales.notes')}
                    value={quoteNotes}
                    maxLength={2000}
                    onChange={(event) => setQuoteNotes(event.target.value)}
                  />
                  <button type="submit" className="button">{t('sales.createQuotation')}</button>
                </form>
              ) : null}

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
          if (!financeBusy) {
            setFinanceConfirmOpen(false);
            setFinanceError(null);
          }
        }}
        busy={financeBusy}
        error={financeError}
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
