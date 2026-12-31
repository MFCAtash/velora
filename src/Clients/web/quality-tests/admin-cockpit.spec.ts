import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { applyFixedTheme, BASE_URL, waitForStablePage } from './support';

/**
 * Staff operations cockpit (I-14) against MSW fixtures mirroring the Platform outbox and
 * Catalog quarantine contracts: RBAC-gated reads, confirmed replay/scan actions with
 * CSRF/idempotency headers, per-resource denied/error states and manual refresh fallback.
 */
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: BASE_URL }]);
});

async function openCockpit(page: Page, role?: string) {
  if (role) {
    await page.context().addCookies([{ name: 'velora_mock_role', value: role, url: BASE_URL }]);
  }
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);
  const section = page.locator('#admin-cockpit');
  await expect(section).toBeVisible();
  return section;
}

function statValue(section: ReturnType<Page['locator']>, label: string) {
  return section
    .locator('.admin-cockpit-stats > div')
    .filter({ has: section.page().locator('dt', { hasText: new RegExp(`^${label}$`) }) })
    .locator('dd');
}

test('admin reviews outbox snapshots, filters, inspects a dead letter and replays it after confirmation', async ({ page }) => {
  const section = await openCockpit(page, 'Admin');
  const outbox = section.getByRole('region', { name: 'Outbox status' });
  const dead = section.getByRole('region', { name: 'Dead letters (DLQ)' });
  const deferred = section.getByRole('region', { name: 'Deferred jobs' });
  const media = section.getByRole('region', { name: 'Quarantined media' });

  await expect(dead.locator('tbody tr')).toHaveCount(1);
  await expect(deferred.locator('tbody tr')).toHaveCount(2);
  await expect(media.locator('tbody tr')).toHaveCount(2);
  await expect(statValue(outbox, 'Pending')).toHaveText('4');
  await expect(statValue(outbox, 'Retrying')).toHaveText('0');
  await expect(statValue(outbox, 'Dead-lettered')).toHaveText('1');
  await expect(statValue(outbox, 'Processed')).toHaveText('12');
  await expect(section).toContainText('Showing 5 of 5');
  await expect(section).toContainText('Live updates are not connected yet');

  // Details expose metadata only; the event payload stays hidden.
  const deadRow = dead.locator('tbody tr', { hasText: 'catalog.vehicle.published' });
  await deadRow.getByRole('button', { name: 'Details' }).click();
  const detail = dead.locator('.admin-cockpit-detail');
  await expect(detail).toContainText('Message details');
  await expect(detail).toContainText('aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa');
  await expect(detail).toContainText('bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb');
  await expect(detail).toContainText('Order confirmation handler timed out after 3 attempts.');
  await expect(detail).toContainText('Payload content is not shown here');
  await expect(detail).not.toContainText('vehicleId');
  await detail.getByRole('button', { name: 'Close' }).click();
  await expect(detail).toHaveCount(0);

  // Client-side filter narrows all three tables and reports the visible count.
  const filter = section.getByLabel('Filter operations');
  await filter.fill('eqe');
  await expect(section).toContainText('Showing 1 of 5');
  await expect(dead).toContainText('No items match this filter.');
  await expect(deferred).toContainText('No items match this filter.');
  await expect(media.locator('tbody tr')).toHaveCount(1);
  await expect(media.locator('tbody tr')).toContainText('eqe-side.jpg');
  await filter.fill('');
  await expect(section).toContainText('Showing 5 of 5');

  const axe = await new AxeBuilder({ page }).include('#admin-cockpit').analyze();
  expect(
    axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical'),
  ).toEqual([]);

  let replayHeaders: Record<string, string> | null = null;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/replay')) {
      replayHeaders = request.headers();
    }
  });

  await deadRow.getByRole('button', { name: 'Replay' }).click();
  const dialog = page.getByRole('dialog', { name: 'Replay dead-lettered message' });
  await expect(dialog).toContainText('catalog.vehicle.published returns to the pending queue with a fresh retry budget.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(replayHeaders).toBeNull();

  await deadRow.getByRole('button', { name: 'Replay' }).click();
  await dialog.getByRole('button', { name: 'Replay message' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(section.getByRole('status')).toHaveText('The message was returned to the pending queue.');
  await expect(dead).toContainText('No dead letters.');
  await expect(deferred.locator('tbody tr')).toHaveCount(3);
  await expect(statValue(outbox, 'Pending')).toHaveText('5');
  await expect(statValue(outbox, 'Dead-lettered')).toHaveText('0');
  expect(replayHeaders).not.toBeNull();
  expect(replayHeaders!['x-csrf-token']).toBe('mock-antiforgery-token');
  expect(replayHeaders!['idempotency-key']).toBeTruthy();
});

test('admin confirms quarantine scanning with CSRF/idempotency and sees processed and rejected outcomes', async ({ page, context }) => {
  const section = await openCockpit(page, 'Admin');
  const media = section.getByRole('region', { name: 'Quarantined media' });
  await expect(media.locator('tbody tr')).toHaveCount(2);

  let scanHeaders: Record<string, string> | null = null;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/process')) {
      scanHeaders = request.headers();
    }
  });

  const frontRow = media.locator('tbody tr', { hasText: 'm5-front.png' });
  await frontRow.getByRole('button', { name: 'Scan and process' }).click();
  const dialog = page.getByRole('dialog', { name: 'Scan and process quarantined file' });
  await expect(dialog).toContainText('File m5-front.png will be scanned');
  await dialog.getByRole('button', { name: 'Scan and process' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(section.getByRole('status')).toHaveText('The scan was clean and the file was processed.');
  await expect(media.locator('tbody tr')).toHaveCount(1);
  await expect(media.locator('tbody tr')).not.toContainText('m5-front.png');
  expect(scanHeaders).not.toBeNull();
  expect(scanHeaders!['x-csrf-token']).toBe('mock-antiforgery-token');
  expect(scanHeaders!['idempotency-key']).toBeTruthy();

  // Simulate the scanner flagging the remaining upload as infected.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'media-infected', url: BASE_URL }]);
  const sideRow = media.locator('tbody tr', { hasText: 'eqe-side.jpg' });
  await sideRow.getByRole('button', { name: 'Scan and process' }).click();
  await dialog.getByRole('button', { name: 'Scan and process' }).click();
  await expect(section.getByRole('status')).toHaveText('The scan found the file infected and it was rejected.');
  await expect(media).toContainText('No quarantined media.');
});

