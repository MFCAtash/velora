import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/sdk';
import {
  MEDIA_UPLOAD_ACCEPT,
  MEDIA_UPLOAD_MAX_BYTES,
  uploadVehicleMedia,
  validateVehicleMediaFile,
  validateVehicleMediaMetadata,
  type MediaFileValidationError,
  type MediaMetadataValidationError,
  type VehicleMediaUploadDto,
  type VehicleMediaUploadResult,
} from '../admin/mediaUploadApi';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { Input } from './ui/Input';
import { UploadDropzone } from './ui/UploadDropzone';

export interface MediaVehicleOption {
  vehicleId: string;
  label: string;
}

interface AdminMediaUploadPanelProps {
  canManage: boolean;
  vehicles: ReadonlyArray<MediaVehicleOption>;
}

type FieldErrors = {
  vehicle?: MessageKey;
  file?: MessageKey;
  alt?: MessageKey;
  licenseExpiresAt?: MessageKey;
};

const FILE_ERROR_KEYS: Record<MediaFileValidationError, MessageKey> = {
  empty: 'admin.media.error.fileRequired',
  too_large: 'admin.media.error.fileTooLarge',
  unsupported_type: 'admin.media.error.unsupportedType',
};

const METADATA_ERROR_KEYS: Record<MediaMetadataValidationError, MessageKey> = {
  alt_invalid: 'admin.media.error.altInvalid',
  license_expires_at_invalid: 'admin.media.error.licenseExpiryInvalid',
};

function uploadErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return 'admin.media.error.forbidden';
    if (error.status === 429) return 'admin.media.error.rateLimited';
    if (error.status === 413) return 'admin.media.error.fileTooLarge';
    if (error.status === 503 || error.status === 502 || error.status === 504) {
      return 'admin.media.error.unavailable';
    }
    switch (error.problem.code ?? error.problem.title) {
      case 'vehicle.not_found':
        return 'admin.media.error.vehicleNotFound';
      case 'media.alt.invalid':
        return 'admin.media.error.altInvalid';
      case 'media.license_expires_at.invalid':
        return 'admin.media.error.licenseExpiryInvalid';
      case 'media.file.empty':
        return 'admin.media.error.fileRequired';
      case 'media.file.too_large':
        return 'admin.media.error.fileTooLarge';
      case 'media.file.unsupported_type':
        return 'admin.media.error.unsupportedType';
      case 'media.file.corrupt':
        return 'admin.media.error.corruptFile';
      case 'media.file.dimensions_too_large':
        return 'admin.media.error.dimensionsTooLarge';
      case 'media.presign.unavailable':
        return 'admin.media.error.unavailable';
      case 'media.upload.stored_name_invalid':
      case 'media.upload.not_found':
      case 'media.upload.put_failed':
        return 'admin.media.error.uploadFailed';
    }
    if (error.status === 409) return 'admin.media.error.conflict';
    if (error.status === 400) return 'admin.media.error.invalid';
  }
  return 'admin.media.error.uploadFailed';
}

/**
 * Catalog vehicle media upload (B-06 / F5): presigned direct-to-quarantine PUT with transparent
 * multipart fallback, role-gated client-side with `Media:update` hints and server validation
 * mirrored locally. Uploaded files stay quarantined until an operator scans them in the cockpit.
 */
