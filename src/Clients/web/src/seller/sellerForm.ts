import {
  ApiError,
  type CreateSellerSubmissionInput,
  type ProblemDetails,
  type SellerPhotoSlot,
  type SellerSubmissionPhotoInput,
} from '../api/sdk';
import {
  containsSalesCardData,
  containsSalesSecret,
  parseServerProblem,
  type FieldErrors,
  type ParsedFormErrors,
  type ServerErrorMap
} from '../forms/formValidation';
import type { MessageKey } from '../i18n/messages';
import { SELLER_DRAFT_KEY } from '../forms/formDraft';

export { SELLER_DRAFT_KEY };

/**
 * Seller listing assistant contract (I-20), mirrored from
 * `Velora.Commerce.Domain.SellerSubmissions.SellerSubmission`. The form keeps only scalar
 * string fields so the secure draft envelope can persist them without photo blobs or upload
 * ids (photos are staged transiently in component memory and claimed on submit).
 */

export const SELLER_FORM_ID = 'seller-submission';

export const SELLER_MIN_PHOTOS = 3;
export const SELLER_MAX_PHOTOS = 12;
export const SELLER_MAX_YEAR = 2100;
export const SELLER_MIN_YEAR = 1900;
export const SELLER_MAX_MILEAGE = 2_000_000;
export const SELLER_MAX_PRICE = 100_000_000;
export const SELLER_MAX_DESCRIPTION = 2000;
export const SELLER_VIN_LENGTH = 17;
export const SELLER_DEFAULT_CURRENCY = 'USD';

export const SELLER_PHOTO_SLOTS: readonly SellerPhotoSlot[] = [
  'front',
  'rear',
  'side',
  'interior',
  'dashboard',
  'other'
];

/** Suggested display/upload order: checklist order, cover first. */
export const SELLER_SLOT_ORDER: Record<SellerPhotoSlot, number> = {
  front: 0,
  rear: 1,
  side: 2,
  interior: 3,
  dashboard: 4,
  other: 5
};

export const SELLER_SLOT_LABEL_KEYS: Record<SellerPhotoSlot, MessageKey> = {
  front: 'seller.photos.slot.front',
  rear: 'seller.photos.slot.rear',
  side: 'seller.photos.slot.side',
  interior: 'seller.photos.slot.interior',
  dashboard: 'seller.photos.slot.dashboard',
  other: 'seller.photos.slot.other'
};

export function isSellerPhotoSlot(value: string): value is SellerPhotoSlot {
  return (SELLER_PHOTO_SLOTS as readonly string[]).includes(value);
}

export interface SellerFormValues extends Record<string, unknown> {
  make: string;
  model: string;
  trim: string;
  year: string;
  mileageKm: string;
  vin: string;
  color: string;
  bodyType: string;
  transmission: string;
  fuelType: string;
  location: string;
  description: string;
  askingPrice: string;
  currency: string;
}

export type SellerTextField =
  | 'make'
  | 'model'
  | 'trim'
  | 'year'
  | 'mileageKm'
  | 'vin'
  | 'color'
  | 'bodyType'
  | 'transmission'
  | 'fuelType'
  | 'location'
  | 'description'
  | 'askingPrice'
  | 'currency';

export type SellerField = SellerTextField | 'photos';

export const SELLER_FORM_FIELDS = [
  'make',
  'model',
  'trim',
  'year',
  'mileageKm',
  'vin',
  'color',
  'bodyType',
  'transmission',
  'fuelType',
  'location',
  'description',
  'askingPrice',
  'currency'
] as const satisfies readonly (keyof SellerFormValues)[];

export const SELLER_FIELD_ORDER: readonly SellerField[] = [
  ...SELLER_FORM_FIELDS,
  'photos'
];

export const SELLER_VEHICLE_FIELDS: readonly SellerField[] = [
  'make',
  'model',
  'trim',
  'year',
  'mileageKm',
  'vin',
  'color',
  'bodyType',
  'transmission',
  'fuelType',
  'location',
  'description',
  'askingPrice',
  'currency'
];

export const SELLER_PHOTO_FIELDS: readonly SellerField[] = ['photos'];

export const SELLER_LABEL_KEYS: Record<SellerField, MessageKey> = {
  make: 'seller.field.make',
  model: 'seller.field.model',
  trim: 'seller.field.trim',
  year: 'seller.field.year',
  mileageKm: 'seller.field.mileageKm',
  vin: 'seller.field.vin',
  color: 'seller.field.color',
  bodyType: 'seller.field.bodyType',
  transmission: 'seller.field.transmission',
  fuelType: 'seller.field.fuelType',
  location: 'seller.field.location',
  description: 'seller.field.description',
  askingPrice: 'seller.field.askingPrice',
  currency: 'seller.field.currency',
  photos: 'seller.field.photos'
};