test('support reads the outbox cockpit but is denied quarantine and has no replay or scan controls', async ({ page }) => {
  const section = await openCockpit(page, 'Support');
  const dead = section.getByRole('region', { name: 'Dead letters (DLQ)' });
  const deferred = section.getByRole('region', { name: 'Deferred jobs' });
  const media = section.getByRole('region', { name: 'Quarantined media' });

  await expect(dead.locator('tbody tr')).toHaveCount(1);
  await expect(deferred.locator('tbody tr')).toHaveCount(2);
  await expect(media).toContainText('Your account is not permitted to view this section.');
  await expect(media.locator('table')).toHaveCount(0);
  await expect(section.getByRole('button', { name: 'Replay' })).toHaveCount(0);
  await expect(section.getByRole('button', { name: 'Scan and process' })).toHaveCount(0);

  // Server-side RBAC in the mock still refuses actions the role does not grant.
  const statuses = await page.evaluate(async () => {
    const replay = await fetch('/api/v1/platform/outbox/aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const quarantine = await fetch('/api/v1/catalog/admin/media/quarantine');
    return [replay.status, quarantine.status];
  });
  expect(statuses).toEqual([403, 403]);
});

test('content editor scans quarantine uploads while outbox sections render denied', async ({ page }) => {
  const section = await openCockpit(page, 'ContentEditor');
  const outbox = section.getByRole('region', { name: 'Outbox status' });
  const dead = section.getByRole('region', { name: 'Dead letters (DLQ)' });
  const deferred = section.getByRole('region', { name: 'Deferred jobs' });
  const media = section.getByRole('region', { name: 'Quarantined media' });

  await expect(outbox).toContainText('Your account is not permitted to view this section.');
  await expect(outbox.locator('.admin-cockpit-stats')).toHaveCount(0);
  await expect(dead).toContainText('Your account is not permitted to view this section.');
  await expect(deferred).toContainText('Your account is not permitted to view this section.');
  await expect(section.getByRole('button', { name: 'Replay' })).toHaveCount(0);
  await expect(media.locator('tbody tr')).toHaveCount(2);
  await expect(media.getByRole('button', { name: 'Scan and process' })).toHaveCount(2);

  await media.locator('tbody tr', { hasText: 'm5-front.png' }).getByRole('button', { name: 'Scan and process' }).click();
  const dialog = page.getByRole('dialog', { name: 'Scan and process quarantined file' });
  await dialog.getByRole('button', { name: 'Scan and process' }).click();
  await expect(section.getByRole('status')).toHaveText('The scan was clean and the file was processed.');
  await expect(media.locator('tbody tr')).toHaveCount(1);
});

test('an outbox outage shows a per-resource error while media stays available and Refresh recovers', async ({ page, context }) => {
  await context.addCookies([{ name: 'velora_mock_fail', value: 'outbox', url: BASE_URL }]);
  const section = await openCockpit(page, 'Admin');
  const outbox = section.getByRole('region', { name: 'Outbox status' });
  const dead = section.getByRole('region', { name: 'Dead letters (DLQ)' });
  const deferred = section.getByRole('region', { name: 'Deferred jobs' });
  const media = section.getByRole('region', { name: 'Quarantined media' });

  await expect(outbox).toContainText('This section could not be loaded.');
  await expect(dead).toContainText('This section could not be loaded.');
  await expect(deferred).toContainText('This section could not be loaded.');
  await expect(media.locator('tbody tr')).toHaveCount(2);

  await context.addCookies([{ name: 'velora_mock_fail', value: 'none', url: BASE_URL }]);
  await section.getByRole('button', { name: 'Refresh' }).click();
  await expect(dead.locator('tbody tr')).toHaveCount(1);
  await expect(deferred.locator('tbody tr')).toHaveCount(2);
  await expect(outbox.locator('.admin-cockpit-stats')).toBeVisible();
  await expect(section).toContainText('Last refreshed:');
});

test('replay conflict and scanner outage are reported clearly while the refreshed list stays consistent', async ({ page, context }) => {
  const section = await openCockpit(page, 'Admin');
  const outbox = section.getByRole('region', { name: 'Outbox status' });
  const dead = section.getByRole('region', { name: 'Dead letters (DLQ)' });
  const deferred = section.getByRole('region', { name: 'Deferred jobs' });
  const media = section.getByRole('region', { name: 'Quarantined media' });

  // Another operator replayed the row between our read and our click: 409 + refreshed lists.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'outbox-replay-conflict', url: BASE_URL }]);
  await dead.locator('tbody tr').getByRole('button', { name: 'Replay' }).click();
  const replayDialog = page.getByRole('dialog', { name: 'Replay dead-lettered message' });
  await replayDialog.getByRole('button', { name: 'Replay message' }).click();
  await expect(replayDialog).toHaveCount(0);
  await expect(section.getByRole('alert')).toHaveText(
    'This message is no longer a dead letter; the latest list was loaded.',
  );
  await expect(dead).toContainText('No dead letters.');
  await expect(deferred.locator('tbody tr')).toHaveCount(3);
  await expect(statValue(outbox, 'Dead-lettered')).toHaveText('0');
  await expect(statValue(outbox, 'Pending')).toHaveText('5');

  // Scanner unavailable keeps the file quarantined; clearing the outage lets an explicit retry succeed.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'media-scan', url: BASE_URL }]);
  const frontRow = media.locator('tbody tr', { hasText: 'm5-front.png' });
  await frontRow.getByRole('button', { name: 'Scan and process' }).click();
  const scanDialog = page.getByRole('dialog', { name: 'Scan and process quarantined file' });
  await scanDialog.getByRole('button', { name: 'Scan and process' }).click();
  await expect(scanDialog).toHaveCount(0);
  await expect(section.getByRole('alert')).toHaveText('The scanner is unavailable; the file remains quarantined.');
  await expect(media.locator('tbody tr')).toHaveCount(2);

  await context.addCookies([{ name: 'velora_mock_fail', value: 'none', url: BASE_URL }]);
  await frontRow.getByRole('button', { name: 'Scan and process' }).click();
  await scanDialog.getByRole('button', { name: 'Scan and process' }).click();
  await expect(section.getByRole('status')).toHaveText('The scan was clean and the file was processed.');
  await expect(media.locator('tbody tr')).toHaveCount(1);
});


async function openMediaPanel(page: Page, role?: string) {
  await openCockpit(page, role);
  const panel = page.locator('#admin-media');
  await expect(panel).toBeVisible();
  return panel;
}

async function fillMediaForm(page: Page, panel: ReturnType<Page['locator']>) {
  await panel.getByLabel('Vehicle ID').fill('bmw-m5-g90-2026');
  await panel.locator('input[type=file]').setInputFiles({
    name: 'm5-front.png',
    mimeType: 'image/png',
    buffer: PNG_BYTES,
  });
  await panel.getByLabel('Alt text').fill('Front three-quarter view');
  await panel.getByLabel('Angle').fill('front');
  await panel.getByLabel('Credit / photographer').fill('Velora Studio');
  await panel.getByLabel('Usage license').fill('Editorial');
  await panel.getByLabel('Source URL').fill('https://example.test/m5-front');
  await panel.getByLabel('License expiry').fill('2027-01-31');
}

test('admin uploads vehicle media directly through presign + PUT + complete and sees it in quarantine', async ({ page }) => {
  const panel = await openMediaPanel(page, 'Admin');

  const requests: { method: string; path: string; headers: Record<string, string> }[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes('/api/v1/catalog/vehicles/bmw-m5-g90-2026/media') ||
        url.pathname.startsWith('/media/quarantine/direct/')) {
      requests.push({ method: request.method(), path: url.pathname, headers: request.headers() });
    }
  });

  await panel.getByRole('button', { name: 'Upload to quarantine' }).click();
  await expect(panel).toContainText('A vehicle ID is required.');
  await expect(panel).toContainText('Choose an image file.');
  await expect(panel).toContainText('Alt text is required');
  await expect(panel.getByRole('alert')).toHaveCount(1);
  expect(requests).toHaveLength(0);

  await fillMediaForm(page, panel);
  const axe = await new AxeBuilder({ page }).include('#admin-media').analyze();
  expect(
    axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical'),
  ).toEqual([]);

  await panel.getByRole('button', { name: 'Upload to quarantine' }).click();
  const status = panel.getByRole('status');
  await expect(status).toContainText('was stored in quarantine as #101 with status Quarantined');
  await expect(status).toContainText('via direct upload (presign)');
  await expect(status).toContainText('Scan and process it from the Quarantined media section');

  const presign = requests.find((entry) => entry.path.endsWith('/media/presign'));
  const put = requests.find((entry) => entry.method === 'PUT');
  const complete = requests.find((entry) => entry.path.endsWith('/media/complete'));
  const multipart = requests.find(
    (entry) => entry.method === 'POST' && entry.path.endsWith('/media') && !entry.path.endsWith('/presign'),
  );
  expect(presign).toBeDefined();
  expect(presign!.headers['x-csrf-token']).toBe('mock-antiforgery-token');
  expect(presign!.headers['idempotency-key']).toBeTruthy();
  expect(put).toBeDefined();
  expect(put!.path.startsWith('/media/quarantine/direct/')).toBe(true);
  expect(put!.headers['content-type']).toBe('image/png');
  expect(put!.headers['x-csrf-token']).toBeUndefined();
  expect(complete).toBeDefined();
  expect(complete!.headers['x-csrf-token']).toBe('mock-antiforgery-token');
  expect(complete!.headers['idempotency-key']).toBeTruthy();
  expect(multipart).toBeUndefined();

  // The new upload is visible in the quarantine table after an explicit refresh.
  const cockpit = page.locator('#admin-cockpit');
  await cockpit.getByRole('button', { name: 'Refresh' }).click();
  const quarantine = cockpit.getByRole('region', { name: 'Quarantined media' });
  await expect(quarantine.locator('tbody tr')).toHaveCount(3);
  await expect(
    quarantine.locator('tbody tr', { hasText: 'bmw-m5-g90-2026' }).filter({ hasText: 'm5-front.png' }),
  ).toHaveCount(2);
});

