import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fa } from '../src/i18n/messages';
import { createMockStaffArticles } from '../src/mocks/fixtures/staffArticles';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Staff editorial content admin (F3) against MSW fixtures mirroring the Content module
 * contract: article queue, structured create/edit, review/publish workflow, schedule,
 * archive, revisions diff/restore, staff preview and strong-ETag conflict handling.
 */
test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'velora_mock_staff', value: '1', url: 'http://127.0.0.1:5175' }]);
});

async function openSection(page: import('@playwright/test').Page) {
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);
  const section = page.locator('#admin-content');
  await expect(section).toBeVisible();
  await expect(section.locator('tbody tr').first()).toBeVisible();
  return section;
}

test('staff lists, filters, opens an article and moves it through review to publish with If-Match', async ({ page }) => {
  const section = await openSection(page);
  const row = section.locator('tbody tr', { hasText: 'Five-year ownership cost' });
  await expect(row).toContainText('In review');

  // Filter to drafts only and back.
  await section.getByLabel('Status').selectOption('Draft');
  await section.getByRole('button', { name: 'Apply filters' }).click();
  await expect(section.locator('tbody tr')).toHaveCount(1);
  await expect(section.locator('tbody tr', { hasText: 'Future mobility guide' })).toBeVisible();
  await section.getByRole('button', { name: 'Clear' }).click();
  await expect(section.locator('tbody tr')).toHaveCount(3);

  let actionIfMatch = '';
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/publish')) {
      actionIfMatch = request.headers()['if-match'] ?? '';
    }
  });

  await row.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  await expect(detail).toContainText('Version 2');
  await expect(detail).toContainText('Five-year ownership cost: what to include');
  await expect(detail).toContainText('Blocks: 2');

  const axe = await new AxeBuilder({ page }).include('#admin-content').analyze();
  expect(
    axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical'),
  ).toEqual([]);

  await detail.getByRole('button', { name: 'Publish' }).click();
  await expect(detail.getByText('Published', { exact: true })).toBeVisible();
  await expect(detail.getByText('Version 3')).toBeVisible();
  expect(actionIfMatch).toBe('"article-22222222222272228222222222222222-2"');
  await expect(row).toContainText('Published');
  await expect(detail.getByRole('button', { name: 'Archive' })).toBeVisible();
});

