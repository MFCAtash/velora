import type { ProblemDetails } from '../api/sdk';
import type { MessageKey } from '../i18n/messages';

/**
 * Shared form validation foundation (F2 capability 28).
 *
 * Client rules mirror the server contracts:
 * - Alert rules: `UserDiscoveryValidator.RequireName` / `SanitizeSavedSearchParams`.
 * - Purchase requests: `SalesService.CreatePurchaseRequestAsync` and its prohibited-content helpers.
 *
 * Server responses are RFC 9457 `ProblemDetails` (ADR-020). Some endpoints return
 * `errors` dictionaries (`Results.ValidationProblem`), while domain results carry a
 * stable `code` without field mapping; both shapes are normalized to field message keys.
 */

export type FieldErrors = Record<string, MessageKey>;

export interface FieldErrorSummaryItem {
  field: string;
  labelKey: MessageKey;
  messageKey: MessageKey;
}

export interface ParsedFormErrors {
  fieldErrors: FieldErrors;
  formError: MessageKey | null;
}

export interface ServerErrorEntry {
  field: string | null;
  key: MessageKey;
}

export type ServerErrorMap = Record<string, ServerErrorEntry>;

export interface ServerProblemParserOptions {
  codeMap: ServerErrorMap;
  /** Maps a raw code (e.g. `params.brand.prohibitedContent`) to an entry. */
  resolveCode?: (code: string) => ServerErrorEntry | null;
  /** Maps a raw `errors` dictionary key to a known field name. */
  fieldAliases?: Record<string, string>;
  fallbackKey?: MessageKey;
}

// Mirrors UserDiscoveryValidator (Catalog alerts / saved searches).
const ALERT_EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const ALERT_PHONE_PATTERN = /(?<!\d)(?:\+?\d[\s-]?){7,15}(?!\d)/;
const ALERT_CARD_PATTERN = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/;
const ALERT_SECRET_PATTERN =
  /(?:BEGIN (?:RSA|OPENSSH|EC|PGP) PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[baprs]-|sk-[A-Za-z0-9]{20,})/i;

// Mirrors SalesService (Commerce purchase requests).
const SALES_CARD_PATTERN = /\b(?:\d[ -]*?){13,19}\b/;
const SALES_SECRET_MARKERS = [
  'cvv',
  'cvc',
  'cardnumber',
  'pan:',
  'password=',
  'api_key',
  'apikey',
  'secret=',
  'private key',
  'BEGIN PRIVATE KEY',
  'BEGIN RSA PRIVATE KEY'
] as const;

export const ALERT_RULE_NAME_MAX = 80;
export const ALERT_RULE_PARAM_MAX = 120;
export const PURCHASE_NAME_MAX = 120;
export const PURCHASE_EMAIL_MAX = 320;
export const PURCHASE_PHONE_MAX = 32;
export const PURCHASE_NOTE_MAX = 2000;
export const PURCHASE_VEHICLE_MAX = 200;

export interface AlertRuleFormValues extends Record<string, unknown> {
  name: string;
  query: string;
  brand: string;
  bodyType: string;
  fuelType: string;
  isActive: boolean;
}

export type AlertRuleTextField = 'name' | 'query' | 'brand' | 'bodyType' | 'fuelType';

export const ALERT_RULE_FIELDS = [
  'name',
  'query',
  'brand',
  'bodyType',
  'fuelType',
  'isActive'
] as const satisfies readonly (keyof AlertRuleFormValues)[];

export const ALERT_RULE_PARAM_FIELDS = ['query', 'brand', 'bodyType', 'fuelType'] as const;
export const ALERT_RULE_FIELD_ORDER: readonly AlertRuleTextField[] = [
  'name',
  'query',
  'brand',
  'bodyType',
  'fuelType'
];

export const ALERT_RULE_LABEL_KEYS: Record<AlertRuleTextField, MessageKey> = {
  name: 'alerts.ruleName',
  query: 'filter.search.label',
  brand: 'filter.suggestion.brand',
  bodyType: 'filter.bodyType',
  fuelType: 'filter.fuelType'
};

