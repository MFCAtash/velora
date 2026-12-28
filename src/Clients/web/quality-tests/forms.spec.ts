import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import {
  ALERT_RULE_DRAFT_COOKIE,
  ALERT_RULE_DRAFT_KEY,
  DRAFT_TTL_MS,
  DRAFT_VERSION,
  createCookieDraftStore,
  createMemoryDraftStore,
  memoryDraftStore,
  parseDraftEnvelope,
  resetDraftPreferences,
  sanitizeDraftData,
  serializeDraftEnvelope,
  type DraftEnvelope
} from '../src/forms/formDraft';
import { clearSubmissionKey, stableIdempotencyKey } from '../src/forms/formSubmission';
import { createServerDraftTransport } from '../src/forms/serverDraftTransport';
import { ApiError, type ApiResponse, type FormDraftDto } from '../src/api/sdk';
import {
  ALERT_RULE_EMPTY,
  ALERT_RULE_FIELDS,
  ALERT_RULE_FIELD_ORDER,
  ALERT_RULE_LABEL_KEYS,
  PURCHASE_REQUEST_EMPTY,
  PURCHASE_REQUEST_FIELD_ORDER,
  PURCHASE_REQUEST_LABEL_KEYS,
  buildAlertRulePayload,
  buildFieldErrorSummary,
  buildPurchaseRequestPayload,
  containsProhibitedAlertContent,
  hasProhibitedAlertContent,
  hasSensitiveSalesContent,
  parseAlertRuleProblem,
  parsePurchaseRequestProblem,
  validateAlertRule,
  validatePurchaseRequest,
  type PurchaseRequestFormValues
} from '../src/forms/formValidation';
import { BASE_URL, applyFixedTheme, waitForStablePage } from './support';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOCK_FAIL_COOKIE = 'velora_mock_fail';
const MOCK_STAFF_COOKIE = 'velora_mock_staff';
const STAFF_USER_ID = '00000000-0000-0000-0000-000000000001';

type FailMode =
  | 'none'
  | 'alerts'
  | 'alerts-toomany'
  | 'alerts-name-prohibited'
  | 'alerts-brand-prohibited'
  | 'sales'
  | 'sales-email'
  | 'sales-card'
  | 'sales-vehicle';

const VALID_PURCHASE: PurchaseRequestFormValues = {
  vehicleId: 'bmw-m5-g90-2026',
  customerName: 'Test Customer',
  customerEmail: 'customer@example.com',
  customerPhone: '+10000000000',
  note: ''
};

async function expectNoBlockingAxe(page: Page, label: string, includeSelector?: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (includeSelector) builder.include(includeSelector);
  const results = await builder.analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  );
  expect(
    blocking.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary
      }))
    })),
    `serious/critical violations on ${label}`
  ).toEqual([]);
}

async function setMockCookie(context: BrowserContext, name: string, value: string): Promise<void> {
  await context.addCookies([{ name, value, url: BASE_URL }]);
}

async function staffSession(context: BrowserContext): Promise<void> {
  await setMockCookie(context, MOCK_STAFF_COOKIE, '1');
}

async function setFailMode(context: BrowserContext, mode: FailMode): Promise<void> {
  await setMockCookie(context, MOCK_FAIL_COOKIE, mode);
}

function encodedJson(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
}

async function cookieValue(context: BrowserContext, name: string): Promise<string | null> {
  const cookies = await context.cookies(BASE_URL);
  return cookies.find((cookie) => cookie.name === name)?.value ?? null;
}

async function readAlertDraft(
  context: BrowserContext
): Promise<DraftEnvelope<Record<string, unknown>> | null> {
  const raw = await cookieValue(context, ALERT_RULE_DRAFT_COOKIE);
  if (!raw) return null;
  return JSON.parse(decodeURIComponent(raw)) as DraftEnvelope<Record<string, unknown>>;
}

async function seedAlertDraft(
  context: BrowserContext,
  owner: string,
  overrides: Partial<DraftEnvelope<Record<string, unknown>>> = {}
): Promise<void> {
  const now = Date.now();
  const envelope: DraftEnvelope<Record<string, unknown>> = {
    version: DRAFT_VERSION,
    key: ALERT_RULE_DRAFT_KEY,
    owner,
    updatedAt: now,
    expiresAt: now + DRAFT_TTL_MS,
    data: { ...ALERT_RULE_EMPTY, name: 'Seeded draft' },
    ...overrides
  };
  await context.addCookies([
    { name: ALERT_RULE_DRAFT_COOKIE, value: encodedJson(envelope), url: BASE_URL }
  ]);
}

async function installStorageWriteSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const scope = window as unknown as { __storageWrites?: number };
    scope.__storageWrites = 0;
    const proto = window.Storage?.prototype;
    if (!proto) return;
    const originalSet = proto.setItem;
    const originalRemove = proto.removeItem;
    const originalClear = proto.clear;
    const count = () => {
      scope.__storageWrites = (scope.__storageWrites ?? 0) + 1;
    };
    proto.setItem = function patched(this: Storage, key: string, value: string) {
      count();
      return originalSet.call(this, key, value);
    };
    proto.removeItem = function patched(this: Storage, key: string) {
      count();
      return originalRemove.call(this, key);
    };
    proto.clear = function patched(this: Storage) {
      count();
      return originalClear.call(this);
    };
  });
}

async function storageWrites(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __storageWrites?: number }).__storageWrites ?? 0);
}