test('staff creates a draft with validation, edits it, schedules, cancels the schedule and archives', async ({ page }) => {
  const section = await openSection(page);
  await section.getByRole('button', { name: 'New article' }).click();
  const dialog = page.getByRole('dialog', { name: 'New article' });

  // Empty submit is blocked client-side with field-level guidance.
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(dialog.getByRole('alert').first()).toContainText('Slug must be');
  await expect(dialog.getByText('Title must be between 2 and 200 characters.')).toBeVisible();

  await dialog.getByLabel('Slug').fill('winter-tire-guide');
  await dialog.getByLabel('Title').fill('Winter tyre buying guide');
  await dialog.getByLabel('Summary').fill('What to check before buying winter tyres.');
  await dialog.getByLabel('Text').fill('Check the manufacturing date and the three-peak mountain snowflake mark.');
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(dialog).toHaveCount(0);

  const detail = section.locator('.admin-content-detail');
  await expect(detail).toContainText('Winter tyre buying guide');
  await expect(detail).toContainText('Version 1');

  // Edit and add a second translation with a structured block list.
  await detail.getByRole('button', { name: 'Edit content' }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit article' });
  await expect(editDialog.getByLabel('Title')).toHaveValue('Winter tyre buying guide');
  await editDialog.getByLabel('Title').fill('Winter tyre buying guide 2026');
  await editDialog.getByRole('button', { name: 'Add block' }).click();
  await editDialog.getByLabel('Block type').nth(1).selectOption('image');
  await editDialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(editDialog.getByRole('alert')).toContainText('Media URL must start');

  await editDialog.getByLabel('Block type').nth(1).selectOption('list');
  await editDialog.getByLabel('Items (one per line)').fill('Check the date code\nCheck the snowflake mark');
  await editDialog.getByLabel('Change summary (optional)').first().fill('Clarify the year');
  await editDialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(editDialog).toHaveCount(0);
  await expect(detail).toContainText('Winter tyre buying guide 2026');
  await expect(detail).toContainText('Version 2');
  await expect(detail).toContainText('Blocks: 2');

  // Submit for review, then schedule and cancel the schedule.
  await detail.getByRole('button', { name: 'Submit for review' }).click();
  await expect(detail.getByText('In review', { exact: true })).toBeVisible();
  const scheduleForm = detail.locator('.admin-content-schedule');
  await scheduleForm.getByLabel('Publication time (local time)').fill('2020-01-02T10:00');
  await scheduleForm.getByRole('button', { name: 'Schedule publication' }).click();
  await expect(scheduleForm.getByText('The publication time must be in the future.')).toBeVisible();
  await scheduleForm.getByLabel('Publication time (local time)').fill('2030-01-02T10:00');
  await scheduleForm.getByRole('button', { name: 'Schedule publication' }).click();
  await expect(detail.getByText('Scheduled', { exact: true })).toBeVisible();
  await expect(detail).toContainText('Scheduled for:');
  await detail.getByRole('button', { name: 'Cancel schedule' }).click();
  await expect(detail.getByText('In review', { exact: true })).toBeVisible();

  // Preview opens the staff preview with the rendered blocks.
  await detail.getByRole('button', { name: 'Preview' }).click();
  const preview = page.getByRole('dialog', { name: /Preview: Winter tyre buying guide 2026/ });
  await expect(preview).toContainText('Staff preview');
  await expect(preview).toContainText('Check the date code');
  await preview.getByRole('button', { name: 'Close' }).click();

  // Archive requires confirmation and then locks editing.
  await detail.getByRole('button', { name: 'Archive' }).click();
  const confirm = page.getByRole('dialog', { name: 'Archive article' });
  await confirm.getByRole('button', { name: 'Archive article' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(detail.getByText('Archived', { exact: true })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Edit content' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Archive' })).toHaveCount(0);
});

test('a stale edit precondition reloads the latest article instead of overwriting', async ({ page, context }) => {
  const section = await openSection(page);
  const row = section.locator('tbody tr', { hasText: 'Future mobility guide' });
  await row.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  await expect(detail).toContainText('Version 1');

  await detail.getByRole('button', { name: 'Edit content' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit article' });
  await dialog.getByLabel('Title').fill('Future mobility guide (edited)');

  // Simulate another editor committing a change between this tab's read and write.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'content-stale', url: 'http://127.0.0.1:5175' }]);
  await dialog.getByRole('button', { name: 'Save draft' }).click();

  await expect(dialog).toHaveCount(0);
  const alert = section.locator('.admin-content-notice.is-error');
  await expect(alert).toContainText('The article changed in the meantime; the latest version was reloaded.');
  await expect(detail).toContainText('Version 2');
  await expect(detail).toContainText('Future mobility guide');
  await expect(detail).not.toContainText('Future mobility guide (edited)');

  // After reload the fresh ETag allows a normal edit.
  await context.addCookies([{ name: 'velora_mock_fail', value: 'none', url: 'http://127.0.0.1:5175' }]);
  await detail.getByRole('button', { name: 'Edit content' }).click();
  const retry = page.getByRole('dialog', { name: 'Edit article' });
  await retry.getByLabel('Title').fill('Future mobility guide v2');
  await retry.getByRole('button', { name: 'Save draft' }).click();
  await expect(retry).toHaveCount(0);
  await expect(detail).toContainText('Future mobility guide v2');
  await expect(detail).toContainText('Version 3');
});

test('staff inspects revision diffs and restores an older revision into draft', async ({ page }) => {
  const section = await openSection(page);
  const row = section.locator('tbody tr', { hasText: 'A practical guide to comparing trim levels' });
  await row.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  await expect(detail).toContainText('Published');

  const revisions = detail.locator('.admin-content-revision');
  await expect(revisions).toHaveCount(2);
  await expect(revisions.first()).toContainText('Revision 2');

  // Revision 1 diffs against the empty baseline (fromRevision: 0).
  await revisions.nth(1).getByRole('button', { name: 'Diff' }).click();
  const diff = detail.locator('.admin-content-diff');
  await expect(diff).toContainText('Diff from revision 0 to 1');
  await expect(diff.locator('tbody tr').first()).toBeVisible();
  await expect(diff.locator('tbody tr').first()).toContainText('translation');
  await expect(diff.locator('tbody tr').first()).toContainText('added');

  await revisions.nth(1).getByRole('button', { name: 'Restore' }).click();
  const confirm = page.getByRole('dialog', { name: 'Restore revision 1' });
  await expect(confirm).toContainText('returns the article to draft');
  await confirm.getByLabel('Change summary (optional)').fill('Restore English-only revision');
  await confirm.getByRole('button', { name: 'Restore revision' }).click();
  await expect(confirm).toHaveCount(0);

  await expect(section.locator('.admin-content-notice')).toContainText('Revision restored.');
  await expect(detail.getByText('Draft', { exact: true })).toBeVisible();
  await expect(detail).toContainText('Version 4');
  await expect(detail.locator('.admin-content-revision')).toHaveCount(3);
  await expect(row).toContainText('Draft');

  // Restored draft only carries the single English translation.
  await expect(detail.locator('.admin-content-translation-list li')).toHaveCount(1);
});

test('rejecting requires a reason, shows the notice and clears it on publish', async ({ page }) => {
  const section = await openSection(page);
  const row = section.locator('tbody tr', { hasText: 'Five-year ownership cost' });
  await row.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  let rejectBody: unknown = null;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/reject')) {
      rejectBody = request.postDataJSON();
    }
  });

  await detail.getByRole('button', { name: 'Reject to draft' }).click();
  const dialog = page.getByRole('dialog', { name: 'Return article to draft' });
  await expect(dialog).toContainText('your reason is recorded');
  await dialog.getByRole('button', { name: 'Return to draft' }).click();
  await expect(dialog.getByText('Enter a rejection reason.')).toBeVisible();
  await expect(detail.getByText('In review', { exact: true })).toBeVisible();
  await expect(rejectBody).toBeNull();

  await dialog
    .getByLabel('Rejection reason (required)')
    .fill('  Add a dated source for the ownership cost claim.  ');
  await dialog.getByRole('button', { name: 'Return to draft' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(section.locator('.admin-content-notice')).toContainText('returned to draft');
  await expect(detail.getByText('Draft', { exact: true })).toBeVisible();
  expect(rejectBody).toEqual({ reason: 'Add a dated source for the ownership cost claim.' });

  const rejection = detail.locator('.admin-content-rejection');
  await expect(rejection).toContainText('Last rejection reason');
  await expect(rejection).toContainText('Add a dated source for the ownership cost claim.');
  await expect(rejection).toContainText('Rejected by staff@velora.test');
  await expect(detail.locator('.admin-content-retention')).toContainText(
    'Revision 1 and the 99 newest revisions are kept',
  );

  // Resubmitting keeps the notice visible until publication clears it.
  await detail.getByRole('button', { name: 'Submit for review' }).click();
  await expect(detail.getByText('In review', { exact: true })).toBeVisible();
  await expect(detail.locator('.admin-content-rejection')).toBeVisible();
  await detail.getByRole('button', { name: 'Publish' }).click();
  await expect(detail.getByText('Published', { exact: true })).toBeVisible();
  await expect(detail.locator('.admin-content-rejection')).toHaveCount(0);
});

test('content API failures and unauthorized roles show honest copy instead of a broken panel', async ({ page, context }) => {
  await context.addCookies([{ name: 'velora_mock_fail', value: 'content-forbidden', url: 'http://127.0.0.1:5175' }]);
  await applyFixedTheme(page);
  await page.goto('/en/admin');
  await waitForStablePage(page);
  const section = page.locator('#admin-content');
  await expect(section).toBeVisible();
  await expect(section.locator('.admin-empty')).toContainText('You do not have permission to view editorial content.');
  await expect(section.getByRole('button', { name: 'New article' })).toHaveCount(0);
});

test('a ContentEditor can edit and submit drafts but no publish-stage control is offered', async ({ page, context }) => {
  await context.addCookies([{ name: 'velora_mock_role', value: 'ContentEditor', url: 'http://127.0.0.1:5175' }]);
  const section = await openSection(page);

  // Draft: edit and submit are offered; archive (publish permission) is not.
  const draftRow = section.locator('tbody tr', { hasText: 'Future mobility guide' });
  await draftRow.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  await expect(detail.getByRole('button', { name: 'Edit content' })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Submit for review' })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Archive' })).toHaveCount(0);

  // In review: publish/reject/schedule/archive require Content:publish and are hidden.
  const reviewRow = section.locator('tbody tr', { hasText: 'Five-year ownership cost' });
  await reviewRow.getByRole('button', { name: 'Open' }).click();
  await expect(detail).toContainText('Five-year ownership cost: what to include');
  await expect(detail.getByRole('button', { name: 'Edit content' })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Publish' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Reject to draft' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Archive' })).toHaveCount(0);
  await expect(detail.locator('.admin-content-schedule')).toHaveCount(0);
});

test('Persian admin renders the editorial panel RTL with Persian workflow labels', async ({ page }) => {
  // Copy and fixture strings come from the dictionary/fixture, not hard-coded literals.
  const guide = createMockStaffArticles()[0]!;
  const guideFa = guide.translations.find((translation) => translation.locale === 'fa')!;
  await applyFixedTheme(page);
  await page.goto('/admin');
  await waitForStablePage(page);
  const section = page.locator('#admin-content');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: fa['admin.content.title'] })).toBeVisible();
  const row = section.locator('tbody tr', { hasText: guideFa.title });
  await expect(row).toBeVisible();
  await expect(row).toContainText(fa['admin.content.status.Published']);
  const axe = await new AxeBuilder({ page }).include('#admin-content').analyze();
  expect(
    axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical'),
  ).toEqual([]);
});