test('media upload falls back to multipart with CSRF and idempotency when presign is unavailable', async ({ page, context }) => {
  await context.addCookies([{ name: 'velora_mock_fail', value: 'media-presign-unavailable', url: BASE_URL }]);
  const panel = await openMediaPanel(page, 'ContentEditor');

  const requests: { method: string; path: string; headers: Record<string, string> }[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes('/api/v1/catalog/vehicles/bmw-m5-g90-2026/media') ||
        url.pathname.startsWith('/media/quarantine/direct/')) {
      requests.push({ method: request.method(), path: url.pathname, headers: request.headers() });
    }
  });

  await fillMediaForm(page, panel);
  await panel.getByRole('button', { name: 'Upload to quarantine' }).click();
  const status = panel.getByRole('status');
  await expect(status).toContainText('with status Quarantined');
  await expect(status).toContainText('via multipart fallback');

  const presign = requests.find((entry) => entry.path.endsWith('/media/presign'));
  const put = requests.find((entry) => entry.method === 'PUT');
  const multipart = requests.find(
    (entry) => entry.method === 'POST' && entry.path.endsWith('/media') && !entry.path.endsWith('/presign'),
  );
  expect(presign).toBeDefined();
  expect(put).toBeUndefined();
  expect(multipart).toBeDefined();
  expect(multipart!.headers['content-type']).toContain('multipart/form-data');
  expect(multipart!.headers['x-csrf-token']).toBe('mock-antiforgery-token');
  expect(multipart!.headers['idempotency-key']).toBeTruthy();
});