async function installIdempotencySpy(page: Page, urlPart: string, method: string): Promise<void> {
  await page.addInitScript(
    ({ urlPart: targetUrl, method: targetMethod }) => {
      const scope = window as unknown as { __idempotencyKeys?: string[] };
      scope.__idempotencyKeys = [];
      const original = window.fetch.bind(window);
      window.fetch = function patched(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const verb = (
          init?.method ?? (input instanceof Request ? input.method : 'GET')
        ).toUpperCase();
        if (url.includes(targetUrl) && verb === targetMethod) {
          const headers = new Headers(
            init?.headers ?? (input instanceof Request ? input.headers : undefined)
          );
          const key = headers.get('Idempotency-Key');
          if (key) scope.__idempotencyKeys!.push(key);
        }
        return original(input, init);
      } as typeof window.fetch;
    },
    { urlPart, method }
  );
}

async function idempotencyKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __idempotencyKeys?: string[] }).__idempotencyKeys ?? []
  );
}

async function openAlerts(page: Page, context: BrowserContext): Promise<Locator> {
  await staffSession(context);
  await applyFixedTheme(page);
  await page.goto('/en/alerts');
  await waitForStablePage(page);
  await expect(page.locator('.account-email')).toBeVisible();
  const form = page.locator('.alerts-create');
  await expect(form).toBeVisible();
  return form;
}

async function openSales(page: Page, context: BrowserContext): Promise<Locator> {
  await staffSession(context);
  await applyFixedTheme(page);
  await page.goto('/en/sales');
  await waitForStablePage(page);
  await expect(page.locator('.account-email')).toBeVisible();
  const form = page.locator('.sales-grid form.auth-form').first();
  await expect(form).toBeVisible();
  await expect(form.locator('select option[value="bmw-m5-g90-2026"]')).toHaveCount(1);
  return form;
}

async function fillPurchaseForm(
  page: Page,
  form: Locator,
  values: Partial<PurchaseRequestFormValues> = {}
): Promise<Locator> {
  await form.locator('select').selectOption(values.vehicleId ?? VALID_PURCHASE.vehicleId);
  await form
    .locator('input[type="text"]')
    .fill(values.customerName ?? VALID_PURCHASE.customerName);
  await form
    .locator('input[type="email"]')
    .fill(values.customerEmail ?? VALID_PURCHASE.customerEmail);
  await form
    .locator('input[type="tel"]')
    .fill(values.customerPhone ?? VALID_PURCHASE.customerPhone);
  await form.locator('textarea').fill(values.note ?? VALID_PURCHASE.note);
  return form.locator('.action-btn');
}

