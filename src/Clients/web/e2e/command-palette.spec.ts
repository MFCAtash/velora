import { expect, test } from '@playwright/test';

test.describe('command palette', () => {
  test('opens with Ctrl+K, filters real routes and navigates with Enter', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.header-command')).toBeVisible();

    await page.keyboard.press('Control+k');
    const palette = page.locator('.command-palette');
    await expect(palette).toBeVisible();

    const input = page.locator('.command-input');
    await expect(input).toBeFocused();
    await input.fill('catalog');
    await expect(page.locator('.command-item')).toHaveCount(1);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/catalog$/);
    await expect(page.locator('.command-palette')).toHaveCount(0);
  });

  test('closes on Escape and restores focus to the header launcher', async ({ page }) => {
    await page.goto('/');
    const launcher = page.locator('.header-command');
    await expect(launcher).toBeVisible();

    await launcher.click();
    await expect(page.locator('.command-palette')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.command-palette')).toHaveCount(0);
    await expect(launcher).toBeFocused();
  });

  test('does not list the staff-only admin route for anonymous visitors', async ({ page }) => {
    await page.goto('/');
    await page.locator('.header-command').click();
    await page.locator('.command-input').fill('admin');
    await expect(page.locator('.command-item')).toHaveCount(0);
    await expect(page.locator('.command-empty')).toBeVisible();
    await page.keyboard.press('Escape');
  });
});
