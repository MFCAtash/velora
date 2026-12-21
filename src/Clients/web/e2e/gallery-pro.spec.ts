import { expect, test } from '@playwright/test';

test.describe('professional vehicle gallery', () => {
  test('opens the lightbox, navigates and closes with Escape', async ({ page }) => {
    await page.goto('/vehicles/bmw-m5-g90-2026');

    const gallery = page.locator('.detail-gallery.gallery-pro');
    await expect(gallery).toBeVisible();
    await expect(gallery.locator('.gallery-thumb').first()).toBeVisible();
    const counter = gallery.locator('.gallery-counter');
    const before = await counter.textContent();

    await gallery.locator('.gallery-zoom').click();
    const lightbox = page.locator('.gallery-lightbox');
    await expect(lightbox).toBeVisible();
    await expect(lightbox.locator('.gallery-lightbox-image')).toBeVisible();

    await lightbox.locator('.gallery-arrow-next').click();
    await expect(gallery.locator('.gallery-counter')).not.toHaveText(before ?? '');

    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);
  });

  test('thumbnail selection updates the active image', async ({ page }) => {
    await page.goto('/vehicles/bmw-m5-g90-2026');

    const thumbs = page.locator('.gallery-pro .gallery-thumb');
    await expect(thumbs.nth(1)).toBeVisible();
    await thumbs.nth(1).click();
    await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.gallery-pro')).toHaveAttribute('data-gallery-index', '1');
  });
});
