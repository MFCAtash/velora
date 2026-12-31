import { ApiError, api } from '../api/sdk';

/**
 * Catalog vehicle media upload client (B-06 / F5). Mirrors the backend contract:
 * - `POST /vehicles/{id}/media/presign` returns a short-lived PUT URL when the active store is S3;
 * - local storage returns 409 `media.presign.unavailable`, so the client transparently falls back to
 *   the multipart endpoint.
 * Both paths land in quarantine; the server re-validates magic bytes, size, dimensions and metadata
 * before storing anything, and scanning/processing remains a separate explicit step.
 */
export const MEDIA_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const MEDIA_UPLOAD_MAX_DIMENSION = 8000;
export const MEDIA_UPLOAD_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MEDIA_UPLOAD_ACCEPT = MEDIA_UPLOAD_ACCEPTED_TYPES.join(',');

export interface VehicleMediaVariantDto {
  src: string;
  width: number;
  height: number;
}

export interface VehicleMediaUploadDto {
  id: number;
  vehicleId: string;
  file: string;
  status: string;
  contentType: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  accentColor: string | null;
  blurhash: string | null;
  variants: Record<string, VehicleMediaVariantDto> | null;
  exifRemoved: boolean;
}

export interface PresignedVehicleMediaUploadDto {
  storedName: string;
  file: string;
  uploadUrl: string;
  method: string;
  contentType: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export interface VehicleMediaMetadataInput {
  alt: string;
  angle?: string;
  credit?: string;
  license?: string;
  sourceUrl?: string;
  licenseExpiresAt?: string;
}

export type MediaFileValidationError = 'empty' | 'too_large' | 'unsupported_type';
export type MediaMetadataValidationError = 'alt_invalid' | 'license_expires_at_invalid';
export type MediaUploadTransport = 'direct' | 'multipart';

export interface VehicleMediaUploadResult {
  media: VehicleMediaUploadDto;
  transport: MediaUploadTransport;
}

export function validateVehicleMediaFile(
  file: Pick<File, 'size' | 'type'> | null | undefined,
): MediaFileValidationError | null {
  if (!file || file.size <= 0) return 'empty';
  if (file.size > MEDIA_UPLOAD_MAX_BYTES) return 'too_large';
  const type = file.type.toLowerCase();
  if (!(MEDIA_UPLOAD_ACCEPTED_TYPES as readonly string[]).includes(type)) {
    return 'unsupported_type';
  }
  return null;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateVehicleMediaMetadata(
  metadata: VehicleMediaMetadataInput,
): MediaMetadataValidationError | null {
  const alt = metadata.alt.trim();
  if (!alt || alt.length > 512) return 'alt_invalid';
  const expiry = metadata.licenseExpiresAt?.trim() ?? '';
  if (expiry && !isValidIsoDate(expiry)) return 'license_expires_at_invalid';
  return null;
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

async function putPresignedObject(
  presigned: PresignedVehicleMediaUploadDto,
  file: File,
  signal?: AbortSignal,
): Promise<void> {
  const base = typeof window === 'undefined' ? 'http://localhost/' : window.location.href;
  let target: URL;
  try {
    target = new URL(presigned.uploadUrl, base);
  } catch {
    throw new ApiError(502, { status: 502, code: 'media.upload.url_invalid', title: 'Invalid upload URL.' });
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new ApiError(502, { status: 502, code: 'media.upload.url_invalid', title: 'Invalid upload URL.' });
  }

  const method = (presigned.method || 'PUT').toUpperCase();
  if (method !== 'PUT') {
    throw new ApiError(502, { status: 502, code: 'media.upload.method_invalid', title: 'Unsupported upload method.' });
  }

  const headers = new Headers(presigned.headers ?? {});
  if (presigned.contentType && !headers.has('Content-Type')) {
    headers.set('Content-Type', presigned.contentType);
  }

  // Direct-to-storage PUT: never send API cookies/CSRF to the bucket or a presigned origin.
  const response = await fetch(target.toString(), {
    method: 'PUT',
    headers,
    body: file,
    credentials: 'omit',
    mode: 'cors',
    signal,
  });
  if (!response.ok) {
    throw new ApiError(response.status, {
      status: response.status,
      code: 'media.upload.put_failed',
      title: 'The direct upload to quarantine staging failed.',
    });
  }
}

function isPresignUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    (error.problem.code === 'media.presign.unavailable' ||
      error.problem.title === 'media.presign.unavailable')
  );
}

/**
 * Uploads one vehicle image into quarantine. Tries the presigned direct path first and falls
 * back to multipart only when the server explicitly reports that the active store cannot
 * presign (local/dev storage). The caller is expected to have validated metadata first, but the
 * server remains the source of truth for every rule.
 */
export async function uploadVehicleMedia(
  vehicleId: string,
  file: File,
  metadata: VehicleMediaMetadataInput,
  signal?: AbortSignal,
): Promise<VehicleMediaUploadResult> {
  const id = vehicleId.trim();
  const base = `/api/v1/catalog/vehicles/${encodeURIComponent(id)}/media`;
  const alt = metadata.alt.trim();
  const angle = optional(metadata.angle);
  const credit = optional(metadata.credit);
  const license = optional(metadata.license);
  const sourceUrl = optional(metadata.sourceUrl);
  const licenseExpiresAt = optional(metadata.licenseExpiresAt);

  let presigned: PresignedVehicleMediaUploadDto | null = null;
  try {
    presigned = await api.post<PresignedVehicleMediaUploadDto>(
      `${base}/presign`,
      { contentType: file.type, sizeBytes: file.size },
      signal,
    );
  } catch (error) {
    if (!isPresignUnavailable(error)) throw error;
  }

  if (presigned) {
    await putPresignedObject(presigned, file, signal);
    const media = await api.post<VehicleMediaUploadDto>(
      `${base}/complete`,
      {
        storedName: presigned.storedName,
        fileName: file.name,
        alt,
        angle,
        credit,
        license,
        sourceUrl,
        licenseExpiresAt,
      },
      signal,
    );
    return { media, transport: 'direct' };
  }

  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('alt', alt);
  if (angle) formData.append('angle', angle);
  if (credit) formData.append('credit', credit);
  if (license) formData.append('license', license);
  if (sourceUrl) formData.append('sourceUrl', sourceUrl);
  if (licenseExpiresAt) formData.append('licenseExpiresAt', licenseExpiresAt);

  const media = await api.postForm<VehicleMediaUploadDto>(base, formData, signal);
  return { media, transport: 'multipart' };
}
