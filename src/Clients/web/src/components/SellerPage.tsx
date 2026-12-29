import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import {
  ApiError,
  api,
  createIdempotencyKey,
  type SellerPhotoSlot,
  type SellerSubmissionDto,
  type SellerSubmissionSummaryDto,
} from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { detectSmartPaste } from '../search/smartPaste';
import { FormDraftBar } from '../forms/FormDraftBar';
import { FormErrorSummary } from '../forms/FormErrorSummary';
import { memoryDraftStore, sameDraftFields } from '../forms/formDraft';
import {
  focusFirstErrorField,
  formErrorId,
  formFieldId,
  type FieldErrors,
} from '../forms/formValidation';
import { clearSubmissionKey, stableIdempotencyKey, type SubmissionKeyRef } from '../forms/formSubmission';
import { createServerDraftTransport } from '../forms/serverDraftTransport';
import { useFormDraft } from '../forms/useFormDraft';
import {
  SELLER_DEFAULT_CURRENCY,
  SELLER_DRAFT_KEY,
  SELLER_EMPTY,
  SELLER_FIELD_ORDER,
  SELLER_FORM_FIELDS,
  SELLER_FORM_ID,
  SELLER_LABEL_KEYS,
  SELLER_MAX_DESCRIPTION,
  SELLER_MAX_MILEAGE,
  SELLER_MAX_PHOTOS,
  SELLER_MAX_PRICE,
  SELLER_MIN_YEAR,
  SELLER_PHOTO_SLOTS,
  SELLER_SLOT_LABEL_KEYS,
  SELLER_VEHICLE_FIELDS,
  buildSellerPayload,
  hasSensitiveSellerContent,
  parseSellerProblem,
  sellerActionError,
  sellerCompleteness,
  validateSellerStep,
  validateSellerValues,
  type SellerFormValues,
  type SellerStagedPhoto,
} from '../seller/sellerForm';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { MoneyText } from './ui/MoneyText';
import { Select } from './ui/Select';
import { StepProgress } from './ui/StepProgress';
import { Textarea } from './ui/Textarea';
import { UploadDropzone } from './ui/UploadDropzone';
import { useActionButton } from './ui/useActionButton';

const SELLER_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
const SELLER_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const WITHDRAWABLE_STATUSES = new Set(['Submitted', 'InReview', 'ChangesRequested']);

const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  Draft: 'seller.mine.status.Draft',
  Submitted: 'seller.mine.status.Submitted',
  InReview: 'seller.mine.status.InReview',
  ChangesRequested: 'seller.mine.status.ChangesRequested',
  Approved: 'seller.mine.status.Approved',
  Rejected: 'seller.mine.status.Rejected',
  Withdrawn: 'seller.mine.status.Withdrawn',
};

function statusPillClass(status: string): string {
  if (status === 'Approved') return 'is-ok';
  if (status === 'Submitted' || status === 'InReview' || status === 'ChangesRequested') return 'is-ref';
  return 'is-off';
}

function nextPhotoSlot(photos: readonly SellerStagedPhoto[]): SellerPhotoSlot {
  for (const slot of SELLER_PHOTO_SLOTS) {
    if (!photos.some((photo) => photo.slot === slot)) return slot;
  }
  return 'other';
}

function slotLabel(slot: string): MessageKey {
  return SELLER_SLOT_LABEL_KEYS[
    (SELLER_PHOTO_SLOTS as readonly string[]).includes(slot)
      ? (slot as SellerPhotoSlot)
      : 'other'
  ];
}

/**
 * Seller listing assistant (I-20). A step-by-step form with explicit smart paste,
 * transient photo staging, completeness suggestions, a live card preview and
 * submission into the staff review queue. Approval is a review outcome only and
 * never creates a public listing (ADR-006).
 */
