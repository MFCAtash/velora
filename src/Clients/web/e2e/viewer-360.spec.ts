import { expect, test } from '@playwright/test';

test('360 spin viewer rotates through the published frames', async ({ page }) => {
  await page.goto('/vehicles/porsche-911-gt3-rs-2026');

  const viewer = page.locator('.viewer-360');
  await expect(viewer).toBeVisible();

  const dots = viewer.locator('.viewer-360-dot');
  await expect(dots).toHaveCount(6);
  await expect(viewer.locator('.viewer-360-ring')).toContainText('°');
  // Honesty note about the assembled view is always present.
  await expect(viewer.locator('.viewer-360-note')).toBeVisible();

  // Selecting a frame moves the active marker.
  await dots.last().click();
  await expect(dots.last()).toHaveClass(/is-on/);

  // Dragging horizontally rotates away from the first frame.
  await dots.first().click();
  await expect(dots.first()).toHaveClass(/is-on/);

  const stage = viewer.locator('.viewer-360-stage');
  await stage.scrollIntoViewIfNeeded();
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2);
    await page.mouse.up();
  }
  await expect(dots.first()).not.toHaveClass(/is-on/);
});

test('360 viewer only appears for vehicles with a rotation set', async ({ page }) => {
  await page.goto('/vehicles/bmw-m5-g90-2026');
  await expect(page.locator('.detail-title')).toBeVisible();
  await expect(page.locator('.viewer-360')).toHaveCount(0);
});