test.describe('forms pure validation, mapping and drafts', () => {
  test('validators mirror the alert and purchase server contracts', () => {
    expect(validateAlertRule(ALERT_RULE_EMPTY)).toEqual({
      name: 'form.error.alerts.nameRequired'
    });
    expect(validateAlertRule({ ...ALERT_RULE_EMPTY, name: 'x'.repeat(81) })).toEqual({
      name: 'form.error.alerts.nameTooLong'
    });
    expect(
      validateAlertRule({ ...ALERT_RULE_EMPTY, name: 'call +1 555 123 4567' })
    ).toEqual({ name: 'form.error.alerts.prohibitedContent' });
    expect(
      validateAlertRule({ ...ALERT_RULE_EMPTY, name: 'Weekend', brand: 'buy@example.com' })
    ).toEqual({ brand: 'form.error.alerts.prohibitedContent' });
    expect(
      validateAlertRule({
        ...ALERT_RULE_EMPTY,
        name: 'Weekend',
        query: 'm5',
        brand: 'BMW',
        bodyType: 'sedan',
        fuelType: 'hybrid'
      })
    ).toEqual({});
    expect(containsProhibitedAlertContent('AKIAIOSFODNN7EXAMPLE')).toBe(true);
    expect(containsProhibitedAlertContent('sk-1234567890abcdefghij')).toBe(true);
    expect(containsProhibitedAlertContent('BMW M5')).toBe(false);
    expect(hasProhibitedAlertContent({ ...ALERT_RULE_EMPTY, brand: '09121234567' })).toBe(true);

    expect(validatePurchaseRequest(PURCHASE_REQUEST_EMPTY)).toEqual({
      vehicleId: 'form.error.sales.vehicleRequired',
      customerName: 'form.error.sales.nameRequired',
      customerEmail: 'form.error.sales.emailInvalid',
      customerPhone: 'form.error.sales.phoneRequired'
    });
    expect(validatePurchaseRequest(VALID_PURCHASE)).toEqual({});
    expect(validatePurchaseRequest({ ...VALID_PURCHASE, customerEmail: 'not-an-email' })).toEqual({
      customerEmail: 'form.error.sales.emailInvalid'
    });
    expect(
      validatePurchaseRequest({ ...VALID_PURCHASE, customerPhone: '4111111111111111' })
    ).toEqual({ customerPhone: 'form.error.sales.cardRejected' });
    expect(
      validatePurchaseRequest({ ...VALID_PURCHASE, note: '4111 1111 1111 1111' })
    ).toEqual({ note: 'form.error.sales.cardRejected' });
    expect(validatePurchaseRequest({ ...VALID_PURCHASE, note: 'my cvv is 123' })).toEqual({
      note: 'form.error.prohibitedContent'
    });
    expect(
      validatePurchaseRequest({ ...VALID_PURCHASE, customerEmail: 'secret=abc@example.com' })
    ).toEqual({ customerEmail: 'form.error.prohibitedContent' });
    expect(hasSensitiveSalesContent({ ...VALID_PURCHASE, note: 'card 4111111111111111' })).toBe(true);
    expect(hasSensitiveSalesContent(VALID_PURCHASE)).toBe(false);

    expect(
      buildAlertRulePayload({
        ...ALERT_RULE_EMPTY,
        name: '  Weekend  ',
        query: ' m5 ',
        brand: 'BMW',
        fuelType: 'hybrid',
        isActive: false
      })
    ).toEqual({
      name: 'Weekend',
      params: { search: 'm5', brand: 'BMW', fuelType: 'hybrid' },
      isActive: false
    });
    expect(
      buildAlertRulePayload({ ...ALERT_RULE_EMPTY, name: 'Long', query: 'q'.repeat(200) }).params
        .search
    ).toHaveLength(120);
    expect(
      buildPurchaseRequestPayload({
        ...VALID_PURCHASE,
        vehicleId: ' bmw-m5-g90-2026 ',
        customerName: ' Test Customer ',
        note: '   '
      })
    ).toEqual({
      vehicleId: 'bmw-m5-g90-2026',
      customerName: 'Test Customer',
      customerEmail: 'customer@example.com',
      customerPhone: '+10000000000',
      note: null
    });
    expect(
      buildPurchaseRequestPayload({ ...VALID_PURCHASE, note: 'n'.repeat(2100) }).note
    ).toHaveLength(2000);
  });

  test('problem details map to field errors and form errors', () => {
    expect(
      parseAlertRuleProblem({ title: 'validation.failed', errors: { value: ['name.empty'] } })
    ).toEqual({
      fieldErrors: { name: 'form.error.alerts.nameRequired' },
      formError: null
    });
    // The alerts endpoint wraps param codes under `errors["value"]`; the `value`
    // alias must not add a bogus name error on top of the resolved brand error.
    expect(
      parseAlertRuleProblem({
        title: 'validation.failed',
        errors: { value: ['params.brand.prohibitedContent'] }
      })
    ).toEqual({
      fieldErrors: { brand: 'form.error.alerts.prohibitedContent' },
      formError: null
    });
    expect(
      parseAlertRuleProblem({
        title: 'validation.failed',
        errors: { value: ['name.prohibitedContent'] }
      })
    ).toEqual({
      fieldErrors: { name: 'form.error.alerts.prohibitedContent' },
      formError: null
    });
    expect(
      parseAlertRuleProblem({
        title: 'validation.failed',
        errors: { value: ['alerts.tooManyRules'] }
      })
    ).toEqual({ fieldErrors: {}, formError: 'form.error.alerts.tooManyRules' });
    expect(parseAlertRuleProblem({ code: 'name.empty' })).toEqual({
      fieldErrors: { name: 'form.error.alerts.nameRequired' },
      formError: null
    });
    expect(
      parseAlertRuleProblem({ title: 'validation.failed', errors: { name: ['free text'] } })
    ).toEqual({ fieldErrors: { name: 'form.error.invalid' }, formError: null });

    expect(parsePurchaseRequestProblem({ code: 'purchase_request.email_invalid' })).toEqual({
      fieldErrors: { customerEmail: 'form.error.sales.emailInvalid' },
      formError: null
    });
    expect(parsePurchaseRequestProblem({ code: 'purchase_request.vehicle_not_found' })).toEqual({
      fieldErrors: { vehicleId: 'form.error.sales.vehicleNotFound' },
      formError: null
    });
    expect(
      parsePurchaseRequestProblem(
        { code: 'purchase_request.card_data_rejected' },
        { ...VALID_PURCHASE, note: '4111 1111 1111 1111' }
      )
    ).toEqual({
      fieldErrors: { note: 'form.error.sales.cardRejected' },
      formError: null
    });
    expect(
      parsePurchaseRequestProblem({ code: 'purchase_request.card_data_rejected' }, VALID_PURCHASE)
    ).toEqual({ fieldErrors: {}, formError: 'form.error.sales.cardRejected' });
    expect(
      parsePurchaseRequestProblem(
        { code: 'purchase_request.prohibited_content' },
        { ...VALID_PURCHASE, customerEmail: 'secret=abc@example.com' }
      )
    ).toEqual({
      fieldErrors: { customerEmail: 'form.error.prohibitedContent' },
      formError: null
    });
    expect(parsePurchaseRequestProblem({ detail: 'Mock failure' })).toEqual({
      fieldErrors: {},
      formError: null
    });

    const summary = buildFieldErrorSummary(
      {
        customerEmail: 'form.error.sales.emailInvalid',
        customerName: 'form.error.sales.nameRequired'
      },
      PURCHASE_REQUEST_FIELD_ORDER,
      PURCHASE_REQUEST_LABEL_KEYS
    );
    expect(summary.map((item) => item.field)).toEqual(['customerName', 'customerEmail']);
    expect(summary[0]).toEqual({
      field: 'customerName',
      labelKey: 'sales.name',
      messageKey: 'form.error.sales.nameRequired'
    });
    expect(
      buildFieldErrorSummary(
        { brand: 'form.error.alerts.prohibitedContent' },
        ALERT_RULE_FIELD_ORDER,
        ALERT_RULE_LABEL_KEYS
      )
    ).toEqual([
      {
        field: 'brand',
        labelKey: 'filter.suggestion.brand',
        messageKey: 'form.error.alerts.prohibitedContent'
      }
    ]);
  });

  test('draft envelopes enforce version, owner, TTL, allowlist and size limits', () => {
    const base = Date.now();
    const envelope: DraftEnvelope<{ name: string }> = {
      version: DRAFT_VERSION,
      key: ALERT_RULE_DRAFT_KEY,
      owner: 'user-a',
      updatedAt: base,
      expiresAt: base + DRAFT_TTL_MS,
      data: { name: 'Weekend' }
    };
    const raw = serializeDraftEnvelope(envelope);
    const expected = {
      key: ALERT_RULE_DRAFT_KEY,
      owner: 'user-a',
      version: DRAFT_VERSION,
      now: base + 1000
    };
    expect(parseDraftEnvelope(raw, expected)).toMatchObject({
      status: 'found',
      data: { name: 'Weekend' }
    });
    expect(parseDraftEnvelope(raw, { ...expected, owner: 'user-b' })).toEqual({
      status: 'ownerMismatch'
    });
    expect(parseDraftEnvelope(raw, { ...expected, version: 2 })).toEqual({
      status: 'versionMismatch'
    });
    expect(parseDraftEnvelope(raw, { ...expected, now: envelope.expiresAt })).toEqual({
      status: 'expired'
    });
    expect(parseDraftEnvelope(raw, { ...expected, now: base - 6 * 60 * 1000 })).toEqual({
      status: 'invalid'
    });
    expect(parseDraftEnvelope('not-json', expected)).toEqual({ status: 'invalid' });
    expect(parseDraftEnvelope(serializeDraftEnvelope({ ...envelope, key: 'other' }), expected)).toEqual(
      { status: 'invalid' }
    );

    expect(
      sanitizeDraftData(
        ALERT_RULE_EMPTY,
        { ...ALERT_RULE_EMPTY, name: 'Weekend', extra: 'drop' },
        ALERT_RULE_FIELDS
      )
    ).toEqual({ ...ALERT_RULE_EMPTY, name: 'Weekend' });
    expect(
      sanitizeDraftData(ALERT_RULE_EMPTY, { ...ALERT_RULE_EMPTY, isActive: 'yes' }, ALERT_RULE_FIELDS)
    ).toBeNull();
    expect(
      sanitizeDraftData(
        ALERT_RULE_EMPTY,
        { ...ALERT_RULE_EMPTY, name: 'x'.repeat(4001) },
        ALERT_RULE_FIELDS
      )
    ).toBeNull();
    expect(sanitizeDraftData(ALERT_RULE_EMPTY, 'nope', ALERT_RULE_FIELDS)).toBeNull();

    const store = createMemoryDraftStore();
    const expectation = { key: 'k', owner: 'user-a', version: DRAFT_VERSION, now: base + 1000 };
    expect(store.load(expectation)).toEqual({ status: 'none' });
    expect(store.save({ ...envelope, key: 'k' })).toBe(true);
    expect(store.load(expectation)).toMatchObject({
      status: 'found',
      data: { name: 'Weekend' }
    });
    store.save({ ...envelope, key: 'k', owner: 'user-b', data: { name: 'Other' } });
    store.clear({ key: 'k', owner: 'user-a' });
    expect(store.load(expectation)).toEqual({ status: 'none' });
    expect(store.load({ ...expectation, owner: 'user-b' })).toMatchObject({
      status: 'found',
      data: { name: 'Other' }
    });
    store.save({ ...envelope, key: 'exp', expiresAt: base + 500 });
    expect(store.load({ ...expectation, key: 'exp' })).toEqual({ status: 'expired' });
    expect(store.load({ ...expectation, key: 'exp' })).toEqual({ status: 'none' });
    expect(
      store.save({ ...envelope, key: 'expired-save', expiresAt: Date.now() - 1 })
    ).toBe(false);

    expect(
      createCookieDraftStore('velora_test_draft').save({
        ...envelope,
        data: { name: 'x'.repeat(4000) }
      })
    ).toBe(false);

    expect(memoryDraftStore.save({ ...envelope, key: 'shared', owner: 'a' })).toBe(true);
    resetDraftPreferences();
    expect(
      memoryDraftStore.load({ ...expectation, key: 'shared' })
    ).toEqual({ status: 'none' });
  });

  test('server draft transport keeps ETags in memory and reports conflicts as unsaved', async () => {
    const calls: Array<{ method: string; ifMatch?: string; body?: unknown }> = [];
    let stored: FormDraftDto | null = null;
    let etag = '"form-draft:alert-rule:1"';
    let rejectStale = false;
    const response = (draft: FormDraftDto): ApiResponse<FormDraftDto> => ({
      data: draft,
      status: 200,
      headers: new Headers({ etag })
    });
    const transport = createServerDraftTransport<Record<string, unknown>>({
      getDraft: async () => {
        calls.push({ method: 'GET' });
        if (!stored) throw new ApiError(404, { status: 404 });
        return response(stored);
      },
      saveDraft: async (_key, body, ifMatch) => {
        calls.push({ method: 'PUT', ifMatch, body });
        if (rejectStale) throw new ApiError(412, { status: 412 });
        if (stored && !ifMatch) throw new ApiError(428, { status: 428 });
        stored = {
          key: 'alert-rule',
          schemaVersion: body.schemaVersion,
          revision: stored ? stored.revision + 1 : 1,
          data: body.data,
          updatedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86_400_000).toISOString()
        };
        etag = `"form-draft:alert-rule:${stored.revision}"`;
        return response(stored);
      },
      deleteDraft: async () => {
        calls.push({ method: 'DELETE' });
        stored = null;
      }
    });

    expect(await transport.load({ key: 'alert-rule', owner: 'u1', version: DRAFT_VERSION })).toEqual({
      status: 'none'
    });
    const envelope: DraftEnvelope<Record<string, unknown>> = {
      version: DRAFT_VERSION,
      key: 'alert-rule',
      owner: 'u1',
      updatedAt: Date.now(),
      expiresAt: Date.now() + DRAFT_TTL_MS,
      data: { name: 'Weekend' }
    };
    expect(await transport.save(envelope)).toBe(true);
    expect(calls.at(-1)).toMatchObject({ method: 'PUT' });
    expect(calls.at(-1)?.ifMatch).toBeUndefined();

    const loaded = await transport.load({ key: 'alert-rule', owner: 'u1', version: DRAFT_VERSION });
    expect(loaded).toMatchObject({ status: 'found', data: { name: 'Weekend' } });

    expect(await transport.save({ ...envelope, data: { name: 'Weekend M5' } })).toBe(true);
    expect(calls.at(-1)?.ifMatch).toBe('"form-draft:alert-rule:1"');

    // A stale/concurrent save is rejected and the cached ETag is dropped.
    rejectStale = true;
    expect(await transport.save({ ...envelope, data: { name: 'Conflict' } })).toBe(false);
    rejectStale = false;
    expect(await transport.save({ ...envelope, data: { name: 'Retry' } })).toBe(false);
    expect(calls.at(-1)?.ifMatch).toBeUndefined();

    await transport.clear({ key: 'alert-rule', owner: 'u1' });
    expect(calls.at(-1)?.method).toBe('DELETE');
  });

  test('idempotency keys stay stable per payload and rotate after clear', () => {
    const ref: { current: { signature: string; key: string } | null } = { current: null };
    const first = stableIdempotencyKey(ref, '{"a":1}');
    expect(first.length).toBeGreaterThan(8);
    expect(stableIdempotencyKey(ref, '{"a":1}')).toBe(first);
    const second = stableIdempotencyKey(ref, '{"a":2}');
    expect(second).not.toBe(first);
    clearSubmissionKey(ref);
    const third = stableIdempotencyKey(ref, '{"a":2}');
    expect(third).not.toBe(second);
  });
});