test('media upload reports storage outages, and support is denied the form and the API', async ({ page, context }) => {
  await context.addCookies([{ name: 'velora_mock_fail', value: 'media-upload', url: BASE_URL }]);
  const panel = await openMediaPanel(page, 'Admin');

  await fillMediaForm(page, panel);
  await panel.getByRole('button', { name: 'Upload to quarantine' }).click();
  await expect(panel.getByRole('alert')).toHaveText(
    'The media storage or upload service is temporarily unavailable.',
  );
  await expect(panel.getByRole('status')).toHaveCount(0);

  await context.addCookies([{ name: 'velora_mock_fail', value: 'none', url: BASE_URL }]);
  await panel.getByRole('button', { name: 'Upload to quarantine' }).click();
  await expect(panel.getByRole('status')).toContainText('with status Quarantined');

  await context.addCookies([{ name: 'velora_mock_role', value: 'Support', url: BASE_URL }]);
  const deniedPanel = await openMediaPanel(page, 'Support');
  await expect(deniedPanel).toContainText('Your account is not permitted to upload media.');
  await expect(deniedPanel.getByRole('button', { name: 'Upload to quarantine' })).toHaveCount(0);
  const status = await page.evaluate(async () => {
    const response = await fetch('/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: 'image/png', sizeBytes: 128 }),
    });
    return response.status;
  });
  expect(status).toBe(403);
});
