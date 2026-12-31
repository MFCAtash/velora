import { expect, test } from '@playwright/test';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Phase 2 share-link quality coverage for favorites and garage collections:
 * shared links carry only vehicle ids (and an optional collection name), load without signing in,
 * expose a copyable address, copy honestly, and favorites can be imported locally.
 */

const M5 = 'bmw-m5-g90-2026';
const M4 = 'bmw-m4-competition-2026';

async function stubClipboard(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __copied: string | null }).__copied = null;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as unknown as { __copied: string | null }).__copied = text;
        }
      }
    });
  });
}

test.describe('Phase 2 favorites and garage sharing', () => {
  test('shared favorites link loads vehicles without login, copies and imports', async ({ page }) => {
    await stubClipboard(page);
    await applyFixedTheme(page);
    await page.goto(`/en/favorites?ids=${M5},${M4}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Favorites', exact: true })).toBeVisible();
    await expect(page.locator('.compare-note[role="status"]')).toContainText(
      'This list was loaded from a shared link.'
    );
    await expect(page.locator('.vehicle-grid .vehicle-card')).toHaveCount(2);

    const shareInput = page.getByLabel('Favorites share link address');
    await expect(shareInput).toHaveValue(new RegExp(`/en/favorites\\?ids=${M5}%2C${M4}$`));
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.locator('.compare-share-status')).toContainText('Link copied.');
    expect(
      await page.evaluate(() => (window as unknown as { __copied: string | null }).__copied)
    ).toBe(await shareInput.inputValue());

    await page.getByRole('button', { name: 'Add to my favorites' }).click();
    await expect(page.locator('.auth-success')).toContainText(
      'The vehicles in this list were added to your favorites.'
    );
  });

  test('shared garage link renders the named collection and links back to my garage', async ({ page }) => {
    await applyFixedTheme(page);
    await page.goto(`/en/garage?share=1&name=Dream%20Cars&ids=${M5},${M4}`);
    await waitForStablePage(page);

    await expect(page.getByRole('heading', { name: 'Dream Cars' })).toBeVisible();
    await expect(page.getByText(/loaded from a shared link/)).toBeVisible();
    await expect(page.locator('.vehicle-grid .vehicle-card')).toHaveCount(2);
    const back = page.getByRole('link', { name: 'Back to my Garage' });
    await expect(back).toHaveAttribute('href', '/en/garage');
  });

  test('shared favorites link reports failed copy honestly', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('clipboard denied');
          }
        }
      });
    });
    await applyFixedTheme(page);
    await page.goto(`/en/favorites?ids=${M5}`);
    await waitForStablePage(page);

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.locator('.compare-share-status.is-error')).toContainText(
      'Copy failed; copy the address manually.'
    );
  });
});