/** Param names accepted by the alert/saved-search contract mapped to form fields. */
export const ALERT_RULE_PARAM_TO_FIELD: Record<string, AlertRuleTextField> = {
  search: 'query',
  brand: 'brand',
  bodyType: 'bodyType',
  fuelType: 'fuelType'
};

/** Param names accepted by `UserDiscoveryLimits.SavedSearchKeys`. */
export const ALERT_RULE_PARAM_KEYS = ['brand', 'search', 'bodyType', 'fuelType', 'sort', 'view'] as const;

export const ALERT_RULE_EMPTY: AlertRuleFormValues = {
  name: '',
  query: '',
  brand: '',
  bodyType: '',
  fuelType: '',
  isActive: true
};

export interface PurchaseRequestFormValues extends Record<string, unknown> {
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  note: string;
}

export type PurchaseRequestField =
  | 'vehicleId'
  | 'customerName'
  | 'customerEmail'
  | 'customerPhone'
  | 'note';

export const PURCHASE_REQUEST_FIELDS = [
  'vehicleId',
  'customerName',
  'customerEmail',
  'customerPhone',
  'note'
] as const satisfies readonly PurchaseRequestField[];

export const PURCHASE_REQUEST_FIELD_ORDER: readonly PurchaseRequestField[] = [
  'vehicleId',
  'customerName',
  'customerEmail',
  'customerPhone',
  'note'
];

export const PURCHASE_REQUEST_LABEL_KEYS: Record<PurchaseRequestField, MessageKey> = {
  vehicleId: 'sales.vehicle',
  customerName: 'sales.name',
  customerEmail: 'auth.email',
  customerPhone: 'sales.phone',
  note: 'sales.note'
};

export const PURCHASE_REQUEST_EMPTY: PurchaseRequestFormValues = {
  vehicleId: '',
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  note: ''
};

/** Alerts contract: rejects email, phone, card-like sequences and secrets. */
export function containsProhibitedAlertContent(value: string): boolean {
  if (!value) return false;
  return (
    ALERT_EMAIL_PATTERN.test(value) ||
    ALERT_PHONE_PATTERN.test(value) ||
    ALERT_CARD_PATTERN.test(value) ||
    ALERT_SECRET_PATTERN.test(value)
  );
}

/** Sales contract: rejects card-like sequences (before secret markers). */
export function containsSalesCardData(value: string): boolean {
  return Boolean(value) && SALES_CARD_PATTERN.test(value);
}

/** Sales contract: rejects secret markers (case-insensitive). */
export function containsSalesSecret(value: string): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  return SALES_SECRET_MARKERS.some((marker) => lower.includes(marker.toLowerCase()));
}

/** Sales form content guard: card numbers or secrets are never accepted or drafted. */
export function hasSensitiveSalesContent(values: PurchaseRequestFormValues): boolean {
  const fields: readonly string[] = [
    values.customerName,
    values.customerEmail,
    values.customerPhone,
    values.note
  ];
  return fields.some((value) => containsSalesCardData(value) || containsSalesSecret(value));
}