export function AdminMediaUploadPanel({ canManage, vehicles }: AdminMediaUploadPanelProps) {
  const { t, formatNumber } = useI18n();
  const fieldPrefix = useId();
  const abortRef = useRef<AbortController | null>(null);

  const [vehicleId, setVehicleId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [angle, setAngle] = useState('');
  const [credit, setCredit] = useState('');
  const [license, setLicense] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [licenseExpiresAt, setLicenseExpiresAt] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<MessageKey | null>(null);
  const [result, setResult] = useState<VehicleMediaUploadResult | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  function resetMessages(): void {
    setFailure(null);
    setResult(null);
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!vehicleId.trim()) next.vehicle = 'admin.media.error.vehicleRequired';
    const fileError = validateVehicleMediaFile(file);
    if (fileError) next.file = FILE_ERROR_KEYS[fileError];
    const metadataError = validateVehicleMediaMetadata({ alt, licenseExpiresAt });
    if (metadataError === 'alt_invalid') next.alt = METADATA_ERROR_KEYS[metadataError];
    if (metadataError === 'license_expires_at_invalid') {
      next.licenseExpiresAt = METADATA_ERROR_KEYS[metadataError];
    }
    return next;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || !canManage) return;
    resetMessages();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !file) return;

    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const uploaded = await uploadVehicleMedia(
        vehicleId,
        file,
        { alt, angle, credit, license, sourceUrl, licenseExpiresAt },
        controller.signal,
      );
      setResult(uploaded);
      setFile(null);
      setAlt('');
      setAngle('');
      setCredit('');
      setLicense('');
      setSourceUrl('');
      setLicenseExpiresAt('');
      setFieldErrors({});
    } catch (error) {
      if (!controller.signal.aborted) setFailure(uploadErrorKey(error));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }

  const datalistId = `${fieldPrefix}-vehicles`;
  const media: VehicleMediaUploadDto | null = result?.media ?? null;

  return (
    <section id="admin-media" className="admin-table-card card admin-media-upload" aria-labelledby="admin-media-title">
      <header className="admin-card-head">
        <div>
          <h3 id="admin-media-title">{t('admin.media.title')}</h3>
          <p className="admin-muted">{t('admin.media.note')}</p>
        </div>
      </header>

      {!canManage ? (
        <p className="admin-empty">{t('admin.media.denied')}</p>
      ) : (
        <form className="admin-media-form" onSubmit={(event) => void onSubmit(event)} noValidate>
          <div className="admin-media-grid">
            <Input
              id={`${fieldPrefix}-vehicle`}
              label={t('admin.media.vehicle.label')}
              hint={t('admin.media.vehicle.hint')}
              placeholder={t('admin.media.vehicle.placeholder')}
              list={datalistId}
              value={vehicleId}
              required
              disabled={busy}
              error={fieldErrors.vehicle ? t(fieldErrors.vehicle) : undefined}
              onChange={(event) => {
                setVehicleId(event.target.value);
                if (fieldErrors.vehicle) setFieldErrors((current) => ({ ...current, vehicle: undefined }));
              }}
            />
            <datalist id={datalistId}>
              {vehicles.map((option) => (
                <option key={option.vehicleId} value={option.vehicleId}>
                  {option.label}
                </option>
              ))}
            </datalist>

            <div className="admin-media-file">
              <span className="admin-media-label">{t('admin.media.file.label')}</span>
              <UploadDropzone
                file={file}
                onFile={(next) => {
                  resetMessages();
                  setFile(next);
                  if (fieldErrors.file) setFieldErrors((current) => ({ ...current, file: undefined }));
                }}
                accept={MEDIA_UPLOAD_ACCEPT}
                maxBytes={MEDIA_UPLOAD_MAX_BYTES}
                disabled={busy}
                label={t('admin.media.file.hint')}
              />
              {fieldErrors.file ? (
                <p className="admin-media-field-error" role="alert">{t(fieldErrors.file)}</p>
              ) : null}
            </div>

            <Input
              id={`${fieldPrefix}-alt`}
              label={t('admin.media.alt.label')}
              hint={t('admin.media.alt.hint')}
              value={alt}
              required
              maxLength={512}
              disabled={busy}
              error={fieldErrors.alt ? t(fieldErrors.alt) : undefined}
              onChange={(event) => {
                setAlt(event.target.value);
                if (fieldErrors.alt) setFieldErrors((current) => ({ ...current, alt: undefined }));
              }}
            />

            <Input
              id={`${fieldPrefix}-angle`}
              label={t('admin.media.angle.label')}
              value={angle}
              placeholder={t('admin.media.angle.placeholder')}
              disabled={busy}
              onChange={(event) => setAngle(event.target.value)}
            />

            <Input
              id={`${fieldPrefix}-credit`}
              label={t('admin.media.credit.label')}
              value={credit}
              disabled={busy}
              onChange={(event) => setCredit(event.target.value)}
            />

            <Input
              id={`${fieldPrefix}-license`}
              label={t('admin.media.license.label')}
              value={license}
              disabled={busy}
              onChange={(event) => setLicense(event.target.value)}
            />

            <Input
              id={`${fieldPrefix}-source-url`}
              label={t('admin.media.sourceUrl.label')}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={sourceUrl}
              disabled={busy}
              onChange={(event) => setSourceUrl(event.target.value)}
            />

            <Input
              id={`${fieldPrefix}-license-expires`}
              label={t('admin.media.licenseExpiresAt.label')}
              hint={t('admin.media.licenseExpiresAt.hint')}
              type="date"
              value={licenseExpiresAt}
              disabled={busy}
              error={fieldErrors.licenseExpiresAt ? t(fieldErrors.licenseExpiresAt) : undefined}
              onChange={(event) => {
                setLicenseExpiresAt(event.target.value);
                if (fieldErrors.licenseExpiresAt) {
                  setFieldErrors((current) => ({ ...current, licenseExpiresAt: undefined }));
                }
              }}
            />
          </div>

          <div className="admin-media-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? t('admin.media.working') : t('admin.media.submit')}
            </button>
          </div>

          {failure ? (
            <p className="admin-cockpit-notice is-error" role="alert">{t(failure)}</p>
          ) : null}

          {media ? (
            <div className="admin-media-result" role="status">
              <p>
                {t('admin.media.notice.uploaded', {
                  file: media.file.split('/').pop() ?? media.file,
                  id: formatNumber(media.id),
                  status: media.status,
                  transport: t(
                    result?.transport === 'direct'
                      ? 'admin.media.transport.direct'
                      : 'admin.media.transport.multipart',
                  ),
                })}
              </p>
              <p className="admin-muted">{t('admin.media.notice.next')}</p>
            </div>
          ) : null}
        </form>
      )}
    </section>
  );
}