test.describe('form drafts and validation', () => {
  test('alert-rule draft saves non-sensitive fields in a 24h owner cookie, restores and discards', async ({
    page,
    context
  }) => {
    await installStorageWriteSpy(page);
    const form = await openAlerts(page, context);
    const status = form.locator('.form-draft-status');
    await expect(status).toHaveText('');

    await page.locator('#alert-rule-name').fill('Weekend M5');
    await page.locator('#alert-rule-brand').fill('BMW');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
      timeout: 5000
    });
    await expect(status).toHaveText('Draft saved.');

    const envelope = await readAlertDraft(context);
    expect(envelope).not.toBeNull();
    expect(envelope!.version).toBe(DRAFT_VERSION);
    expect(envelope!.key).toBe(ALERT_RULE_DRAFT_KEY);
    expect(envelope!.owner).toBe(STAFF_USER_ID);
    expect(envelope!.expiresAt - envelope!.updatedAt).toBe(DRAFT_TTL_MS);
    expect(envelope!.data).toEqual({
      name: 'Weekend M5',
      query: '',
      brand: 'BMW',
      bodyType: '',
      fuelType: '',
      isActive: true
    });

    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    await expect(page.locator('#alert-rule-name')).toHaveValue('Weekend M5');
    await expect(page.locator('#alert-rule-brand')).toHaveValue('BMW');
    await expect(page.locator('.alerts-create .form-draft-status')).toHaveText(
      'Saved draft restored.'
    );

    await page.locator('.alerts-create .form-draft-discard').click();
    await expect(page.locator('#alert-rule-name')).toHaveValue('');
    await expect(page.locator('#alert-rule-brand')).toHaveValue('');
    await expect(page.locator('.alerts-create .form-draft-status')).toHaveText('');
    expect(await readAlertDraft(context)).toBeNull();
    expect(await storageWrites(page)).toBe(0);
    await expectNoBlockingAxe(page, 'alerts form restored state');
  });

  test('alert-rule draft blocks sensitive content and clears the stored cookie', async ({
    page,
    context
  }) => {
    const form = await openAlerts(page, context);
    const name = page.locator('#alert-rule-name');
    await name.fill('Weekend');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
      timeout: 5000
    });
    expect(await readAlertDraft(context)).not.toBeNull();

    await name.fill('call 09121234567');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'blocked', {
      timeout: 5000
    });
    await expect(form.locator('.form-draft-status')).toHaveText(
      'Draft not saved because it contains sensitive data.'
    );
    expect(await readAlertDraft(context)).toBeNull();

    await name.fill('Weekend');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
      timeout: 5000
    });
    expect(await readAlertDraft(context)).not.toBeNull();
  });

  test('expired, stale-version, malformed and another owner cookie drafts are not restored', async ({
    page,
    context
  }) => {
    await staffSession(context);
    await applyFixedTheme(page);

    const base = Date.now();
    await seedAlertDraft(context, STAFF_USER_ID, { expiresAt: base - 1000 });
    await page.goto('/en/alerts');
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    await expect
      .poll(async () => cookieValue(context, ALERT_RULE_DRAFT_COOKIE))
      .toBeNull();
    await expect(page.locator('#alert-rule-name')).toHaveValue('');

    await seedAlertDraft(context, STAFF_USER_ID, { version: 99 });
    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    await expect
      .poll(async () => cookieValue(context, ALERT_RULE_DRAFT_COOKIE))
      .toBeNull();
    await expect(page.locator('#alert-rule-name')).toHaveValue('');

    await context.addCookies([
      { name: ALERT_RULE_DRAFT_COOKIE, value: 'not-json', url: BASE_URL }
    ]);
    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    await expect
      .poll(async () => cookieValue(context, ALERT_RULE_DRAFT_COOKIE))
      .toBeNull();

    await seedAlertDraft(context, 'another-user', {
      data: { ...ALERT_RULE_EMPTY, name: 'Other user draft' }
    });
    const seeded = await cookieValue(context, ALERT_RULE_DRAFT_COOKIE);
    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    await page.waitForTimeout(150);
    await expect(page.locator('#alert-rule-name')).toHaveValue('');
    await expect(page.locator('.alerts-create .form-draft-status')).toHaveText('');
    expect(await cookieValue(context, ALERT_RULE_DRAFT_COOKIE)).toBe(seeded);
    expect((await readAlertDraft(context))?.owner).toBe('another-user');
  });

  test('alert-rule client validation shows one summary, links errors and focuses the first invalid field', async ({
    page,
    context
  }) => {
    const form = await openAlerts(page, context);
    const submit = form.locator('button[type="submit"]');
    await page.locator('#alert-rule-brand').fill('buy@example.com');
    await submit.click();

    const summary = form.locator('.form-error-summary');
    await expect(summary).toHaveAttribute('role', 'alert');
    await expect(summary).toContainText('Please fix the following errors:');
    await expect(summary).toContainText('Rule name is required.');
    await expect(summary).toContainText(
      'Email addresses, phone numbers, card numbers or secrets are not allowed in this field.'
    );
    await expect(page.locator('#alert-rule-name')).toBeFocused();
    await expect(page.locator('#alert-rule-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#alert-rule-name')).toHaveAttribute(
      'aria-describedby',
      'alert-rule-name-error'
    );
    await expect(page.locator('#alert-rule-name-error')).toContainText('Rule name is required.');
    await expect(page.locator('#alert-rule-name-error .field-error-icon')).toHaveText('!');
    await expect(page.locator('#alert-rule-brand')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('.alerts-create [role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expectNoBlockingAxe(page, 'alerts validation error');

    await summary.locator('a').nth(1).click();
    await expect(page.locator('#alert-rule-brand')).toBeFocused();

    await page.locator('#alert-rule-name').fill('Weekend');
    await submit.click();
    await expect(page.locator('#alert-rule-brand')).toBeFocused();
    await expect(page.locator('#alert-rule-brand-error')).toContainText('not allowed');

    await page.locator('#alert-rule-brand').fill('BMW');
    await submit.click();
    await expect(form.locator('button[type="submit"]')).toHaveAttribute(
      'data-action-status',
      'success'
    );
    await expect(page.locator('.alerts-rules .saved-list li')).toContainText('Weekend');
    await expect(page.locator('#alert-rule-name')).toHaveValue('');
    await expect(page.locator('#alert-rule-brand')).toHaveValue('');
    expect(await readAlertDraft(context)).toBeNull();
  });

  test('alert-rule server errors map to summary and idempotency keys retry, rotate and reset', async ({
    page,
    context
  }) => {
    await installIdempotencySpy(page, '/api/v1/catalog/me/alerts/rules', 'POST');
    await setFailMode(context, 'alerts-toomany');
    const form = await openAlerts(page, context);
    const submit = form.locator('button[type="submit"]');
    const summary = form.locator('.form-error-summary');
    const status = form.locator('.form-draft-bar');

    await page.locator('#alert-rule-name').fill('Weekend');
    await submit.click();
    await expect(summary).toContainText('You have reached the limit of 50 alert rules.');
    await expect(page.locator('.alerts-create [role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expect(page.locator('#alert-rule-name')).not.toHaveAttribute('aria-invalid', 'true');
    expect(await idempotencyKeys(page)).toHaveLength(1);

    await setFailMode(context, 'alerts');
    await page.locator('#alert-rule-name').fill('Retry rule');
    await submit.click();
    await expect(summary).toContainText('Mock alert rule failure');
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(status).toHaveAttribute('data-draft-status', 'saved', { timeout: 5000 });
    let keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(2);
    const retryKey = keys[1]!;

    await submit.click();
    await expect
      .poll(async () => (await idempotencyKeys(page)).length)
      .toBe(3);
    keys = await idempotencyKeys(page);
    expect(keys[2]).toBe(retryKey);
    await expect(summary).toContainText('Mock alert rule failure');

    await page.locator('#alert-rule-name').fill('Retry rule 2');
    await submit.click();
    await expect
      .poll(async () => (await idempotencyKeys(page)).length)
      .toBe(4);
    keys = await idempotencyKeys(page);
    expect(keys[3]).not.toBe(retryKey);
    const changedKey = keys[3]!;

    await setFailMode(context, 'none');
    await submit.click();
    await expect(page.locator('.alerts-rules .saved-list li')).toContainText('Retry rule 2');
    keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(5);
    expect(keys[4]).toBe(changedKey);
    await expect(page.locator('#alert-rule-name')).toHaveValue('');
    expect(await readAlertDraft(context)).toBeNull();
    await expect(submit).toHaveAttribute('data-action-status', 'idle', { timeout: 4000 });

    await page.locator('#alert-rule-name').fill('Another rule');
    await submit.click();
    await expect(
      page.locator('.alerts-rules .saved-list li').filter({ hasText: 'Another rule' })
    ).toHaveCount(1);
    keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(6);
    expect(keys[5]).not.toBe(keys[4]);
  });

  test('purchase request keeps PII only in a memory draft, restores across SPA navigation and clears on reload', async ({
    page,
    context
  }) => {
    await installStorageWriteSpy(page);
    const form = await openSales(page, context);
    await fillPurchaseForm(page, form, {
      note: 'Please call me'
    });
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
      timeout: 5000
    });
    await expect(form.locator('.form-draft-status')).toHaveText('Draft saved.');
    await expect(form.locator('.form-draft-hint')).toContainText('memory');

    const cookies = await context.cookies(BASE_URL);
    expect(cookies.some((cookie) => cookie.name === ALERT_RULE_DRAFT_COOKIE)).toBe(false);
    expect(cookies.some((cookie) => /purchase/i.test(cookie.name))).toBe(false);
    const cookieText = await page.evaluate(() => document.cookie);
    expect(cookieText).not.toContain('customer@example.com');
    expect(cookieText).not.toContain(encodeURIComponent('customer@example.com'));
    expect(cookieText).not.toContain('Test Customer');
    expect(cookieText).not.toContain(encodeURIComponent('Test Customer'));
    expect(cookieText).not.toContain('4111');
    expect(await storageWrites(page)).toBe(0);

    await page.locator('nav.site-nav a[href="/en/catalog"]').click();
    await page.waitForURL('**/en/catalog');
    await page.goBack();
    await page.waitForURL('**/en/sales');
    await expect(page.locator('.account-email')).toBeVisible();
    const remounted = page.locator('.sales-grid form.auth-form').first();
    await expect(remounted).toBeVisible();
    await expect(remounted.locator('select option[value="bmw-m5-g90-2026"]')).toHaveCount(1);
    await expect(remounted.locator('select')).toHaveValue('bmw-m5-g90-2026');
    await expect(remounted.locator('input[type="text"]')).toHaveValue('Test Customer');
    await expect(remounted.locator('input[type="email"]')).toHaveValue('customer@example.com');
    await expect(remounted.locator('input[type="tel"]')).toHaveValue('+10000000000');
    await expect(remounted.locator('textarea')).toHaveValue('Please call me');
    await expect(remounted.locator('.form-draft-status')).toHaveText('Saved draft restored.');

    await page.reload();
    await waitForStablePage(page);
    await expect(page.locator('.account-email')).toBeVisible();
    const reloaded = page.locator('.sales-grid form.auth-form').first();
    await expect(reloaded).toBeVisible();
    await expect(reloaded.locator('select option[value="bmw-m5-g90-2026"]')).toHaveCount(1);
    await expect(reloaded.locator('select')).toHaveValue('');
    await expect(reloaded.locator('input[type="text"]')).toHaveValue('');
    await expect(reloaded.locator('input[type="email"]')).toHaveValue('');
    await expect(reloaded.locator('input[type="tel"]')).toHaveValue('');
    await expect(reloaded.locator('textarea')).toHaveValue('');
    await expect(reloaded.locator('.form-draft-status')).toHaveText('');
    expect((await context.cookies(BASE_URL)).some((cookie) => /purchase/i.test(cookie.name))).toBe(
      false
    );
  });

  test('purchase request client validation blocks card data, focuses errors and shows field errors', async ({
    page,
    context
  }) => {
    const form = await openSales(page, context);
    const submit = form.locator('.action-btn');
    const summary = form.locator('.form-error-summary');
    await submit.click();
    await expect(summary).toContainText('Please fix the following errors:');
    await expect(summary).toContainText('Choose a vehicle.');
    await expect(summary).toContainText('Full name is required.');
    await expect(summary).toContainText('Enter a valid email address.');
    await expect(summary).toContainText('Phone number is required.');
    await expect(page.locator('#purchase-request-vehicleId')).toBeFocused();
    await expect(page.locator('#purchase-request-vehicleId')).toHaveAttribute('aria-invalid', 'true');
    await expect(form.locator('[role="alert"]')).toHaveCount(1);

    await fillPurchaseForm(page, form, { note: '4111 1111 1111 1111' });
    await submit.click();
    await expect(page.locator('#purchase-request-note')).toBeFocused();
    await expect(page.locator('#purchase-request-note')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#purchase-request-note-error')).toContainText(
      'Card numbers or card-like sequences are not accepted.'
    );
    await expect(page.locator('#purchase-request-note-error .field-error-icon')).toHaveText('!');
    await expect(summary).toContainText('Card numbers or card-like sequences are not accepted.');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'blocked', {
      timeout: 5000
    });
    await expect(form.locator('.form-draft-status')).toHaveText(
      'Draft not saved because it contains sensitive data.'
    );
    expect((await context.cookies(BASE_URL)).some((cookie) => /purchase/i.test(cookie.name))).toBe(
      false
    );
    const blockedCookie = await page.evaluate(() => document.cookie);
    expect(blockedCookie).not.toContain('4111');
    await expectNoBlockingAxe(page, 'sales validation error');
  });

  test('purchase request server errors map to fields or form summary and success resets the form', async ({
    page,
    context
  }) => {
    await setFailMode(context, 'sales-email');
    const form = await openSales(page, context);
    const submit = await fillPurchaseForm(page, form);
    const summary = form.locator('.form-error-summary');
    const status = form.locator('.form-draft-bar');

    await submit.click();
    await expect(page.locator('#purchase-request-customerEmail')).toBeFocused();
    await expect(page.locator('#purchase-request-customerEmail')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    await expect(page.locator('#purchase-request-customerEmail-error')).toContainText(
      'Enter a valid email address.'
    );
    await expect(summary).toContainText('Enter a valid email address.');
    await expect(form.locator('[role="alert"]')).toHaveCount(1);
    await expect(page.locator('.visually-hidden[role="alert"]')).toHaveCount(0);
    await expect(status).toHaveAttribute('data-draft-status', 'saved', { timeout: 5000 });

    await setFailMode(context, 'sales-vehicle');
    await submit.click();
    await expect(page.locator('#purchase-request-vehicleId')).toBeFocused();
    await expect(page.locator('#purchase-request-vehicleId')).toHaveAttribute('aria-invalid', 'true');
    await expect(summary).toContainText('This vehicle was not found in the catalog.');

    await setFailMode(context, 'sales-card');
    await submit.click();
    await expect(summary).toContainText('Card numbers or card-like sequences are not accepted.');
    await expect(form.locator('[role="alert"]')).toHaveCount(1);

    await setFailMode(context, 'sales');
    await submit.click();
    await expect(summary).toContainText('Mock purchase request failure');
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    await expect(form.locator('[role="alert"]')).toHaveCount(1);
    await expect(form.locator('input[type="text"]')).toHaveValue('Test Customer');

    await setFailMode(context, 'none');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    await expect(page.locator('.auth-success[role="status"]')).toContainText(
      'Your request was received.'
    );
    await expect(form.locator('select')).toHaveValue('');
    await expect(form.locator('input[type="text"]')).toHaveValue('');
    await expect(form.locator('input[type="email"]')).toHaveValue('');
    await expect(form.locator('input[type="tel"]')).toHaveValue('');
    await expect(form.locator('textarea')).toHaveValue('');
    await expect(form.locator('.form-error-summary')).toHaveCount(0);
    await expect(status).toHaveAttribute('data-draft-status', 'idle');
  });

  test('purchase request reuses the idempotency key for identical retries and rotates on change or success', async ({
    page,
    context
  }) => {
    await installIdempotencySpy(page, '/api/v1/commerce/sales/purchase-requests', 'POST');
    await setFailMode(context, 'sales');
    const form = await openSales(page, context);
    const submit = await fillPurchaseForm(page, form);

    await submit.click();
    await expect(form.locator('.form-error-summary')).toContainText(
      'Mock purchase request failure'
    );
    await expect(submit).toHaveAttribute('data-action-status', 'error');
    let keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(1);
    const firstKey = keys[0]!;

    await submit.click();
    await expect
      .poll(async () => (await idempotencyKeys(page)).length)
      .toBe(2);
    keys = await idempotencyKeys(page);
    expect(keys[1]).toBe(firstKey);

    await form.locator('textarea').fill('Updated note');
    await submit.click();
    await expect
      .poll(async () => (await idempotencyKeys(page)).length)
      .toBe(3);
    keys = await idempotencyKeys(page);
    expect(keys[2]).not.toBe(firstKey);
    const changedKey = keys[2]!;

    await setFailMode(context, 'none');
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(4);
    expect(keys[3]).toBe(changedKey);
    await expect(submit).toHaveAttribute('data-action-status', 'idle', { timeout: 4000 });

    await fillPurchaseForm(page, form, { customerName: 'Second Customer' });
    await submit.click();
    await expect(submit).toHaveAttribute('data-action-status', 'success');
    keys = await idempotencyKeys(page);
    expect(keys).toHaveLength(5);
    expect(keys[4]).not.toBe(keys[3]);
  });

  test('privacy center lists and clears only the drafts category', async ({ page, context }) => {
    const form = await openAlerts(page, context);
    await page.locator('#alert-rule-name').fill('Privacy draft');
    await expect(form.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
      timeout: 5000
    });
    expect(await readAlertDraft(context)).not.toBeNull();

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-privacy-open="true"]').click();
    const dialog = page.locator('.privacy-dialog');
    await expect(dialog).toBeVisible();
    const drafts = dialog.locator('[data-privacy-category="drafts"]');
    await expect(drafts).toContainText('Form drafts');
    await expect(drafts.locator('code')).toHaveText(ALERT_RULE_DRAFT_COOKIE);
    await expect(drafts).toContainText('24 hours');

    await dialog.locator('[data-privacy-clear="drafts"]').click();
    expect(await readAlertDraft(context)).toBeNull();
    const cookiesAfter = await context.cookies(BASE_URL);
    expect(cookiesAfter.some((cookie) => cookie.name === 'velora_theme')).toBe(true);
    await expect(dialog.locator('[data-privacy-status]')).toContainText('Form drafts');
    await expect(dialog.locator('[data-privacy-status]')).toContainText('cleared');
    await expectNoBlockingAxe(page, 'privacy center drafts category');
  });

  test.describe('RTL and zoom', () => {
    test.describe('at 320 CSS px', () => {
      test.use({ viewport: { width: 320, height: 640 } });

      test('Persian alert validation error fits and passes axe', async ({ page, context }) => {
        await staffSession(context);
        await applyFixedTheme(page, { theme: 'ivory-sand' });
        await page.goto('/alerts');
        await waitForStablePage(page);
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        const form = page.locator('.alerts-create');
        await expect(form).toBeVisible();
        await form.locator('button[type="submit"]').click();
        await expect(form.locator('.form-error-summary')).toBeVisible();
        await expect(page.locator('#alert-rule-name')).toBeFocused();
        await expect(form.locator('.form-error-summary')).toContainText(/[\u0600-\u06FF]/);

        const metrics = await page.evaluate(() => {
          const rect = document.querySelector('.alerts-create')?.getBoundingClientRect();
          return {
            left: rect?.left ?? -1,
            right: rect?.right ?? Number.POSITIVE_INFINITY,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth
          };
        });
        expect(metrics.left).toBeGreaterThanOrEqual(-1);
        expect(metrics.right).toBeLessThanOrEqual(321);
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
        await expectNoBlockingAxe(page, 'Persian alert form at 320px');
      });
    });

    test.describe('at 640x450 (200% zoom equivalent)', () => {
      test.use({ viewport: { width: 640, height: 450 } });

      test('sales purchase error state fits without horizontal overflow', async ({ page, context }) => {
        const form = await openSales(page, context);
        const submit = form.locator('.action-btn');
        await submit.click();
        await expect(form.locator('.form-error-summary')).toBeVisible();
        await expect(page.locator('#purchase-request-vehicleId')).toBeFocused();
        const metrics = await page.evaluate(() => {
          const rect = document
            .querySelector('.sales-grid form.auth-form')
            ?.getBoundingClientRect();
          return {
            left: rect?.left ?? -1,
            right: rect?.right ?? Number.POSITIVE_INFINITY,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth
          };
        });
        expect(metrics.left).toBeGreaterThanOrEqual(-1);
        expect(metrics.right).toBeLessThanOrEqual(641);
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
        await expectNoBlockingAxe(
          page,
          'sales purchase form at 200% zoom',
          '.sales-grid form.auth-form'
        );
      });
    });
  });
});