/** Alerts draft guard: never persist email/phone/card/secret content in the cookie draft. */
export function hasProhibitedAlertContent(values: AlertRuleFormValues): boolean {
  const valuesToCheck: readonly string[] = [
    values.name,
    values.query,
    values.brand,
    values.bodyType,
    values.fuelType
  ];
  return valuesToCheck.some((value) => containsProhibitedAlertContent(value));
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

/** Mirrors `UserDiscoveryValidator.RequireName` + `SanitizeSavedSearchParams`. */
export function validateAlertRule(values: AlertRuleFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();

  if (!name) errors.name = 'form.error.alerts.nameRequired';
  else if (name.length > ALERT_RULE_NAME_MAX) errors.name = 'form.error.alerts.nameTooLong';
  else if (containsProhibitedAlertContent(name)) errors.name = 'form.error.alerts.prohibitedContent';

  for (const field of ALERT_RULE_PARAM_FIELDS) {
    const value = truncate(values[field].trim(), ALERT_RULE_PARAM_MAX);
    if (!value) continue;
    if (containsProhibitedAlertContent(value)) {
      errors[field] = 'form.error.alerts.prohibitedContent';
    }
  }

  return errors;
}

export interface AlertRulePayload {
  name: string;
  params: Record<string, string>;
  isActive: boolean;
}

/** Builds the exact create-rule payload the server contract expects. */
export function buildAlertRulePayload(values: AlertRuleFormValues): AlertRulePayload {
  const params: Record<string, string> = {};
  for (const field of ALERT_RULE_PARAM_FIELDS) {
    const clean = truncate(values[field].trim(), ALERT_RULE_PARAM_MAX);
    if (!clean) continue;
    const key = field === 'query' ? 'search' : field;
    params[key] = clean;
  }
  return { name: values.name.trim(), params, isActive: values.isActive };
}

/**
 * Mirrors `SalesService.CreatePurchaseRequestAsync`: `Trim` trims and truncates
 * to the domain maximum instead of rejecting, then validates required/format,
 * card-like sequences, secrets (email secrets-only) and the 13–19 digit phone rule.
 */
export function validatePurchaseRequest(values: PurchaseRequestFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const vehicleId = truncate(values.vehicleId.trim(), PURCHASE_VEHICLE_MAX);
  const name = truncate(values.customerName.trim(), PURCHASE_NAME_MAX);
  const email = truncate(values.customerEmail.trim(), PURCHASE_EMAIL_MAX);
  const phone = truncate(values.customerPhone.trim(), PURCHASE_PHONE_MAX);
  const note = truncate(values.note.trim(), PURCHASE_NOTE_MAX);

  if (!vehicleId) errors.vehicleId = 'form.error.sales.vehicleRequired';
  if (!name) errors.customerName = 'form.error.sales.nameRequired';
  if (!email || !email.includes('@') || /\s/.test(email)) {
    errors.customerEmail = 'form.error.sales.emailInvalid';
  }
  if (!phone) errors.customerPhone = 'form.error.sales.phoneRequired';

  // SalesService checks card-like sequences across name/phone/note before secret markers,
  // then applies the extra 13–19 digit phone rule, and finally checks email for secrets only.
  const cardFields: Array<[PurchaseRequestField, string]> = [
    ['customerName', name],
    ['customerPhone', phone],
    ['note', note]
  ];
  for (const [field, value] of cardFields) {
    if (containsSalesCardData(value)) {
      errors[field] = 'form.error.sales.cardRejected';
    }
  }
  for (const [field, value] of cardFields) {
    if (!errors[field] && containsSalesSecret(value)) {
      errors[field] = 'form.error.prohibitedContent';
    }
  }
  const phoneDigits = phone.replace(/\D/g, '');
  if (
    phoneDigits.length >= 13 &&
    phoneDigits.length <= 19 &&
    containsSalesCardData(phone) &&
    !errors.customerPhone
  ) {
    errors.customerPhone = 'form.error.sales.cardRejected';
  }
  if (!errors.customerEmail && containsSalesSecret(email)) {
    errors.customerEmail = 'form.error.prohibitedContent';
  }

  return errors;
}

export interface PurchaseRequestPayload {
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  note: string | null;
}

/** Builds the exact purchase-request payload the server contract expects. */
export function buildPurchaseRequestPayload(values: PurchaseRequestFormValues): PurchaseRequestPayload {
  const note = truncate(values.note.trim(), PURCHASE_NOTE_MAX);
  return {
    vehicleId: truncate(values.vehicleId.trim(), PURCHASE_VEHICLE_MAX),
    customerName: truncate(values.customerName.trim(), PURCHASE_NAME_MAX),
    customerEmail: truncate(values.customerEmail.trim(), PURCHASE_EMAIL_MAX),
    customerPhone: truncate(values.customerPhone.trim(), PURCHASE_PHONE_MAX),
    note: note || null
  };
}

export function firstErrorField(
  errors: FieldErrors,
  order: readonly string[]
): string | null {
  for (const field of order) {
    if (errors[field]) return field;
  }
  return Object.keys(errors)[0] ?? null;
}

export function formFieldId(prefix: string, field: string): string {
  return `${prefix}-${field}`;
}

export function formErrorId(prefix: string, field: string): string {
  return `${prefix}-${field}-error`;
}

/** Focuses one field by id and scrolls it into view without smooth motion. */
export function focusFormField(prefix: string, field: string): void {
  if (typeof document === 'undefined') return;
  const element = document.getElementById(formFieldId(prefix, field));
  if (!(element instanceof HTMLElement)) return;
  element.focus();
  if (typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ block: 'nearest' });
  }
}

