import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { en, fa } from '../src/i18n/messages';
import { applyFixedTheme, BASE_URL, waitForStablePage } from './support';

/**
 * Seller listing assistant + staff review queue (I-20) against MSW contract mirrors:
 * explicit smart paste, transient photo staging/order/cover, secure server draft
 * recovery, idempotent submit with network-loss recovery, owner withdraw with If-Match,
 * staff RBAC/ETag review workflow, rejection reason validation, uniform anti-IDOR 404
 * responses, keyboard dialog handling, RTL/LTR and zero blocking axe violations.
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const BMW_ID = '11111111-1111-7111-8111-111111111111';
const MERCEDES_ID = '22222222-2222-7222-8222-222222222222';
const FOREIGN_ID = '44444444-4444-7444-8444-444444444444';
const FOREIGN_PHOTO_ID = 'd1111111-1111-7111-8111-111111111111';

const CUSTOMER_COOKIES = [
  { name: 'velora_mock_staff', value: '1', url: BASE_URL },
  { name: 'velora_mock_role', value: 'Customer', url: BASE_URL },
];

interface CapturedRequest {
  method: string;
  path: string;
  ifMatch: string;
  idempotencyKey: string;
  csrf: string;
  body: string;
}

function captureRequests(page: Page, pathPrefix: string): CapturedRequest[] {
  const captured: CapturedRequest[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith(pathPrefix)) return;
    captured.push({
      method: request.method(),
      path: url.pathname,
      ifMatch: request.headers()['if-match'] ?? '',
      idempotencyKey: request.headers()['idempotency-key'] ?? '',
      csrf: request.headers()['x-csrf-token'] ?? '',
      body: request.postData() ?? '',
    });
  });
  return captured;
}

function lastPost(captured: CapturedRequest[], suffix: string): CapturedRequest | undefined {
  return [...captured].reverse().find((entry) => entry.method === 'POST' && entry.path.endsWith(suffix));
}

async function expectNoBlockingAxe(page: Page, includeSelector: string, label: string): Promise<void> {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include(includeSelector).analyze();
  const blocking = result.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(blocking, `${label}: ${blocking.map((violation) => violation.id).join(', ')}`).toEqual([]);
}

async function openSellFromHome(page: Page): Promise<void> {
  await page.goto('/en');
  await waitForStablePage(page);
  await page
    .locator('header')
    .getByRole('link', { name: en['header.nav.sell'], exact: true })
    .click();
  await expect(page.getByRole('heading', { name: en['seller.title'] })).toBeVisible();
}

async function uploadPhoto(page: Page, name: string): Promise<void> {
  const items = page.locator('.seller-photo-item');
  const before = await items.count();
  const input = page.locator('.seller-photo-dropzone input[type=file]');
  await expect(input).toBeEnabled();
  await input.setInputFiles({ name, mimeType: 'image/png', buffer: PNG_BYTES });
  await expect(items).toHaveCount(before + 1);
}

async function fillCustomerVehicle(page: Page): Promise<void> {
  await page.getByLabel(en['seller.field.make']).fill('Audi');
  await page.getByLabel(en['seller.field.model']).fill('Q8');
  await page.getByLabel(en['seller.field.trim']).fill('quattro');
  await page.getByLabel(en['seller.field.year']).fill('2025');
  await page.getByLabel(en['seller.field.mileageKm']).fill('15000');
  await page.getByLabel(en['seller.field.askingPrice']).fill('65000');
  await page.locator('#seller-submission-description').fill('Clean family SUV.');
}

async function uploadThreePhotos(page: Page): Promise<void> {
  await uploadPhoto(page, 'front.png');
  await uploadPhoto(page, 'rear.png');
  await uploadPhoto(page, 'side.png');
}

async function openAdmin(page: Page): Promise<void> {
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);
}

test('guest wizard validates fields, applies explicit smart paste, updates the preview and keeps only a memory draft', async ({
  page,
}) => {
  await applyFixedTheme(page);
  await page.goto('/en/sell');
  await waitForStablePage(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: en['seller.title'] })).toBeVisible();
  await expect(page.getByText(en['seller.guestNotice'])).toBeVisible();
  await expect(page.getByText(en['seller.draftHintGuest'])).toBeVisible();
  await expect(page.locator('.seller-preview-card strong')).toHaveText(en['seller.preview.noModel']);

  // Empty step submit is blocked with field-level guidance and moves focus to the first error.
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByText(en['seller.error.makeRequired']).first()).toBeVisible();
  await expect(page.getByText(en['seller.error.modelRequired']).first()).toBeVisible();
  await expect(page.getByText(en['seller.error.yearRequired']).first()).toBeVisible();
  await expect(page.getByLabel(en['seller.field.make'])).toBeFocused();

  // Smart paste only applies on the explicit button, never in the background.
  const pasteBox = page.getByLabel(en['seller.smartPaste.label']);
  await pasteBox.fill('BMW M4 Competition 2023, 25,000 km, petrol');
  await expect(page.getByLabel(en['seller.field.make'])).toHaveValue('');
  await page.getByRole('button', { name: en['seller.smartPaste.apply'] }).click();
  await expect(page.getByLabel(en['seller.field.make'])).toHaveValue('BMW');
  await expect(page.getByLabel(en['seller.field.model'])).toHaveValue('M4');
  await expect(page.getByLabel(en['seller.field.year'])).toHaveValue('2023');
  await expect(page.getByLabel(en['seller.field.mileageKm'])).toHaveValue('25000');
  await expect(page.getByLabel(en['seller.field.fuelType'])).toHaveValue('Petrol');
  await expect(page.getByText(en['seller.smartPaste.specsApplied'])).toBeVisible();

  // VIN extraction fills the VIN field and reports a checksum hint honestly.
  await pasteBox.fill('WBSJF0C50NCK12345');
  await page.getByRole('button', { name: en['seller.smartPaste.apply'] }).click();
  await expect(page.getByLabel(en['seller.field.vin'])).toHaveValue('WBSJF0C50NCK12345');
  await expect(page.locator('.seller-smart-paste .seller-inline-status')).toContainText('VIN');

  // Completeness suggestions and live card preview follow the form values.
  const completeness = page.locator('.seller-completeness');
  await expect(completeness).toContainText(en['seller.completeness.done']);
  await expect(page.locator('.seller-preview-card')).toContainText('BMW M4');

  // Guest can reach the photo step but uploads and submit are gated by sign-in.
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.photos.title'] })).toBeVisible();
  await expect(page.locator('.seller-photo-dropzone input[type=file]')).toBeDisabled();
  await expect(page.getByText(en['seller.photos.empty'])).toBeVisible();
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.photos.title'] })).toBeVisible();
  await expect(page.locator('.seller-photo-step [role="alert"]')).toContainText(
    en['seller.error.photosMinimum'],
  );
  await expect(page.getByRole('link', { name: en['seller.loginToSubmit'] }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: en['seller.submit'] })).toHaveCount(0);

  // Guest draft is memory-only: a document reload clears the values.
  await page.reload();
  await waitForStablePage(page);
  await expect(page.getByRole('heading', { name: en['seller.title'] })).toBeVisible();
  await expect(page.getByLabel(en['seller.field.make'])).toHaveValue('');
  await expect(page.getByText(en['seller.draftHintGuest'])).toBeVisible();

  await expectNoBlockingAxe(page, '.seller-page', 'guest seller wizard');
});

test('customer restores the server draft, stages and reorders photos, submits once with an idempotency key and clears the draft', async ({
  page,
  context,
}) => {
  await context.addCookies(CUSTOMER_COOKIES);
  await applyFixedTheme(page);
  const sellerRequests = captureRequests(page, '/api/v1/commerce/seller');
  const draftRequests = captureRequests(page, '/api/v1/platform/drafts');

  await openSellFromHome(page);
  await expect(page.locator('#seller-mine')).toBeVisible();
  await expect(page.getByText(en['seller.draftHintSignedIn'])).toBeVisible();

  // Fill the vehicle step and wait for the debounced server draft save.
  await page.getByLabel(en['seller.field.make']).fill('Audi');
  await page.getByLabel(en['seller.field.model']).fill('Q8');
  await page.getByLabel(en['seller.field.trim']).fill('quattro');
  await page.getByLabel(en['seller.field.year']).fill('2025');
  await page.getByLabel(en['seller.field.mileageKm']).fill('15000');
  await page.getByLabel(en['seller.field.askingPrice']).fill('65000');
  const savePromise = page.waitForRequest(
    (request) =>
      request.method() === 'PUT' &&
      request.url().includes('/api/v1/platform/drafts/seller-submission') &&
      (request.postData() ?? '').includes('Clean family SUV.'),
  );
  await page.locator('#seller-submission-description').fill('Clean family SUV.');
  const saveRequest = await savePromise;
  expect(saveRequest.headers()['x-csrf-token']).toBe('mock-antiforgery-token');
  await expect(page.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved');
  const createDraft = draftRequests.find((entry) => entry.method === 'PUT');
  expect(createDraft?.ifMatch).toBe('');

  // Leaving and returning through the SPA reloads the draft from the server (not a cookie/local store).
  await page
    .locator('header')
    .getByRole('link', { name: en['header.nav.catalog'], exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/catalog/);
  await waitForStablePage(page);
  await page
    .locator('header')
    .getByRole('link', { name: en['header.nav.sell'], exact: true })
    .click();
  await expect(page.getByRole('heading', { name: en['seller.title'] })).toBeVisible();
  await expect(page.getByLabel(en['seller.field.make'])).toHaveValue('Audi');
  await expect(page.getByLabel(en['seller.field.model'])).toHaveValue('Q8');
  await expect(page.locator('#seller-submission-description')).toHaveValue('Clean family SUV.');
  await expect(page.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'restored');

  // The next edit saves with the ETag from the restored revision.
  const updatePromise = page.waitForRequest(
    (request) =>
      request.method() === 'PUT' && request.url().includes('/api/v1/platform/drafts/seller-submission'),
  );
  await page.getByLabel(en['seller.field.trim']).fill('quattro S line');
  const updateRequest = await updatePromise;
  expect(updateRequest.headers()['if-match']).toBe('"form-draft:seller-submission:1"');
  await expect(page.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved');

  // Photos: three staged uploads, explicit cover reorder and slot selection.
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.photos.title'] })).toBeVisible();
  await uploadThreePhotos(page);
  const items = page.locator('.seller-photo-item');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('front.png');
  await expect(items.nth(0)).toContainText(en['seller.photos.cover']);
  const uploads = sellerRequests.filter(
    (entry) => entry.method === 'POST' && entry.path.endsWith('/seller/photos'),
  );
  expect(uploads).toHaveLength(3);
  expect(uploads.every((entry) => entry.csrf === 'mock-antiforgery-token')).toBe(true);

  await page.getByRole('button', { name: `${en['seller.photos.moveUp']}: rear.png` }).click();
  await expect(items.nth(0)).toContainText('rear.png');
  await expect(items.nth(0)).toContainText(en['seller.photos.cover']);
  await expect(items.nth(1)).not.toContainText(en['seller.photos.cover']);

  // Replace the third photo to prove removal cleans the staged list.
  await items.nth(2).getByRole('button', { name: en['seller.photos.remove'] }).click();
  await expect(items).toHaveCount(2);
  await uploadPhoto(page, 'interior.png');
  await expect(items).toHaveCount(3);
  await page.getByLabel(en['seller.photos.slotLabel']).nth(2).selectOption('interior');

  // Review step reflects the vehicle and photo count, and the preview is not a public listing.
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.review.title'] })).toBeVisible();
  await expect(page.locator('.seller-review-step')).toContainText('Audi Q8');
  await expect(page.locator('.seller-review-step')).toContainText('3 of 12 photos');

  // Submit once; the payload carries ordered slots and a stable idempotency key.
  const submitResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/commerce/seller/submissions',
  );
  await page.getByRole('button', { name: en['seller.submit'] }).click();
  const response = await submitResponse;
  expect(response.status()).toBe(201);
  const submit = lastPost(sellerRequests, '/seller/submissions');
  expect(submit).toBeDefined();
  expect(submit?.csrf).toBe('mock-antiforgery-token');
  expect(submit?.idempotencyKey).not.toBe('');
  const payload = JSON.parse(submit?.body ?? '{}') as {
    make: string;
    model: string;
    vin: string | null;
    photos: { uploadId: string; slot: string; sortOrder: number }[];
  };
  expect(payload.make).toBe('Audi');
  expect(payload.model).toBe('Q8');
  expect(payload.vin).toBeNull();
  expect(payload.photos.map((photo) => photo.slot)).toEqual(['rear', 'front', 'interior']);
  expect(payload.photos.map((photo) => photo.sortOrder)).toEqual([0, 1, 2]);

  // Success state, draft deletion and owner list refresh.
  const submitted = page.locator('.seller-submitted');
  await expect(submitted).toBeVisible();
  await expect(submitted).toContainText('Reference: sel_');
  await expect
    .poll(async () =>
      page.evaluate(async () => (await fetch('/api/v1/platform/drafts/seller-submission')).status),
    )
    .toBe(404);
  const mine = page.locator('#seller-mine');
  await expect(mine.locator('.seller-mine-list li')).toHaveCount(1);
  await expect(mine.locator('.seller-mine-list')).toContainText('Audi Q8');
  await expect(mine.locator('.seller-mine-list')).toContainText(en['seller.mine.status.Submitted']);

  // Starting a fresh submission resets the form.
  await page.getByRole('button', { name: en['seller.newSubmission'] }).click();
  await expect(page.getByLabel(en['seller.field.make'])).toHaveValue('');

  await expectNoBlockingAxe(page, '.seller-page', 'signed-in seller wizard');
});

test('a dropped submit response replays the same idempotency key and the owner withdraws with If-Match', async ({
  page,
  context,
}) => {
  await context.addCookies([
    ...CUSTOMER_COOKIES,
    { name: 'velora_mock_fail', value: 'seller-create-drop', url: BASE_URL },
  ]);
  await applyFixedTheme(page);
  const sellerRequests = captureRequests(page, '/api/v1/commerce/seller');

  await openSellFromHome(page);
  await expect(page.locator('#seller-mine')).toBeVisible();
  await fillCustomerVehicle(page);
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.photos.title'] })).toBeVisible();
  await uploadThreePhotos(page);
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.review.title'] })).toBeVisible();

  // First attempt commits server-side but the response is lost.
  await page.getByRole('button', { name: en['seller.submit'] }).click();
  await expect(page.getByText(en['seller.error.network']).first()).toBeVisible();
  await expect(page.locator('.seller-submitted')).toHaveCount(0);
  const firstAttempt = lastPost(sellerRequests, '/seller/submissions');
  expect(firstAttempt?.idempotencyKey).not.toBe('');

  // Retry after connectivity returns: the same key replays the stored response.
  await context.addCookies([{ name: 'velora_mock_fail', value: '', url: BASE_URL }]);
  const replayPromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/commerce/seller/submissions',
  );
  // After an error the shared action button shows its error label; retry through the form control.
  await page.locator('#seller-submission button[type=submit]').click();
  const replay = await replayPromise;
  expect(replay.status()).toBe(201);
  expect(replay.headers()['idempotency-replayed']).toBe('true');
  await expect(page.locator('.seller-submitted')).toBeVisible();
  const submissions = sellerRequests.filter(
    (entry) => entry.method === 'POST' && entry.path === '/api/v1/commerce/seller/submissions',
  );
  expect(submissions).toHaveLength(2);
  expect(submissions[1]?.idempotencyKey).toBe(firstAttempt?.idempotencyKey);

  // Exactly one owned submission exists despite the retry.
  const mine = page.locator('#seller-mine');
  await expect(mine.locator('.seller-mine-list li')).toHaveCount(1);
  await expect(mine.locator('.seller-mine-list')).toContainText('Audi Q8');

  // Owner detail shows the staged photos via the authenticated photo endpoint.
  const detailResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      /\/api\/v1\/commerce\/seller\/submissions\/[0-9a-f-]+$/.test(new URL(response.url()).pathname),
  );
  await mine.getByRole('button', { name: en['seller.mine.view'] }).click();
  const detailRes = await detailResponse;
  expect(detailRes.status()).toBe(200);
  expect(detailRes.headers()['etag']).toMatch(/^"seller-submission-/);
  const detail = page.locator('.seller-mine-detail');
  await expect(detail).toBeVisible();
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.Submitted'],
  );
  await expect(detail.locator('.seller-detail-photos img')).toHaveCount(3);
  await expect
    .poll(async () =>
      detail
        .locator('.seller-detail-photos img')
        .first()
        .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
    )
    .toBe(true);

  const owned = await page.evaluate(async () => {
    const res = await fetch('/api/v1/commerce/seller/submissions?page=1&pageSize=20');
    const body = (await res.json()) as { items: { id: string; revision: number }[] };
    return body.items[0]!;
  });

  // Stale or missing preconditions are rejected without changing the submission.
  const precondition = await page.evaluate(
    async ({ id, revision }) => {
      const headers = { 'X-CSRF-TOKEN': 'mock-antiforgery-token' };
      const missing = await fetch(`/api/v1/commerce/seller/submissions/${id}/withdraw`, {
        method: 'POST',
        headers: { ...headers, 'Idempotency-Key': 'owner-withdraw-missing-precondition' },
      });
      const stale = await fetch(`/api/v1/commerce/seller/submissions/${id}/withdraw`, {
        method: 'POST',
        headers: {
          ...headers,
          'Idempotency-Key': 'owner-withdraw-stale-precondition',
          'If-Match': `"seller-submission-${id}-${revision + 99}"`,
        },
      });
      return {
        missing: { status: missing.status, body: (await missing.json()) as { code?: string } },
        stale: { status: stale.status, body: (await stale.json()) as { code?: string } },
      };
    },
    { id: owned.id, revision: owned.revision },
  );
  expect(precondition.missing.status).toBe(428);
  expect(precondition.missing.body.code).toBe('seller_submission.precondition_required');
  expect(precondition.stale.status).toBe(412);
  expect(precondition.stale.body.code).toBe('seller_submission.version_conflict');

  // Withdraw sends the current ETag as If-Match plus a fresh idempotency key.
  await detail.getByRole('button', { name: en['seller.mine.withdraw'] }).click();
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.Withdrawn'],
  );
  await expect(mine.getByText(en['seller.mine.withdrawn'])).toBeVisible();
  await expect(detail.getByRole('button', { name: en['seller.mine.withdraw'] })).toHaveCount(0);
  await expect(detail).toContainText(en['seller.mine.withdrawUnavailable']);
  const withdraw = lastPost(sellerRequests, '/withdraw');
  expect(withdraw?.ifMatch).toBe(`"seller-submission-${owned.id}-${owned.revision}"`);
  expect(withdraw?.idempotencyKey).not.toBe('');
  expect(withdraw?.csrf).toBe('mock-antiforgery-token');
  await expect(mine.locator('.seller-mine-list')).toContainText(en['seller.mine.status.Withdrawn']);
});

test('admin filters the queue, reviews with If-Match, validates reasons, refreshes on conflict and approval never publishes', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
  await openAdmin(page);
  const section = page.locator('#admin-seller-queue');
  const staffRequests = captureRequests(page, '/api/v1/commerce/staff/seller-submissions');
  await expect(section).toBeVisible();
  await expect(section.locator('tbody tr')).toHaveCount(4);

  // Status filter and clear.
  await section.getByLabel(en['admin.seller.filter.status']).selectOption('Submitted');
  await section.getByRole('button', { name: en['admin.seller.filter.apply'] }).click();
  await expect(section.locator('tbody tr')).toHaveCount(2);
  await expect(section.locator('tbody tr', { hasText: 'BMW M5' })).toBeVisible();
  await expect(section.locator('tbody tr', { hasText: 'Porsche Taycan' })).toBeVisible();
  await section.getByRole('button', { name: en['admin.seller.filter.clear'] }).click();
  await expect(section.locator('tbody tr')).toHaveCount(4);

  // Open the submitted BMW and inspect its detail.
  const bmwRow = section.locator('tbody tr', { hasText: 'BMW M5' });
  await bmwRow.getByRole('button', { name: en['admin.seller.open'] }).click();
  const detail = section.locator('.admin-seller-detail');
  await expect(detail).toContainText('Revision 1');
  await expect(detail).toContainText(en['admin.seller.policyNote']);
  await expect(detail).toContainText('WBSJF0C50NCK12345');
  await expect(detail).toContainText('00000000-0000-0000-0000-0000000000a1');
  await expect(detail.locator('.seller-detail-photos img')).toHaveCount(3);
  await expect(detail.getByText(en['admin.seller.detail.reason'])).toHaveCount(0);
  await expectNoBlockingAxe(page, '#admin-seller-queue', 'staff seller queue');

  // A concurrent update is reported as a conflict and the latest revision is reloaded.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'seller-stale', url: BASE_URL }]);
  await detail.getByRole('button', { name: en['admin.seller.action.startReview'] }).click();
  await expect(section.getByRole('alert')).toContainText(en['seller.error.versionConflict']);
  await expect(detail).toContainText('Revision 1');
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.Submitted'],
  );
  await expect(detail.getByRole('button', { name: en['admin.seller.action.startReview'] })).toBeVisible();
  await context.addCookies([{ name: 'velora_mock_fail', value: '', url: BASE_URL }]);

  // Start review then approve using the current ETag each time.
  await detail.getByRole('button', { name: en['admin.seller.action.startReview'] }).click();
  await expect(detail).toContainText('Revision 2');
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.InReview'],
  );
  await expect(section.getByText(en['admin.seller.notice.done'])).toBeVisible();
  const startReview = lastPost(staffRequests, `/${BMW_ID}/start-review`);
  expect(startReview?.ifMatch).toBe(`"seller-submission-${BMW_ID}-1"`);
  expect(startReview?.idempotencyKey).not.toBe('');
  expect(startReview?.csrf).toBe('mock-antiforgery-token');

  await detail.getByRole('button', { name: en['admin.seller.action.approve'] }).click();
  await expect(detail).toContainText('Revision 3');
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.Approved'],
  );
  await expect(detail.getByRole('button', { name: en['admin.seller.action.approve'] })).toHaveCount(0);
  await expect(detail).toContainText(en['admin.seller.action.noActions']);
  await expect(detail).toContainText(en['admin.seller.policyNote']);
  const approve = lastPost(staffRequests, `/${BMW_ID}/approve`);
  expect(approve?.ifMatch).toBe(`"seller-submission-${BMW_ID}-2"`);
  await expect(bmwRow).toContainText(en['seller.mine.status.Approved']);

  // Rejecting requires a trimmed reason; keyboard Escape closes the dialog.
  await section
    .locator('tbody tr', { hasText: 'Porsche Taycan' })
    .getByRole('button', { name: en['admin.seller.open'] })
    .click();
  await expect(detail).toContainText('Revision 1');
  await expect(detail).toContainText('Porsche Taycan');
  await detail.getByRole('button', { name: en['admin.seller.action.reject'] }).click();
  const rejectDialog = page.getByRole('dialog', { name: en['admin.seller.action.rejectTitle'] });
  await expect(rejectDialog).toBeVisible();
  const focusInside = await page.evaluate(() => {
    const active = document.activeElement;
    return Boolean(active && active.closest('[role="dialog"]'));
  });
  expect(focusInside).toBe(true);
  await page.keyboard.press('Escape');
  await expect(rejectDialog).toHaveCount(0);

  await detail.getByRole('button', { name: en['admin.seller.action.reject'] }).click();
  await expect(rejectDialog).toBeVisible();
  await rejectDialog.getByRole('button', { name: en['admin.seller.action.confirmReject'] }).click();
  await expect(rejectDialog.getByText(en['seller.error.reasonRequired']).first()).toBeVisible();
  const reasonField = rejectDialog.getByLabel(en['admin.seller.action.reasonLabel']);
  await reasonField.fill('   ');
  await rejectDialog.getByRole('button', { name: en['admin.seller.action.confirmReject'] }).click();
  await expect(rejectDialog.getByText(en['seller.error.reasonRequired']).first()).toBeVisible();
  await reasonField.fill('Please add clearer photos of the interior.');
  await rejectDialog.getByRole('button', { name: en['admin.seller.action.confirmReject'] }).click();
  await expect(rejectDialog).toHaveCount(0);
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.Rejected'],
  );
  await expect(detail.locator('.admin-content-rejection')).toContainText(
    'Please add clearer photos of the interior.',
  );
  await expect(section.getByText(en['admin.seller.notice.rejected'])).toBeVisible();
  const reject = lastPost(staffRequests, `/${FOREIGN_ID}/reject`);
  expect(reject?.ifMatch).toBe(`"seller-submission-${FOREIGN_ID}-1"`);
  expect(reject?.idempotencyKey).not.toBe('');
  expect((JSON.parse(reject?.body ?? '{}') as { reason?: string }).reason).toBe(
    'Please add clearer photos of the interior.',
  );

  // Request changes on an in-review submission records the reason for the seller.
  await section
    .locator('tbody tr', { hasText: 'Mercedes-Benz EQS' })
    .getByRole('button', { name: en['admin.seller.open'] })
    .click();
  await expect(detail).toContainText('Revision 2');
  await detail.getByRole('button', { name: en['admin.seller.action.requestChanges'] }).click();
  const changesDialog = page.getByRole('dialog', { name: en['admin.seller.action.changesTitle'] });
  await expect(changesDialog).toBeVisible();
  await changesDialog.getByLabel(en['admin.seller.action.reasonLabel']).fill('Please correct the mileage.');
  await changesDialog.getByRole('button', { name: en['admin.seller.action.confirmChanges'] }).click();
  await expect(changesDialog).toHaveCount(0);
  await expect(detail.locator('.admin-publication-summary .admin-pill')).toHaveText(
    en['seller.mine.status.ChangesRequested'],
  );
  await expect(detail.locator('.admin-content-rejection')).toContainText('Please correct the mileage.');
  await expect(section.getByText(en['admin.seller.notice.changes'])).toBeVisible();
  const changes = lastPost(staffRequests, `/${MERCEDES_ID}/changes-requested`);
  expect(changes?.ifMatch).toBe(`"seller-submission-${MERCEDES_ID}-2"`);
  expect((JSON.parse(changes?.body ?? '{}') as { reason?: string }).reason).toBe(
    'Please correct the mileage.',
  );
});

test('seller endpoints enforce RBAC, anti-IDOR uniform 404s and unauthenticated rejection', async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: 'velora_mock_staff', value: '1', url: BASE_URL },
    { name: 'velora_mock_role', value: 'ContentEditor', url: BASE_URL },
  ]);
  await openAdmin(page);

  // ContentEditor has no seller grant: honest denied panel and 403 at the API.
  const section = page.locator('#admin-seller-queue');
  await expect(section).toBeVisible();
  await expect(section).toContainText(en['admin.seller.denied']);
  await expect(section.locator('table.admin-seller-table')).toHaveCount(0);
  const editorAccess = await page.evaluate(async () => {
    const staff = await fetch('/api/v1/commerce/staff/seller-submissions');
    const owner = await fetch('/api/v1/commerce/seller/submissions');
    return [staff.status, owner.status];
  });
  expect(editorAccess).toEqual([403, 403]);

  // SalesAgent may read the queue and detail but has no review controls or review API access.
  await context.addCookies([{ name: 'velora_mock_role', value: 'SalesAgent', url: BASE_URL }]);
  await page.reload();
  await waitForStablePage(page);
  await expect(section.locator('tbody tr')).toHaveCount(4);
  await section
    .locator('tbody tr', { hasText: 'BMW M5' })
    .getByRole('button', { name: en['admin.seller.open'] })
    .click();
  const detail = section.locator('.admin-seller-detail');
  await expect(detail).toContainText(en['admin.seller.policyNote']);
  await expect(detail.getByRole('button', { name: en['admin.seller.action.startReview'] })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: en['admin.seller.action.approve'] })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: en['admin.seller.action.reject'] })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: en['admin.seller.action.requestChanges'] })).toHaveCount(0);
  await expect(detail).toContainText(en['admin.seller.action.noActions']);
  const agentStatus = await page.evaluate(async (bmwId) => {
    const res = await fetch(`/api/v1/commerce/staff/seller-submissions/${bmwId}/approve`, {
      method: 'POST',
      headers: {
        'Idempotency-Key': 'agent-approve-denied',
        'If-Match': `"seller-submission-${bmwId}-1"`,
        'X-CSRF-TOKEN': 'mock-antiforgery-token',
      },
    });
    return res.status;
  }, BMW_ID);
  expect(agentStatus).toBe(403);

  // Customer cannot read, withdraw or view photos of another owner's submission (uniform 404).
  await context.addCookies([{ name: 'velora_mock_role', value: 'Customer', url: BASE_URL }]);
  const idor = await page.evaluate(async ({ foreignId, photoId }) => {
    const headers = {
      'Idempotency-Key': 'customer-idor-withdraw',
      'If-Match': `"seller-submission-${foreignId}-1"`,
      'X-CSRF-TOKEN': 'mock-antiforgery-token',
    };
    const detail = await fetch(`/api/v1/commerce/seller/submissions/${foreignId}`);
    const photo = await fetch(`/api/v1/commerce/seller/submissions/${foreignId}/photos/${photoId}`);
    const withdraw = await fetch(`/api/v1/commerce/seller/submissions/${foreignId}/withdraw`, {
      method: 'POST',
      headers,
    });
    const list = await fetch('/api/v1/commerce/seller/submissions?page=1&pageSize=20');
    const staff = await fetch('/api/v1/commerce/staff/seller-submissions');
    return {
      detail: { status: detail.status, body: (await detail.json()) as { code?: string } },
      photo: { status: photo.status, body: (await photo.json()) as { code?: string } },
      withdraw: { status: withdraw.status, body: (await withdraw.json()) as { code?: string } },
      list: {
        status: list.status,
        totalCount: ((await list.json()) as { totalCount: number }).totalCount,
      },
      staff: staff.status,
    };
  }, { foreignId: FOREIGN_ID, photoId: FOREIGN_PHOTO_ID });
  expect(idor.detail).toEqual({ status: 404, body: expect.objectContaining({ code: 'seller_submission.not_found' }) });
  expect(idor.photo).toEqual({ status: 404, body: expect.objectContaining({ code: 'seller_submission.not_found' }) });
  expect(idor.withdraw).toEqual({ status: 404, body: expect.objectContaining({ code: 'seller_submission.not_found' }) });
  expect(idor.list).toEqual({ status: 200, totalCount: 0 });
  expect(idor.staff).toBe(403);

  // The foreign submission was not mutated by the attempted IDOR withdraw.
  await context.addCookies([{ name: 'velora_mock_role', value: 'Admin', url: BASE_URL }]);
  const unchanged = await page.evaluate(async (foreignId) => {
    const res = await fetch(`/api/v1/commerce/staff/seller-submissions/${foreignId}`);
    const body = (await res.json()) as { status: string };
    return { status: res.status, state: body.status };
  }, FOREIGN_ID);
  expect(unchanged).toEqual({ status: 200, state: 'Submitted' });

  // Without a session every seller, staff and draft endpoint is rejected.
  await context.addCookies([{ name: 'velora_mock_staff', value: '', url: BASE_URL }]);
  const unauthenticated = await page.evaluate(async () => [
    (await fetch('/api/v1/commerce/seller/submissions')).status,
    (await fetch('/api/v1/commerce/staff/seller-submissions')).status,
    (await fetch('/api/v1/platform/drafts/seller-submission')).status,
    (
      await fetch('/api/v1/commerce/seller/photos', {
        method: 'POST',
        body: new FormData(),
      })
    ).status,
  ]);
  expect(unauthenticated).toEqual([401, 401, 401, 401]);
});

test('Persian seller page and staff queue render RTL with localized labels and no blocking axe violations', async ({
  page,
  context,
}) => {
  await applyFixedTheme(page);
  await page.goto('/sell');
  await waitForStablePage(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: fa['seller.title'] })).toBeVisible();
  await expect(page.getByText(fa['seller.draftHintGuest'])).toBeVisible();

  // Persian step validation uses localized messages.
  await page.getByRole('button', { name: fa['seller.next'] }).click();
  await expect(page.getByText(fa['seller.error.makeRequired']).first()).toBeVisible();
  await expectNoBlockingAxe(page, '.seller-page', 'Persian seller wizard');

  // Persian staff queue as an admin.
  await context.addCookies([
    { name: 'velora_mock_staff', value: '1', url: BASE_URL },
    { name: 'velora_mock_role', value: 'Admin', url: BASE_URL },
  ]);
  await page.goto('/admin');
  await waitForStablePage(page);
  const section = page.locator('#admin-seller-queue');
  await expect(section.getByRole('heading', { name: fa['admin.seller.title'] })).toBeVisible();
  await expect(section.locator('tbody tr')).toHaveCount(4);
  const bmwRow = section.locator('tbody tr', { hasText: 'BMW M5' });
  await expect(bmwRow).toContainText(fa['seller.mine.status.Submitted']);
  await bmwRow.getByRole('button', { name: fa['admin.seller.open'] }).click();
  const detail = section.locator('.admin-seller-detail');
  await expect(detail).toContainText(fa['admin.seller.policyNote']);
  await expect(detail).toContainText(fa['seller.mine.status.Submitted']);
  await expectNoBlockingAxe(page, '#admin-seller-queue', 'Persian staff seller queue');
});

test('seller decision notifications merge into the header inbox with owner-scoped source links and mark-read', async ({
  page,
  context,
}) => {
  await context.addCookies(CUSTOMER_COOKIES);
  await applyFixedTheme(page);
  await openSellFromHome(page);
  await expect(page.locator('#seller-mine')).toBeVisible();
  await fillCustomerVehicle(page);
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.photos.title'] })).toBeVisible();
  await uploadThreePhotos(page);
  await page.getByRole('button', { name: en['seller.next'] }).click();
  await expect(page.getByRole('heading', { name: en['seller.review.title'] })).toBeVisible();
  const submitResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/commerce/seller/submissions',
  );
  await page.getByRole('button', { name: en['seller.submit'] }).click();
  const submitted = await submitResponse;
  expect(submitted.status()).toBe(201);
  const created = (await submitted.json()) as { id: string; reference: string; revision: number };

  // Staff request changes with a reason; Commerce stores the owner notification atomically.
  await context.addCookies([{ name: 'velora_mock_role', value: 'SalesManager', url: BASE_URL }]);
  const decision = await page.evaluate(
    async ({ id, revision }) => {
      const res = await fetch(`/api/v1/commerce/staff/seller-submissions/${id}/changes-requested`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `notify-${id}-1`,
          'If-Match': `"seller-submission-${id}-${revision}"`,
          'X-CSRF-TOKEN': 'mock-antiforgery-token',
        },
        body: JSON.stringify({ reason: 'Please add interior photos.' }),
      });
      return { status: res.status, body: (await res.json()) as { revision: number } };
    },
    { id: created.id, revision: created.revision },
  );
  expect(decision.status).toBe(200);

  // Back to the seller: the next drawer open re-syncs both real inboxes.
  await context.addCookies([{ name: 'velora_mock_role', value: 'Customer', url: BASE_URL }]);
  const bell = page.locator('.header-bell');
  await expect(bell).toBeVisible();
  await bell.click();
  const row = page.locator('.notif-item').first();
  await expect(row).toBeVisible();
  await expect(row.locator('.notif-title')).toContainText(created.reference);
  await expect(row).toContainText(en['seller.mine.status.ChangesRequested']);
  await expect(row).toContainText('Please add interior photos.');
  await expect(row).toContainText(en['notify.event.sellerReviewed']);
  await expect(row.locator('.notif-body')).toHaveAttribute('href', /\/sell#seller-mine$/);
  await expect(page.locator('.header-bell-count')).toHaveText('1');

  // Per-row mark-read targets the Commerce endpoint and re-syncs truthfully. The UI is
  // optimistic (the row flips to read immediately), so wait for the POST itself before
  // asserting the server-side inbox state.
  const readRequest = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/api\/v1\/commerce\/seller\/notifications\/[^/]+\/read$/.test(new URL(response.url()).pathname),
  );
  await row.locator('.notif-read-toggle').click();
  const readResponse = await readRequest;
  expect(readResponse.status()).toBe(204);
  await expect(page.locator('.header-bell-count')).toHaveCount(0);
  await expect(row).toHaveClass(/is-read/);
  const inbox = await page.evaluate(async () => {
    const res = await fetch('/api/v1/commerce/seller/notifications?unreadOnly=false&limit=10');
    return {
      status: res.status,
      cacheControl: res.headers.get('cache-control'),
      items: (await res.json()) as { isRead: boolean; reason: string | null }[],
    };
  });
  expect(inbox.status).toBe(200);
  expect(inbox.cacheControl).toContain('no-store');
  expect(inbox.items).toHaveLength(1);
  expect(inbox.items[0]?.isRead).toBe(true);
  expect(inbox.items[0]?.reason).toBe('Please add interior photos.');

  // A role without seller access still gets a working alerts inbox (403 is ignored, not an error).
  await page.keyboard.press('Escape');
  await context.addCookies([{ name: 'velora_mock_role', value: 'ContentEditor', url: BASE_URL }]);
  await bell.click();
  await expect(page.locator('.notif-panel')).toBeVisible();
  await expect(page.locator('.notif-state')).toContainText(en['notify.empty']);
  await expect(page.locator('.notif-panel')).not.toContainText(en['notify.failed']);
});