export function SellerPage() {
  const { t, formatNumber, formatDateTime } = useI18n();
  const { user } = useAuth();
  const submitAction = useActionButton();

  const [values, setValues] = useState<SellerFormValues>(SELLER_EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState<SellerSubmissionDto | null>(null);

  const [pasteText, setPasteText] = useState('');
  const [pasteMessage, setPasteMessage] = useState<MessageKey | null>(null);

  const [photos, setPhotos] = useState<SellerStagedPhoto[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<{ kind: 'status' | 'alert'; key: MessageKey } | null>(
    null
  );
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const previewUrlRef = useRef<Map<string, string>>(new Map());
  const submitKeyRef = useRef<SubmissionKeyRef['current']>(null);

  const [mine, setMine] = useState<SellerSubmissionSummaryDto[]>([]);
  const [mineState, setMineState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [mineOwner, setMineOwner] = useState<string | null>(null);
  const [mineReload, setMineReload] = useState(0);
  const [mineMessage, setMineMessage] = useState<{ kind: 'status' | 'alert'; key: MessageKey } | null>(
    null
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ submission: SellerSubmissionDto; etag: string } | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [detailState, setDetailState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [detailReload, setDetailReload] = useState(0);
  const [withdrawing, setWithdrawing] = useState(false);

  const restoreValues = useCallback(
    (next: SellerFormValues): void => {
      setValues(next);
      setErrors({});
      setFormError(null);
      submitAction.reset();
    },
    [submitAction]
  );

  const draftTransport = useMemo(() => createServerDraftTransport<SellerFormValues>(api), []);
  const draft = useFormDraft<SellerFormValues>({
    draftKey: SELLER_DRAFT_KEY,
    owner: user?.userId ?? 'guest',
    fields: SELLER_FORM_FIELDS,
    values,
    initialValues: SELLER_EMPTY,
    onRestore: restoreValues,
    store: memoryDraftStore,
    transport: user ? draftTransport : undefined,
    enabled: true,
    hasSensitiveContent: hasSensitiveSellerContent,
  });
  const hasDraftContent = !sameDraftFields(values, SELLER_EMPTY, SELLER_FORM_FIELDS);

  useEffect(
    () => () => {
      for (const url of previewUrlRef.current.values()) URL.revokeObjectURL(url);
      previewUrlRef.current.clear();
    },
    []
  );

  const reloadMine = useCallback(() => {
    setMineState('loading');
    setMineReload((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const ownerId = user.userId;
    let cancelled = false;
    void (async () => {
      try {
        const page = await api.listMySellerSubmissions({ page: 1, pageSize: 20 });
        if (cancelled) return;
        setMine(page.items);
        setMineOwner(ownerId);
        setMineState('ready');
      } catch {
        if (cancelled) return;
        setMine([]);
        setMineOwner(ownerId);
        setMineState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, mineReload]);

  useEffect(() => {
    if (!selectedId || !user) return undefined;
    const ownerId = user.userId;
    const key = `${ownerId}:${selectedId}`;
    let cancelled = false;
    void (async () => {
      try {
        const response = await api.getSellerSubmission(selectedId);
        if (cancelled) return;
        setDetail({ submission: response.data, etag: response.headers.get('ETag') ?? '' });
        setDetailKey(key);
        setDetailState('ready');
      } catch (error) {
        if (cancelled) return;
        const failure = sellerActionError(error);
        setDetail(null);
        setDetailKey(null);
        setDetailState('error');
        setMineMessage({ kind: 'alert', key: failure.key });
        if (failure.notFound) {
          setSelectedId(null);
          setDetailState('idle');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, detailReload, user]);

  function updateField(field: keyof SellerFormValues, value: string): void {
    setValues((current) => ({ ...current, [field]: value }));
    setFormError(null);
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function applySmartPaste(): void {
    const detected = detectSmartPaste(pasteText);
    if (!detected) {
      setPasteMessage('seller.smartPaste.none');
      return;
    }
    setErrors({});
    setFormError(null);
    if (detected.kind === 'vin') {
      setValues((current) => ({ ...current, vin: detected.vin }));
      setPasteMessage(
        detected.valid
          ? detected.checksum === 'warn'
            ? 'seller.smartPaste.vinWarn'
            : 'seller.smartPaste.vinApplied'
          : 'seller.smartPaste.vinWarn'
      );
      return;
    }
    if (detected.none) {
      setPasteMessage('seller.smartPaste.none');
      return;
    }
    setValues((current) => ({
      ...current,
      make: detected.brand ?? current.make,
      model: detected.model ?? current.model,
      year: detected.year != null ? String(detected.year) : current.year,
      mileageKm: detected.mileageKm != null ? String(detected.mileageKm) : current.mileageKm,
      fuelType: detected.fuel ?? current.fuelType,
    }));
    setPasteMessage('seller.smartPaste.specsApplied');
  }

  function clearPhotos(): void {
    for (const url of previewUrlRef.current.values()) URL.revokeObjectURL(url);
    previewUrlRef.current.clear();
    setPhotos([]);
    setPreviewUrls({});
    setPendingFile(null);
  }

  async function handlePhotoFile(file: File | null): Promise<void> {
    if (!file) return;
    if (!user) {
      setPhotoMessage({ kind: 'alert', key: 'seller.photos.guestHint' });
      return;
    }
    if (photos.length >= SELLER_MAX_PHOTOS) {
      setPhotoMessage({ kind: 'alert', key: 'seller.error.photosMaximum' });
      return;
    }
    setPendingFile(file);
    setUploading(true);
    setPhotoMessage(null);
    try {
      const uploaded = await api.uploadSellerPhoto(file);
      const url = URL.createObjectURL(file);
      previewUrlRef.current.set(uploaded.id, url);
      setPreviewUrls(Object.fromEntries(previewUrlRef.current));
      setPhotos((current) => [
        ...current,
        {
          uploadId: uploaded.id,
          originalName: uploaded.originalName,
          width: uploaded.width,
          height: uploaded.height,
          slot: nextPhotoSlot(current),
        },
      ]);
      setPendingFile(null);
      setErrors((current) => {
        if (!current.photos) return current;
        const next = { ...current };
        delete next.photos;
        return next;
      });
      setPhotoMessage({ kind: 'status', key: 'seller.photos.uploaded' });
    } catch (error) {
      const failure = sellerActionError(error);
      setPhotoMessage({ kind: 'alert', key: failure.key });
      setPendingFile(null);
    } finally {
      setUploading(false);
    }
  }

  function updatePhotoSlot(uploadId: string, slot: SellerPhotoSlot): void {
    setPhotos((current) =>
      current.map((photo) => (photo.uploadId === uploadId ? { ...photo, slot } : photo))
    );
    setErrors((current) => {
      if (!current.photos) return current;
      const next = { ...current };
      delete next.photos;
      return next;
    });
  }

  function movePhoto(index: number, delta: -1 | 1): void {
    setPhotos((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (!moved) return current;
      next.splice(target, 0, moved);
      return next;
    });
  }

  function removePhoto(uploadId: string): void {
    const url = previewUrlRef.current.get(uploadId);
    if (url) {
      URL.revokeObjectURL(url);
      previewUrlRef.current.delete(uploadId);
    }
    setPreviewUrls(Object.fromEntries(previewUrlRef.current));
    setPhotos((current) => current.filter((photo) => photo.uploadId !== uploadId));
    setPhotoMessage({ kind: 'status', key: 'seller.photos.removed' });
  }

  function goNext(): void {
    const stepErrors = validateSellerStep(step, values, photos);
    setErrors(stepErrors);
    setFormError(null);
    if (Object.keys(stepErrors).length > 0) {
      focusFirstErrorField(SELLER_FORM_ID, stepErrors, SELLER_FIELD_ORDER);
      return;
    }
    setStep((current) => Math.min(2, current + 1));
  }

  function goBack(): void {
    setErrors({});
    setFormError(null);
    setStep((current) => Math.max(0, current - 1));
  }

  function jumpToFirstError(allErrors: FieldErrors): void {
    const hasVehicleError = SELLER_VEHICLE_FIELDS.some((field) => allErrors[field]);
    const nextStep = hasVehicleError ? 0 : 1;
    setStep(nextStep);
    window.setTimeout(() => {
      focusFirstErrorField(SELLER_FORM_ID, allErrors, SELLER_FIELD_ORDER);
    }, 0);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (step < 2) {
      goNext();
      return;
    }
    if (submitAction.locked || uploading) return;
    setFormError(null);
    const allErrors = validateSellerValues(values, photos);
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      jumpToFirstError(allErrors);
      return;
    }
    if (!user) {
      setErrors({});
      setFormError('seller.guestSubmitHint');
      return;
    }

    await submitAction.run(async () => {
      setErrors({});
      setFormError(null);
      await draft.flush();
      const payload = buildSellerPayload(values, photos);
      const signature = JSON.stringify(payload);
      const idempotencyKey = stableIdempotencyKey(submitKeyRef, signature);
      try {
        const response = await api.createSellerSubmission(payload, idempotencyKey);
        clearSubmissionKey(submitKeyRef);
        draft.clear();
        setValues(SELLER_EMPTY);
        clearPhotos();
        setPasteText('');
        setPasteMessage(null);
        setPhotoMessage(null);
        setSubmitted(response.data);
        setStep(0);
        reloadMine();
        return true;
      } catch (error) {
        if (error instanceof ApiError) {
          const parsed = parseSellerProblem(error.problem);
          if (Object.keys(parsed.fieldErrors).length > 0) {
            setErrors(parsed.fieldErrors);
            jumpToFirstError(parsed.fieldErrors);
          }
          if (parsed.formError) {
            setFormError(parsed.formError);
          } else if (Object.keys(parsed.fieldErrors).length === 0) {
            setFormError('seller.error.failed');
          }
          return false;
        }
        setFormError('seller.error.network');
        return false;
      }
    });
  }

  function startNewSubmission(): void {
    submitAction.reset();
    setSubmitted(null);
    setStep(0);
    setErrors({});
    setFormError(null);
    setPasteText('');
    setPasteMessage(null);
    setPhotoMessage(null);
  }

  function openDetail(id: string): void {
    setMineMessage(null);
    setDetail(null);
    setDetailKey(null);
    setDetailState('loading');
    setSelectedId(id);
  }

  function closeDetail(): void {
    setMineMessage(null);
    setDetail(null);
    setDetailKey(null);
    setDetailState('idle');
    setSelectedId(null);
  }

  function reloadDetail(): void {
    setDetailState('loading');
    setDetailReload((key) => key + 1);
  }

  async function withdrawSelected(): Promise<void> {
    if (!detail || !user || withdrawing) return;
    if (detailKey !== `${user.userId}:${detail.submission.id}`) return;
    setWithdrawing(true);
    setMineMessage(null);
    try {
      const response = await api.withdrawSellerSubmission(
        detail.submission.id,
        detail.etag,
        createIdempotencyKey()
      );
      setDetail({ submission: response.data, etag: response.headers.get('ETag') ?? '' });
      setDetailKey(`${user.userId}:${response.data.id}`);
      setMineMessage({ kind: 'status', key: 'seller.mine.withdrawn' });
      reloadMine();
    } catch (error) {
      const failure = sellerActionError(error);
      setMineMessage({ kind: 'alert', key: failure.key });
      if (failure.notFound) {
        setSelectedId(null);
        setDetail(null);
        setDetailKey(null);
        setDetailState('idle');
      } else if (failure.refresh) {
        reloadDetail();
      }
      if (failure.refresh) reloadMine();
    } finally {
      setWithdrawing(false);
    }
  }

  const completeness = useMemo(() => sellerCompleteness(values, photos), [values, photos]);
  // The first photo in the explicit list is the cover; reorder buttons move it.
  const coverPhoto = photos[0] ?? null;
  const coverUrl = coverPhoto ? previewUrls[coverPhoto.uploadId] : undefined;
  const previewPrice = values.askingPrice.trim() && Number.isFinite(Number(values.askingPrice))
    ? Number(values.askingPrice)
    : null;
  const title = `${values.make.trim()} ${values.model.trim()}`.trim() || t('seller.preview.noModel');
  const photoCountLabel = t('seller.photos.count', {
    count: formatNumber(photos.length),
    max: formatNumber(SELLER_MAX_PHOTOS),
  });
  const currentStep = submitted ? 3 : step;
  const mineBelongs = Boolean(user && mineOwner === user.userId);
  const visibleDetail =
    user && selectedId && detail && detailKey === `${user.userId}:${selectedId}` ? detail : null;
  const visibleStatusKey = visibleDetail
    ? STATUS_LABEL_KEYS[visibleDetail.submission.status]
    : undefined;

  return (
    <main id="main-content" tabIndex={-1} className="catalog shell seller-page" aria-labelledby="seller-title">
      <div className="section-heading">
        <div>
          <h2 id="seller-title">{t('seller.title')}</h2>
          <p>{t('seller.subtitle')}</p>
        </div>
      </div>

      <StepProgress
        className="seller-progress"
        label={t('seller.progress')}
        steps={[t('seller.step.vehicle'), t('seller.step.photos'), t('seller.step.review')]}
        current={currentStep}
      />

      {!user ? (
        <div className="seller-guest-notice" role="note">
          <p>{t('seller.guestNotice')}</p>
          <Link className="button button-ghost" to="/login?returnTo=%2Fsell">
            {t('seller.loginToSubmit')}
          </Link>
        </div>
      ) : null}

      {submitted ? (
        <section className="seller-submitted card" role="status" aria-labelledby="seller-submitted-title">
          <h3 id="seller-submitted-title">{t('seller.submitted')}</h3>
          <p>{t('seller.submittedRef', { reference: submitted.reference })}</p>
          <p className="muted-note">{t('seller.reviewNote')}</p>
          <div className="seller-actions">
            <button type="button" className="button button-primary" onClick={startNewSubmission}>
              {t('seller.newSubmission')}
            </button>
            <a className="button button-ghost" href="#seller-mine">
              {t('seller.mine.title')}
            </a>
          </div>
        </section>
      ) : null}

      <div className="seller-layout">
        {!submitted ? (
          <form
            id={SELLER_FORM_ID}
            className="seller-form card"
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
          >
            <FormErrorSummary
              idPrefix={SELLER_FORM_ID}
              fieldErrors={errors}
              order={SELLER_FIELD_ORDER}
              labels={SELLER_LABEL_KEYS}
              formError={formError ? t(formError) : null}
              className="seller-form-summary"
            />

            {step === 0 ? (
              <>
                <section className="seller-smart-paste" aria-labelledby="seller-smart-paste-title">
                  <h3 id="seller-smart-paste-title">{t('seller.smartPaste.title')}</h3>
                  <p className="muted-note">{t('seller.smartPaste.hint')}</p>
                  <Textarea
                    id={formFieldId(SELLER_FORM_ID, 'smartPaste')}
                    label={t('seller.smartPaste.label')}
                    placeholder={t('seller.smartPaste.placeholder')}
                    value={pasteText}
                    rows={3}
                    onChange={(event) => {
                      setPasteText(event.target.value);
                      setPasteMessage(null);
                    }}
                  />
                  <div className="seller-actions">
                    <button type="button" className="button button-ghost" onClick={applySmartPaste}>
                      {t('seller.smartPaste.apply')}
                    </button>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setPasteText('');
                        setPasteMessage(null);
                      }}
                    >
                      {t('seller.smartPaste.clear')}
                    </button>
                  </div>
                  {pasteMessage ? (
                    <p className="seller-inline-status" role="status">{t(pasteMessage)}</p>
                  ) : null}
                </section>

                <section className="seller-fields" aria-labelledby="seller-identity-title">
                  <h3 id="seller-identity-title">{t('seller.section.identity')}</h3>
                  <div className="seller-field-grid">
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'make')}
                      label={t('seller.field.make')}
                      placeholder={t('seller.makePlaceholder')}
                      value={values.make}
                      maxLength={80}
                      required
                      error={errors.make ? t(errors.make) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'make')}
                      onChange={(event) => updateField('make', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'model')}
                      label={t('seller.field.model')}
                      placeholder={t('seller.modelPlaceholder')}
                      value={values.model}
                      maxLength={80}
                      required
                      error={errors.model ? t(errors.model) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'model')}
                      onChange={(event) => updateField('model', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'trim')}
                      label={t('seller.field.trim')}
                      placeholder={t('seller.trimPlaceholder')}
                      value={values.trim}
                      maxLength={80}
                      error={errors.trim ? t(errors.trim) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'trim')}
                      onChange={(event) => updateField('trim', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'year')}
                      type="number"
                      inputMode="numeric"
                      min={SELLER_MIN_YEAR}
                      label={t('seller.field.year')}
                      hint={t('seller.yearHint')}
                      value={values.year}
                      required
                      error={errors.year ? t(errors.year) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'year')}
                      onChange={(event) => updateField('year', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'vin')}
                      label={t('seller.field.vin')}
                      hint={t('seller.vinHint')}
                      value={values.vin}
                      maxLength={32}
                      error={errors.vin ? t(errors.vin) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'vin')}
                      onChange={(event) => updateField('vin', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'color')}
                      label={t('seller.field.color')}
                      placeholder={t('seller.colorPlaceholder')}
                      value={values.color}
                      maxLength={40}
                      error={errors.color ? t(errors.color) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'color')}
                      onChange={(event) => updateField('color', event.target.value)}
                    />
                  </div>
                </section>

                <section className="seller-fields" aria-labelledby="seller-details-title">
                  <h3 id="seller-details-title">{t('seller.section.details')}</h3>
                  <div className="seller-field-grid">
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'mileageKm')}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={SELLER_MAX_MILEAGE}
                      label={t('seller.field.mileageKm')}
                      hint={t('seller.mileageHint')}
                      value={values.mileageKm}
                      error={errors.mileageKm ? t(errors.mileageKm) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'mileageKm')}
                      onChange={(event) => updateField('mileageKm', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'bodyType')}
                      label={t('seller.field.bodyType')}
                      placeholder={t('seller.bodyTypePlaceholder')}
                      value={values.bodyType}
                      maxLength={40}
                      onChange={(event) => updateField('bodyType', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'transmission')}
                      label={t('seller.field.transmission')}
                      placeholder={t('seller.transmissionPlaceholder')}
                      value={values.transmission}
                      maxLength={40}
                      onChange={(event) => updateField('transmission', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'fuelType')}
                      label={t('seller.field.fuelType')}
                      placeholder={t('seller.fuelTypePlaceholder')}
                      value={values.fuelType}
                      maxLength={40}
                      onChange={(event) => updateField('fuelType', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'location')}
                      label={t('seller.field.location')}
                      placeholder={t('seller.locationPlaceholder')}
                      value={values.location}
                      maxLength={120}
                      error={errors.location ? t(errors.location) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'location')}
                      onChange={(event) => updateField('location', event.target.value)}
                    />
                  </div>
                </section>

                <section className="seller-fields" aria-labelledby="seller-price-title">
                  <h3 id="seller-price-title">{t('seller.section.price')}</h3>
                  <div className="seller-field-grid">
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'askingPrice')}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={SELLER_MAX_PRICE}
                      step="0.01"
                      label={t('seller.field.askingPrice')}
                      value={values.askingPrice}
                      error={errors.askingPrice ? t(errors.askingPrice) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'askingPrice')}
                      onChange={(event) => updateField('askingPrice', event.target.value)}
                    />
                    <Input
                      id={formFieldId(SELLER_FORM_ID, 'currency')}
                      label={t('seller.field.currency')}
                      hint={t('seller.currencyHint')}
                      value={values.currency}
                      maxLength={3}
                      required
                      error={errors.currency ? t(errors.currency) : undefined}
                      errorId={formErrorId(SELLER_FORM_ID, 'currency')}
                      onChange={(event) =>
                        updateField('currency', event.target.value.toUpperCase())
                      }
                    />
                  </div>
                </section>

                <section className="seller-fields" aria-labelledby="seller-description-title">
                  <h3 id="seller-description-title">{t('seller.section.description')}</h3>
                  <Textarea
                    id={formFieldId(SELLER_FORM_ID, 'description')}
                    label={t('seller.field.description')}
                    value={values.description}
                    maxLength={SELLER_MAX_DESCRIPTION}
                    rows={5}
                    error={errors.description ? t(errors.description) : undefined}
                    errorId={formErrorId(SELLER_FORM_ID, 'description')}
                    onChange={(event) => updateField('description', event.target.value)}
                  />
                </section>
              </>
            ) : null}

            {step === 1 ? (
              <div
                id={formFieldId(SELLER_FORM_ID, 'photos')}
                className="seller-photo-step"
                tabIndex={-1}
                aria-labelledby="seller-photos-title"
              >
                <h3 id="seller-photos-title">{t('seller.photos.title')}</h3>
                <p className="muted-note">{t('seller.photos.hint')}</p>
                <p className="seller-photo-count">{photoCountLabel}</p>
                <UploadDropzone
                  file={pendingFile}
                  onFile={(file) => void handlePhotoFile(file)}
                  accept={SELLER_PHOTO_ACCEPT}
                  maxBytes={SELLER_MAX_UPLOAD_BYTES}
                  disabled={uploading || !user || photos.length >= SELLER_MAX_PHOTOS}
                  label={!user ? t('seller.photos.guestHint') : t('seller.photos.memoryHint')}
                  className="seller-photo-dropzone"
                />
                {uploading ? (
                  <p className="seller-inline-status" role="status">
                    {t('seller.photos.uploading')}
                  </p>
                ) : null}
                {photoMessage ? (
                  <p
                    className={
                      photoMessage.kind === 'alert'
                        ? 'seller-inline-status is-error'
                        : 'seller-inline-status'
                    }
                    role={photoMessage.kind === 'alert' ? 'alert' : 'status'}
                  >
                    {t(photoMessage.key)}
                  </p>
                ) : null}
                {errors.photos ? (
                  <p className="seller-inline-status is-error" role="alert">
                    {t(errors.photos)}
                  </p>
                ) : null}

                {photos.length === 0 ? (
                  <p className="muted-note">{t('seller.photos.empty')}</p>
                ) : (
                  <ol className="seller-photo-list" aria-label={t('seller.photos.listLabel')}>
                    {photos.map((photo, index) => {
                      const preview = previewUrls[photo.uploadId];
                      const isCover = coverPhoto?.uploadId === photo.uploadId;
                      return (
                        <li key={photo.uploadId} className="seller-photo-item">
                          <div className="seller-photo-thumb">
                            {preview ? (
                              <img src={preview} alt="" width={120} height={80} loading="lazy" />
                            ) : (
                              <span className="admin-noimage" aria-hidden="true" />
                            )}
                          </div>
                          <div className="seller-photo-meta">
                            <strong className="seller-photo-name">{photo.originalName}</strong>
                            <span className="muted-note">
                              {t('seller.photos.dimensions', {
                                width: formatNumber(photo.width),
                                height: formatNumber(photo.height),
                              })}
                            </span>
                            {isCover ? (
                              <span className="admin-pill is-ok">{t('seller.photos.cover')}</span>
                            ) : null}
                          </div>
                          <Select
                            id={`seller-photo-slot-${index}`}
                            label={t('seller.photos.slotLabel')}
                            value={photo.slot}
                            options={SELLER_PHOTO_SLOTS.map((slot) => ({
                              value: slot,
                              label: t(SELLER_SLOT_LABEL_KEYS[slot]),
                            }))}
                            onChange={(event) => {
                              if (SELLER_PHOTO_SLOTS.includes(event.target.value as SellerPhotoSlot)) {
                                updatePhotoSlot(photo.uploadId, event.target.value as SellerPhotoSlot);
                              }
                            }}
                          />
                          <div className="seller-photo-actions">
                            <button
                              type="button"
                              className="button button-ghost"
                              aria-label={`${t('seller.photos.moveUp')}: ${photo.originalName}`}
                              disabled={index === 0}
                              onClick={() => movePhoto(index, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="button button-ghost"
                              aria-label={`${t('seller.photos.moveDown')}: ${photo.originalName}`}
                              disabled={index === photos.length - 1}
                              onClick={() => movePhoto(index, 1)}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="link-button danger-link"
                              onClick={() => removePhoto(photo.uploadId)}
                            >
                              {t('seller.photos.remove')}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                <section className="seller-photo-checklist" aria-labelledby="seller-photo-checklist-title">
                  <h4 id="seller-photo-checklist-title">{t('seller.photos.checklistTitle')}</h4>
                  <p className="muted-note">{t('seller.photos.coverHint')}</p>
                  <ul>
                    {SELLER_PHOTO_SLOTS.map((slot) => {
                      const present = photos.some((photo) => photo.slot === slot);
                      return (
                        <li key={slot} className={present ? 'is-done' : undefined}>
                          <span aria-hidden="true">{present ? '✓' : '○'}</span>
                          <span>{t(SELLER_SLOT_LABEL_KEYS[slot])}</span>
                          <small>
                            {t(
                              present
                                ? 'seller.photos.checklistDone'
                                : 'seller.photos.checklistMissing'
                            )}
                          </small>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="seller-review-step">
                <h3>{t('seller.review.title')}</h3>
                <p className="muted-note">{t('seller.reviewNote')}</p>
                <dl className="seller-review-list">
                  <div>
                    <dt>{t('seller.review.vehicle')}</dt>
                    <dd>
                      {title}
                      {values.trim.trim() ? ` · ${values.trim.trim()}` : ''}
                      {values.year.trim() ? ` · ${formatNumber(Number(values.year))}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('seller.field.vin')}</dt>
                    <dd>{values.vin.trim().toUpperCase() || t('seller.review.noValue')}</dd>
                  </div>
                  <div>
                    <dt>{t('seller.field.mileageKm')}</dt>
                    <dd>
                      {values.mileageKm.trim()
                        ? `${formatNumber(Number(values.mileageKm))}`
                        : t('seller.review.noValue')}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('seller.field.askingPrice')}</dt>
                    <dd>
                      {previewPrice != null ? (
                        <MoneyText
                          amount={previewPrice}
                          currency={values.currency || SELLER_DEFAULT_CURRENCY}
                          size="sm"
                        />
                      ) : (
                        t('seller.review.noValue')
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('seller.field.description')}</dt>
                    <dd>{values.description.trim() || t('seller.review.noValue')}</dd>
                  </div>
                  <div>
                    <dt>{t('seller.review.photos')}</dt>
                    <dd>{photoCountLabel}</dd>
                  </div>
                </dl>
                {photos.length > 0 ? (
                  <ul className="seller-review-photos" aria-label={t('seller.review.photos')}>
                    {photos.map((photo) => (
                      <li key={photo.uploadId}>
                        <span className="admin-pill is-ref">{t(SELLER_SLOT_LABEL_KEYS[photo.slot])}</span>
                        <span className="seller-photo-name">{photo.originalName}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="seller-actions">
                  <button type="button" className="button button-ghost" onClick={() => setStep(0)}>
                    {t('seller.review.editVehicle')}
                  </button>
                  <button type="button" className="button button-ghost" onClick={() => setStep(1)}>
                    {t('seller.review.editPhotos')}
                  </button>
                </div>
                {!user ? <p className="seller-inline-status">{t('seller.guestSubmitHint')}</p> : null}
              </div>
            ) : null}

            <div className="seller-actions seller-form-actions">
              {step > 0 ? (
                <button type="button" className="button button-ghost" onClick={goBack}>
                  {t('seller.back')}
                </button>
              ) : null}
              {step < 2 ? (
                <button type="submit" className="button button-primary" disabled={uploading}>
                  {t('seller.next')}
                </button>
              ) : user ? (
                <Button
                  type="submit"
                  appearance="classic"
                  status={submitAction.status}
                  labels={{
                    loading: t('seller.submitting'),
                    success: t('seller.submitted'),
                    error: t('seller.failed'),
                  }}
                  suppressErrorAnnouncement
                >
                  {t('seller.submit')}
                </Button>
              ) : (
                <Link className="button button-primary" to="/login?returnTo=%2Fsell">
                  {t('seller.loginToSubmit')}
                </Link>
              )}
            </div>

            <FormDraftBar
              status={draft.status}
              messageKey={draft.messageKey}
              hintKey={user ? 'seller.draftHintSignedIn' : 'seller.draftHintGuest'}
              canDiscard={hasDraftContent}
              onDiscard={() => {
                draft.discard();
                submitAction.reset();
              }}
            />
          </form>
        ) : null}

        <aside className="seller-aside" aria-label={t('seller.preview.title')}>
          <section className="seller-preview-card card">
            <h3>{t('seller.preview.title')}</h3>
            <div className="seller-preview-cover">
              {coverUrl ? (
                <img src={coverUrl} alt="" width={640} height={400} />
              ) : (
                <span className="seller-preview-empty">{t('seller.preview.noPhoto')}</span>
              )}
            </div>
            <div className="seller-preview-body">
              <strong>{title}</strong>
              <span className="seller-preview-meta">
                {values.year.trim() ? t('seller.preview.year', { year: formatNumber(Number(values.year)) }) : ''}
                {values.mileageKm.trim()
                  ? ` · ${t('seller.preview.mileage', { mileage: formatNumber(Number(values.mileageKm)) })}`
                  : ''}
              </span>
              <MoneyText
                amount={previewPrice}
                currency={values.currency || SELLER_DEFAULT_CURRENCY}
                fallback={t('seller.preview.priceOnRequest')}
              />
              <span className="seller-preview-meta">
                {t('seller.preview.photoCount', { count: formatNumber(photos.length) })}
              </span>
            </div>
            <p className="muted-note">{t('seller.preview.note')}</p>
          </section>

          <section className="seller-completeness card" aria-labelledby="seller-completeness-title">
            <h3 id="seller-completeness-title">{t('seller.completeness.title')}</h3>
            <ul>
              {completeness.map((item) => (
                <li
                  key={item.key}
                  className={item.done ? 'is-done' : item.required ? 'is-required' : undefined}
                >
                  <span aria-hidden="true">{item.done ? '✓' : item.required ? '!' : '○'}</span>
                  <span>{t(item.key)}</span>
                  <small>
                    {t(item.required ? 'seller.completeness.required' : 'seller.completeness.optional')}
                    {' · '}
                    {t(item.done ? 'seller.completeness.done' : 'seller.completeness.todo')}
                  </small>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {user ? (
        <section id="seller-mine" className="seller-mine card" aria-labelledby="seller-mine-title">
          <header className="admin-card-head">
            <div>
              <h3 id="seller-mine-title">{t('seller.mine.title')}</h3>
              <p className="admin-muted">{t('seller.mine.note')}</p>
            </div>
            {mineBelongs && mineState === 'ready' ? (
              <span className="admin-count">{formatNumber(mine.length)}</span>
            ) : null}
          </header>

          {mineMessage ? (
            <p
              className={
                mineMessage.kind === 'alert'
                  ? 'admin-content-notice is-error'
                  : 'admin-content-notice'
              }
              role={mineMessage.kind === 'alert' ? 'alert' : 'status'}
            >
              {t(mineMessage.key)}
            </p>
          ) : null}

          {!mineBelongs || mineState === 'idle' || mineState === 'loading' ? (
            <p className="muted-note" role="status">{t('seller.mine.loading')}</p>
          ) : mineState === 'error' ? (
            <div className="admin-empty" role="alert">
              <p>{t('seller.mine.failed')}</p>
              <button type="button" className="button button-ghost" onClick={reloadMine}>
                {t('orders.retry')}
              </button>
            </div>
          ) : mine.length === 0 ? (
            <p className="muted-note">{t('seller.mine.empty')}</p>
          ) : (
            <ul className="saved-list seller-mine-list">
              {mine.map((item) => {
                const statusKey = STATUS_LABEL_KEYS[item.status];
                return (
                  <li key={item.id}>
                    <div className="seller-mine-head">
                      <strong>
                        {item.make} {item.model} · {formatNumber(item.year)} — {item.reference}
                      </strong>
                      <span className={`admin-pill ${statusPillClass(item.status)}`}>
                        {statusKey ? t(statusKey) : item.status}
                      </span>
                    </div>
                    <span className="saved-params">
                      {t('seller.mine.photos')}: {formatNumber(item.photoCount)}
                      {' · '}
                      {t('seller.mine.submittedAt')}: {formatDateTime(item.submittedAt)}
                    </span>
                    {item.askingPrice != null ? (
                      <span className="saved-params">
                        <MoneyText amount={item.askingPrice} currency={item.currency} size="sm" />
                      </span>
                    ) : null}
                    {item.reviewReason ? (
                      <span className="saved-params">
                        {t('seller.mine.reviewReason')}: {item.reviewReason}
                      </span>
                    ) : null}
                    <div className="garage-vehicle-actions">
                      <button
                        type="button"
                        className="button button-ghost"
                        aria-expanded={selectedId === item.id}
                        onClick={() => openDetail(item.id)}
                      >
                        {t('seller.mine.view')}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {selectedId ? (
            <div className="admin-publication-detail seller-mine-detail" aria-live="polite">
              <header className="admin-card-head">
                <h4>
                  {t('seller.mine.detailTitle')}
                  {visibleDetail ? ` · ${visibleDetail.submission.reference}` : ''}
                </h4>
                <button type="button" className="button button-ghost" onClick={closeDetail}>
                  {t('seller.mine.close')}
                </button>
              </header>

              {detailState === 'loading' ? (
                <p className="muted-note" role="status">{t('seller.mine.detailLoading')}</p>
              ) : detailState === 'error' ? (
                <div className="admin-empty" role="alert">
                  <p>{t('seller.mine.detailFailed')}</p>
                  <button type="button" className="button button-ghost" onClick={reloadDetail}>
                    {t('orders.retry')}
                  </button>
                </div>
              ) : visibleDetail ? (
                <>
                  <p className="admin-publication-summary">
                    <span
                      className={`admin-pill ${statusPillClass(visibleDetail.submission.status)}`}
                    >
                      {visibleStatusKey ? t(visibleStatusKey) : visibleDetail.submission.status}
                    </span>
                    {visibleDetail.submission.reviewReason ? (
                      <span className="admin-muted">
                        {t('seller.mine.reviewReason')}: {visibleDetail.submission.reviewReason}
                      </span>
                    ) : null}
                  </p>
                  <dl className="seller-detail-grid">
                    <div>
                      <dt>{t('seller.mine.vehicle')}</dt>
                      <dd>
                        {visibleDetail.submission.make} {visibleDetail.submission.model}
                        {visibleDetail.submission.trim ? ` · ${visibleDetail.submission.trim}` : ''}
                        {' · '}
                        {formatNumber(visibleDetail.submission.year)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('seller.mine.vin')}</dt>
                      <dd>{visibleDetail.submission.vin ?? t('seller.review.noValue')}</dd>
                    </div>
                    <div>
                      <dt>{t('seller.mine.mileage')}</dt>
                      <dd>
                        {visibleDetail.submission.mileageKm != null
                          ? formatNumber(visibleDetail.submission.mileageKm)
                          : t('seller.review.noValue')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('seller.mine.price')}</dt>
                      <dd>
                        {visibleDetail.submission.askingPrice != null ? (
                          <MoneyText
                            amount={visibleDetail.submission.askingPrice}
                            currency={visibleDetail.submission.currency}
                            size="sm"
                          />
                        ) : (
                          t('seller.review.noValue')
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('seller.mine.reviewedBy')}</dt>
                      <dd>{visibleDetail.submission.reviewedBy ?? t('seller.review.noValue')}</dd>
                    </div>
                    <div>
                      <dt>{t('seller.mine.reviewedAt')}</dt>
                      <dd>
                        {visibleDetail.submission.reviewedAt
                          ? formatDateTime(visibleDetail.submission.reviewedAt)
                          : t('seller.review.noValue')}
                      </dd>
                    </div>
                    <div className="seller-detail-wide">
                      <dt>{t('seller.mine.description')}</dt>
                      <dd>{visibleDetail.submission.description ?? t('seller.review.noValue')}</dd>
                    </div>
                  </dl>
                  {visibleDetail.submission.photos.length > 0 ? (
                    <ul className="seller-detail-photos">
                      {visibleDetail.submission.photos.map((photo, index) => (
                        <li key={photo.id}>
                          <img
                            src={api.sellerSubmissionPhotoUrl(visibleDetail.submission.id, photo.id)}
                            alt={t('seller.photoAlt', {
                              index: formatNumber(index + 1),
                              total: formatNumber(visibleDetail.submission.photos.length),
                              slot: t(slotLabel(photo.slot)),
                            })}
                            width={160}
                            height={110}
                            loading="lazy"
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="seller-actions">
                    {WITHDRAWABLE_STATUSES.has(visibleDetail.submission.status) ? (
                      <button
                        type="button"
                        className="button button-ghost"
                        disabled={withdrawing || !visibleDetail.etag}
                        onClick={() => void withdrawSelected()}
                      >
                        {withdrawing ? t('seller.mine.withdrawing') : t('seller.mine.withdraw')}
                      </button>
                    ) : (
                      <p className="muted-note">{t('seller.mine.withdrawUnavailable')}</p>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