export const SELLER_EMPTY: SellerFormValues = {
  make: '',
  model: '',
  trim: '',
  year: '',
  mileageKm: '',
  vin: '',
  color: '',
  bodyType: '',
  transmission: '',
  fuelType: '',
  location: '',
  description: '',
  askingPrice: '',
  currency: SELLER_DEFAULT_CURRENCY
};

export interface SellerStagedPhoto {
  /** Opaque upload id returned by the API; kept in memory only, never in drafts. */
  uploadId: string;
  originalName: string;
  width: number;
  height: number;
  slot: SellerPhotoSlot;
}

export interface SellerCompletenessItem {
  key: MessageKey;
  /** Required items block submission; optional items are quality suggestions. */
  required: boolean;
  done: boolean;
}

function clean(value: string): string {
  return value.trim();
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^-?\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

function parseDecimal(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function normalizeSellerVin(value: string): string {
  return value.trim().replace(/[\s-]+/g, '').toUpperCase();
}

/** Detects card-like or secret content across all seller-authored text fields. */
export function hasSensitiveSellerContent(values: SellerFormValues): boolean {
  return SELLER_FORM_FIELDS.some((field) => {
    const value = values[field];
    return containsSalesCardData(value) || containsSalesSecret(value);
  });
}

/** Client validation mirroring the Commerce seller submission contract. */
export function validateSellerValues(
  values: SellerFormValues,
  photos: readonly SellerStagedPhoto[],
  nowYear: number = new Date().getFullYear()
): FieldErrors {
  const errors: FieldErrors = {};
  const make = clean(values.make);
  const model = clean(values.model);
  const trim = clean(values.trim);
  const color = clean(values.color);
  const location = clean(values.location);
  const description = clean(values.description);
  const vin = normalizeSellerVin(values.vin);
  const currency = clean(values.currency).toUpperCase();

  if (!make) errors.make = 'seller.error.makeRequired';
  else if (make.length > 80) errors.make = 'seller.error.makeTooLong';

  if (!model) errors.model = 'seller.error.modelRequired';
  else if (model.length > 80) errors.model = 'seller.error.modelTooLong';

  if (trim.length > 80) errors.trim = 'seller.error.tooLong';

  const year = parseInteger(values.year);
  if (year === null) errors.year = 'seller.error.yearRequired';
  else if (!Number.isInteger(year) || year < SELLER_MIN_YEAR || year > Math.min(SELLER_MAX_YEAR, nowYear + 1)) {
    errors.year = 'seller.error.yearInvalid';
  }

  const mileage = parseInteger(values.mileageKm);
  if (mileage !== null && (!Number.isInteger(mileage) || mileage < 0 || mileage > SELLER_MAX_MILEAGE)) {
    errors.mileageKm = 'seller.error.mileageInvalid';
  }

  if (vin && (vin.length !== SELLER_VIN_LENGTH || !/^[A-Z0-9]+$/.test(vin) || /[IOQ]/.test(vin))) {
    errors.vin = 'seller.error.vinInvalid';
  }

  if (color.length > 40) errors.color = 'seller.error.tooLong';
  if (location.length > 120) errors.location = 'seller.error.tooLong';
  if (description.length > SELLER_MAX_DESCRIPTION) errors.description = 'seller.error.descriptionTooLong';

  const price = parseDecimal(values.askingPrice);
  if (price !== null && (Number.isNaN(price) || price < 0 || price > SELLER_MAX_PRICE)) {
    errors.askingPrice = 'seller.error.priceInvalid';
  }

  if (!/^[A-Z]{3}$/.test(currency)) {
    errors.currency = 'seller.error.currencyInvalid';
  }

  // Card-like data is reported before generic secret markers, matching the sales contract.
  for (const field of SELLER_FORM_FIELDS) {
    if (containsSalesCardData(values[field])) {
      errors[field] = 'seller.error.cardRejected';
    }
  }
  for (const field of SELLER_FORM_FIELDS) {
    if (!errors[field] && containsSalesSecret(values[field])) {
      errors[field] = 'seller.error.prohibitedContent';
    }
  }

  if (photos.length < SELLER_MIN_PHOTOS) errors.photos = 'seller.error.photosMinimum';
  else if (photos.length > SELLER_MAX_PHOTOS) errors.photos = 'seller.error.photosMaximum';
  else if (!photos.some((photo) => photo.slot === 'front')) errors.photos = 'seller.error.frontRequired';

  return errors;
}

/** Checks only one wizard step while keeping the same contract rules. */
export function validateSellerStep(
  step: number,
  values: SellerFormValues,
  photos: readonly SellerStagedPhoto[]
): FieldErrors {
  const all = validateSellerValues(values, photos);
  const fields = step === 0 ? SELLER_VEHICLE_FIELDS : step === 1 ? SELLER_PHOTO_FIELDS : SELLER_FIELD_ORDER;
  const subset: FieldErrors = {};
  for (const field of fields) {
    if (all[field]) subset[field] = all[field];
  }
  return subset;
}

/**
 * Builds the exact create payload. Photo order is the explicit form order (cover first),
 * which the seller controls with the keyboard-accessible reorder buttons; the initial
 * slot assignment follows the suggested checklist order.
 */
export function buildSellerPayload(
  values: SellerFormValues,
  photos: readonly SellerStagedPhoto[]
): CreateSellerSubmissionInput {
  const year = parseInteger(values.year) ?? 0;
  const mileage = parseInteger(values.mileageKm);
  const price = parseDecimal(values.askingPrice);
  const vin = normalizeSellerVin(values.vin);
  const optional = (value: string): string | null => clean(value) || null;
  const photoInputs: SellerSubmissionPhotoInput[] = photos.map((photo, index) => ({
    uploadId: photo.uploadId,
    slot: photo.slot,
    sortOrder: index
  }));

  return {
    make: clean(values.make),
    model: clean(values.model),
    trim: optional(values.trim),
    year,
    mileageKm: mileage === null || Number.isNaN(mileage) ? null : mileage,
    vin: vin || null,
    color: optional(values.color),
    bodyType: optional(values.bodyType),
    transmission: optional(values.transmission),
    fuelType: optional(values.fuelType),
    location: optional(values.location),
    description: optional(values.description),
    askingPrice: price === null || Number.isNaN(price) ? null : price,
    currency: clean(values.currency).toUpperCase() || SELLER_DEFAULT_CURRENCY,
    photos: photoInputs
  };
}

/** Mirrors `SellerSubmission` completeness suggestions without inventing AI hints. */
export function sellerCompleteness(
  values: SellerFormValues,
  photos: readonly SellerStagedPhoto[]
): SellerCompletenessItem[] {
  const vin = normalizeSellerVin(values.vin);
  const vinValid =
    vin.length === SELLER_VIN_LENGTH && /^[A-Z0-9]+$/.test(vin) && !/[IOQ]/.test(vin);
  return [
    { key: 'seller.completeness.make', required: true, done: Boolean(clean(values.make)) },
    { key: 'seller.completeness.model', required: true, done: Boolean(clean(values.model)) },
    { key: 'seller.completeness.year', required: true, done: parseInteger(values.year) !== null },
    {
      key: 'seller.completeness.frontPhoto',
      required: true,
      done: photos.some((photo) => photo.slot === 'front')
    },
    {
      key: 'seller.completeness.minPhotos',
      required: true,
      done: photos.length >= SELLER_MIN_PHOTOS
    },
    { key: 'seller.completeness.vin', required: false, done: vinValid },
    { key: 'seller.completeness.mileage', required: false, done: parseInteger(values.mileageKm) !== null },
    { key: 'seller.completeness.price', required: false, done: parseDecimal(values.askingPrice) !== null },
    { key: 'seller.completeness.description', required: false, done: Boolean(clean(values.description)) },
    { key: 'seller.completeness.location', required: false, done: Boolean(clean(values.location)) },
    { key: 'seller.completeness.color', required: false, done: Boolean(clean(values.color)) },
    { key: 'seller.completeness.fuelType', required: false, done: Boolean(values.fuelType) }
  ];
}

const SELLER_SERVER_MAP: ServerErrorMap = {
  'seller_submission.owner_required': { field: null, key: 'seller.error.failed' },
  'seller_submission.make_required': { field: 'make', key: 'seller.error.makeRequired' },
  'seller_submission.model_required': { field: 'model', key: 'seller.error.modelRequired' },
  'seller_submission.name_too_long': { field: null, key: 'seller.error.nameTooLong' },
  'seller_submission.year_invalid': { field: 'year', key: 'seller.error.yearInvalid' },
  'seller_submission.mileage_invalid': { field: 'mileageKm', key: 'seller.error.mileageInvalid' },
  'seller_submission.vin_invalid': { field: 'vin', key: 'seller.error.vinInvalid' },
  'seller_submission.details_too_long': { field: null, key: 'seller.error.tooLong' },
  'seller_submission.asking_price_invalid': { field: 'askingPrice', key: 'seller.error.priceInvalid' },
  'seller_submission.currency_invalid': { field: 'currency', key: 'seller.error.currencyInvalid' },
  'seller_submission.photos.minimum': { field: 'photos', key: 'seller.error.photosMinimum' },
  'seller_submission.photos.maximum': { field: 'photos', key: 'seller.error.photosMaximum' },
  'seller_submission.photos.front_required': { field: 'photos', key: 'seller.error.frontRequired' },
  'seller_submission.photo.duplicate_upload': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.sort_order_invalid': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.upload_not_found': { field: 'photos', key: 'seller.error.photoExpired' },
  'seller_submission.photo.slot_invalid': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.metadata_invalid': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.file_required': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.name_required': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.required': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.too_large': { field: 'photos', key: 'seller.error.photoTooLarge' },
  'seller_submission.photo.empty': { field: 'photos', key: 'seller.error.photoInvalid' },
  'seller_submission.photo.limit': { field: 'photos', key: 'seller.error.photoLimit' },
  'seller_submission.photo.unsupported': { field: 'photos', key: 'seller.error.photoUnsupported' },
  'seller_submission.reviewer_required': { field: null, key: 'seller.error.forbidden' },
  'seller_submission.reason_required': { field: null, key: 'seller.error.reasonRequired' },
  'seller_submission.reason_too_long': { field: null, key: 'seller.error.reasonTooLong' },
  'seller_submission.not_reviewable': { field: null, key: 'seller.error.notReviewable' },
  'seller_submission.not_withdrawable': { field: null, key: 'seller.error.notWithdrawable' },
  'seller_submission.not_owner': { field: null, key: 'seller.error.notFound' },
  'seller_submission.precondition_required': { field: null, key: 'seller.error.preconditionRequired' },
  'seller_submission.version_conflict': { field: null, key: 'seller.error.versionConflict' },
  'seller_submission.not_found': { field: null, key: 'seller.error.notFound' }
};

const SELLER_FIELD_ALIASES: Record<string, string> = {
  Make: 'make',
  make: 'make',
  Model: 'model',
  model: 'model',
  Trim: 'trim',
  trim: 'trim',
  Year: 'year',
  year: 'year',
  MileageKm: 'mileageKm',
  mileageKm: 'mileageKm',
  Vin: 'vin',
  vin: 'vin',
  Color: 'color',
  color: 'color',
  BodyType: 'bodyType',
  bodyType: 'bodyType',
  Transmission: 'transmission',
  transmission: 'transmission',
  FuelType: 'fuelType',
  fuelType: 'fuelType',
  Location: 'location',
  location: 'location',
  Description: 'description',
  description: 'description',
  AskingPrice: 'askingPrice',
  askingPrice: 'askingPrice',
  Currency: 'currency',
  currency: 'currency',
  Photos: 'photos',
  photos: 'photos'
};

/** Maps seller submission ProblemDetails to field/form message keys. */
export function parseSellerProblem(problem: ProblemDetails | undefined): ParsedFormErrors {
  return parseServerProblem(problem, {
    codeMap: SELLER_SERVER_MAP,
    fieldAliases: SELLER_FIELD_ALIASES,
    fallbackKey: 'seller.error.failed'
  });
}

export interface SellerActionFailure {
  key: MessageKey;
  /** Stale/missing precondition or concurrent write: refresh before retrying. */
  conflict: boolean;
  refresh: boolean;
  notFound: boolean;
}

/**
 * Normalizes seller submission/photo/withdraw failures into a message key and recovery hint.
 * 412/409/428 never trigger a blind retry; callers reload the latest detail/list instead.
 */
export function sellerActionError(error: unknown): SellerActionFailure {
  if (!(error instanceof ApiError)) {
    return { key: 'seller.error.network', conflict: false, refresh: false, notFound: false };
  }
  if (error.status === 401 || error.status === 403) {
    return { key: 'seller.error.forbidden', conflict: false, refresh: false, notFound: false };
  }
  if (error.status === 404) {
    return { key: 'seller.error.notFound', conflict: false, refresh: true, notFound: true };
  }
  if (error.status === 428) {
    return { key: 'seller.error.preconditionRequired', conflict: true, refresh: true, notFound: false };
  }
  if (error.status === 412) {
    return { key: 'seller.error.versionConflict', conflict: true, refresh: true, notFound: false };
  }
  if (error.status === 409) {
    return { key: 'seller.error.conflict', conflict: true, refresh: true, notFound: false };
  }
  const parsed = parseSellerProblem(error.problem);
  const key = parsed.formError ?? Object.values(parsed.fieldErrors)[0] ?? 'seller.error.failed';
  return { key, conflict: false, refresh: false, notFound: false };
}
