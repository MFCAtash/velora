import { expect, test } from '@playwright/test';

test.describe('luminous component gallery', () => {
  test('renders the brand components', async ({ page }) => {
    await page.goto('/styleguide');

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.ui-glass')).toBeVisible();
    await expect(page.locator('.ui-prism')).toBeVisible();
    await expect(page.locator('.ui-btn-glow')).toBeVisible();
    await expect(page.locator('.ui-btn-ghost')).toBeVisible();
    await expect(page.locator('.ui-field input')).toBeVisible();
    await expect(page.locator('.ui-badge-glow')).toHaveCount(2);
  });

  test('the focus field grows a halo when focused', async ({ page }) => {
    await page.goto('/styleguide');

    const field = page.locator('.ui-field');
    const boxShadow = () =>
      field.evaluate((element) => getComputedStyle(element).boxShadow);

    expect(await boxShadow()).not.toContain('0px 0px 0px 4px');

    await page.locator('.ui-field input').focus();

    await expect.poll(boxShadow).toContain('0px 0px 0px 4px');
  });

  test('tracks the pointer on glowing surfaces', async ({ page }) => {
    await page.goto('/styleguide');

    const glass = page.locator('.ui-glass');
    await glass.hover({ position: { x: 30, y: 30 } });

    const spotX = await glass.evaluate((element) => element.style.getPropertyValue('--spot-x'));
    expect(spotX).not.toBe('');
    expect(spotX).not.toBe('50%');
  });
});