/**
 * Moves focus to the first invalid field (and scrolls it into view without
 * smooth motion). Returns the focused field name, or null when none matched.
 */
export function focusFirstErrorField(
  prefix: string,
  errors: FieldErrors,
  order: readonly string[]
): string | null {
  const field = firstErrorField(errors, order);
  if (field) focusFormField(prefix, field);
  return field;
}

export function buildFieldErrorSummary(
  errors: FieldErrors,
  order: readonly string[],
  labels: Record<string, MessageKey>
): FieldErrorSummaryItem[] {
  const items: FieldErrorSummaryItem[] = [];
  const seen = new Set<string>();
  const append = (field: string) => {
    const messageKey = errors[field];
    if (!messageKey || seen.has(field)) return;
    const labelKey = labels[field] ?? 'form.error.fieldFallback';
    seen.add(field);
    items.push({ field, labelKey, messageKey });
  };
  for (const field of order) append(field);
  for (const field of Object.keys(errors)) append(field);
  return items;
}

function collectErrorCodes(problem: ProblemDetails | undefined): string[] {
  if (!problem) return [];
  const codes: string[] = [];
  if (problem.code && typeof problem.code === 'string') codes.push(problem.code);
  if (problem.errors && typeof problem.errors === 'object') {
    for (const values of Object.values(problem.errors)) {
      if (!Array.isArray(values)) continue;
      for (const value of values) {
        if (typeof value === 'string' && value.trim()) codes.push(value.trim());
      }
    }
  }
  return codes;
}

export function parseServerProblem(
  problem: ProblemDetails | undefined,
  options: ServerProblemParserOptions
): ParsedFormErrors {
  const fieldErrors: FieldErrors = {};
  let formError: MessageKey | null = null;
  const codes = collectErrorCodes(problem);

  for (const rawCode of codes) {
    const entry = options.codeMap[rawCode] ?? options.resolveCode?.(rawCode) ?? null;
    if (entry) {
      if (entry.field) {
        if (!fieldErrors[entry.field]) fieldErrors[entry.field] = entry.key;
      } else if (!formError) {
        formError = entry.key;
      }
      continue;
    }

    // Some validation dictionaries use the field name as the key and a free-text
    // message as the value; map the key when it is a known field alias.
    const alias = options.fieldAliases?.[rawCode];
    if (alias && !fieldErrors[alias]) {
      fieldErrors[alias] = options.fallbackKey ?? 'form.error.invalid';
    }
  }

  // A `errors` key may be a known field name while its message is not a mapped code.
  // Skip entries whose messages already resolved above (e.g. the alerts endpoint puts
  // `params.brand.prohibitedContent` under `errors["value"]`; the alias `value -> name`
  // must not add a bogus name error on top of the resolved brand error).
  if (problem?.errors && typeof problem.errors === 'object') {
    for (const [rawField, values] of Object.entries(problem.errors)) {
      const list = Array.isArray(values)
        ? values.filter((value): value is string => typeof value === 'string')
        : [];
      const anyResolved = list.some((value) => {
        const code = value.trim();
        return Boolean(options.codeMap[code] ?? options.resolveCode?.(code));
      });
      if (anyResolved) continue;
      const field = options.fieldAliases?.[rawField] ?? options.fieldAliases?.[rawField.toLowerCase()];
      if (!field || fieldErrors[field]) continue;
      if (list.length > 0) fieldErrors[field] = options.fallbackKey ?? 'form.error.invalid';
    }
  }

  return { fieldErrors, formError };
}

const ALERT_RULE_SERVER_MAP: ServerErrorMap = {
  'name.empty': { field: 'name', key: 'form.error.alerts.nameRequired' },
  'name.tooLong': { field: 'name', key: 'form.error.alerts.nameTooLong' },
  'name.prohibitedContent': { field: 'name', key: 'form.error.alerts.prohibitedContent' },
  'alerts.tooManyRules': { field: null, key: 'form.error.alerts.tooManyRules' },
  'alerts.notOwned': { field: null, key: 'form.error.invalid' }
};