test('editorial drafts save to the owner account, restore the active article and discard cleanly', async ({ page }) => {
  const section = await openSection(page);
  const readDraft = async () =>
    page.evaluate(async () => {
      const response = await fetch('/api/v1/platform/drafts/admin-content-article');
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Unexpected draft status ${response.status}`);
      return (await response.json()) as {
        key: string;
        revision: number;
        data: { target: string; articleId: string; form: { translations: Array<{ slug: string; title: string; blocks: Array<{ text: string }> }> } };
      };
    });

  await section.getByRole('button', { name: 'New article' }).click();
  const dialog = page.getByRole('dialog', { name: 'New article' });
  const draftBar = dialog.locator('.form-draft-bar');
  await expect(draftBar).toBeVisible();
  await expect(draftBar.locator('.form-draft-hint')).toContainText('saved to your account');
  await dialog.getByLabel('Slug').fill('draft-tyre-guide');
  await dialog.getByLabel('Title').fill('Draft tyre guide');
  await dialog.getByLabel('Text').fill('Draft body that must survive closing the dialog.');
  await expect(draftBar).toHaveAttribute('data-draft-status', 'saved', { timeout: 6000 });
  await expect(draftBar.locator('.form-draft-status')).toHaveText('Draft saved.');

  await expect.poll(async () => (await readDraft())?.revision).toBe(1);
  const saved = await readDraft();
  expect(saved?.key).toBe('admin-content-article');
  expect(saved?.data.target).toBe('create');
  expect(saved?.data.articleId).toBe('');
  expect(saved?.data.form.translations[0]?.slug).toBe('draft-tyre-guide');
  expect(saved?.data.form.translations[0]?.title).toBe('Draft tyre guide');
  expect(saved?.data.form.translations[0]?.blocks[0]?.text).toBe(
    'Draft body that must survive closing the dialog.'
  );

  // Cancelling keeps the draft; reopening the editor restores the saved work.
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await section.getByRole('button', { name: 'New article' }).click();
  const reopened = page.getByRole('dialog', { name: 'New article' });
  await expect(reopened.getByLabel('Title')).toHaveValue('Draft tyre guide');
  await expect(reopened.getByLabel('Slug')).toHaveValue('draft-tyre-guide');
  await expect(reopened.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'restored');
  await expect(reopened.locator('.form-draft-status')).toHaveText('Saved draft restored.');

  // Discard clears the form and deletes the account draft.
  await reopened.getByRole('button', { name: 'Discard draft' }).click();
  await expect(reopened.getByLabel('Title')).toHaveValue('');
  await expect(reopened.getByLabel('Slug')).toHaveValue('');
  await expect(reopened.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'idle');
  await expect.poll(async () => readDraft()).toBeNull();
  await reopened.getByRole('button', { name: 'Cancel' }).click();
  await expect(reopened).toHaveCount(0);

  // A draft for one article is never restored into another article's edit dialog.
  const firstRow = section.locator('tbody tr', { hasText: 'Future mobility guide' });
  await firstRow.getByRole('button', { name: 'Open' }).click();
  const detail = section.locator('.admin-content-detail');
  await detail.getByRole('button', { name: 'Edit content' }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit article' });
  await editDialog.getByLabel('Title').fill('Scoped edit draft');
  await expect(editDialog.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'saved', {
    timeout: 6000
  });
  await expect.poll(async () => (await readDraft())?.data.target).toBe('edit');
  await editDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(editDialog).toHaveCount(0);

  const otherRow = section.locator('tbody tr', { hasText: 'Five-year ownership cost' });
  await otherRow.getByRole('button', { name: 'Open' }).click();
  await expect(detail).toContainText('Five-year ownership cost: what to include');
  await detail.getByRole('button', { name: 'Edit content' }).click();
  const otherDialog = page.getByRole('dialog', { name: 'Edit article' });
  await expect(otherDialog.getByLabel('Title')).toHaveValue('Five-year ownership cost: what to include');
  await expect(otherDialog.getByLabel('Title')).not.toHaveValue('Scoped edit draft');
  await otherDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(otherDialog).toHaveCount(0);
  expect(await readDraft()).not.toBeNull();

  // Opening and closing another article's editor must not delete the saved draft.
  await firstRow.getByRole('button', { name: 'Open' }).click();
  await detail.getByRole('button', { name: 'Edit content' }).click();
  const restoredDialog = page.getByRole('dialog', { name: 'Edit article' });
  await expect(restoredDialog.getByLabel('Title')).toHaveValue('Scoped edit draft');
  await expect(restoredDialog.locator('.form-draft-bar')).toHaveAttribute('data-draft-status', 'restored');
  await restoredDialog.getByRole('button', { name: 'Discard draft' }).click();
  await expect.poll(async () => readDraft()).toBeNull();
  await restoredDialog.getByRole('button', { name: 'Cancel' }).click();
});