const ALERT_RULE_FIELD_ALIASES: Record<string, string> = {
  value: 'name',
  name: 'name',
  query: 'query',
  search: 'query',
  brand: 'brand',
  bodyType: 'bodyType',
  fuelType: 'fuelType'
};

/** Maps alert-rule ProblemDetails to field/form message keys. */
export function parseAlertRuleProblem(problem: ProblemDetails | undefined): ParsedFormErrors {
  return parseServerProblem(problem, {
    codeMap: ALERT_RULE_SERVER_MAP,
    fieldAliases: ALERT_RULE_FIELD_ALIASES,
    fallbackKey: 'form.error.invalid',
    resolveCode: (code) => {
      const paramsMatch = /^params\.([A-Za-z]+)\.prohibitedContent$/.exec(code);
      if (paramsMatch) {
        const param = paramsMatch[1] ?? '';
        const field = ALERT_RULE_PARAM_TO_FIELD[param];
        if (field) return { field, key: 'form.error.alerts.prohibitedContent' };
      }
      const directMatch = /^([A-Za-z]+)\.prohibitedContent$/.exec(code);
      if (directMatch) {
        const raw = directMatch[1] ?? '';
        const field =
          raw === 'name' ? 'name' : ALERT_RULE_PARAM_TO_FIELD[raw] ?? (raw as AlertRuleTextField | undefined);
        if (field) return { field, key: 'form.error.alerts.prohibitedContent' };
      }
      return null;
    }
  });
}

const PURCHASE_REQUEST_SERVER_MAP: ServerErrorMap = {
  'purchase_request.required': { field: null, key: 'form.error.sales.requestInvalid' },
  'purchase_request.vehicle_required': { field: 'vehicleId', key: 'form.error.sales.vehicleRequired' },
  'purchase_request.vehicle_not_found': { field: 'vehicleId', key: 'form.error.sales.vehicleNotFound' },
  'purchase_request.concept_not_sellable': { field: 'vehicleId', key: 'form.error.sales.conceptNotSellable' },
  'purchase_request.name_required': { field: 'customerName', key: 'form.error.sales.nameRequired' },
  'purchase_request.email_invalid': { field: 'customerEmail', key: 'form.error.sales.emailInvalid' },
  'purchase_request.phone_required': { field: 'customerPhone', key: 'form.error.sales.phoneRequired' },
  'purchase_request.card_data_rejected': { field: null, key: 'form.error.sales.cardRejected' },
  'purchase_request.prohibited_content': { field: null, key: 'form.error.prohibitedContent' }
};

const PURCHASE_REQUEST_FIELD_ALIASES: Record<string, string> = {
  value: 'customerName',
  vehicleId: 'vehicleId',
  customerName: 'customerName',
  customerEmail: 'customerEmail',
  customerPhone: 'customerPhone',
  note: 'note'
};

/**
 * Maps purchase-request ProblemDetails to field/form message keys. Card/secret
 * rejection codes carry no field name, so the current values are re-checked
 * with the mirrored client rules to focus the offending input when possible.
 */
export function parsePurchaseRequestProblem(
  problem: ProblemDetails | undefined,
  values?: PurchaseRequestFormValues
): ParsedFormErrors {
  const parsed = parseServerProblem(problem, {
    codeMap: PURCHASE_REQUEST_SERVER_MAP,
    fieldAliases: PURCHASE_REQUEST_FIELD_ALIASES,
    fallbackKey: 'form.error.invalid'
  });

  const codes = collectErrorCodes(problem);
  const cardRejected = codes.includes('purchase_request.card_data_rejected');
  const secretRejected = codes.includes('purchase_request.prohibited_content');
  if ((cardRejected || secretRejected) && values) {
    const clientErrors = validatePurchaseRequest(values);
    let located = false;
    for (const field of ['customerName', 'customerPhone', 'note', 'customerEmail'] as const) {
      const key = clientErrors[field];
      if (!key) continue;
      if (cardRejected && key === 'form.error.sales.cardRejected') {
        parsed.fieldErrors[field] = key;
        located = true;
      } else if (secretRejected && key === 'form.error.prohibitedContent') {
        parsed.fieldErrors[field] = key;
        located = true;
      }
    }
    if (located) parsed.formError = null;
  }

  return parsed;
}
