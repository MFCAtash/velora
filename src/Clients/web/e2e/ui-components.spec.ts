import { expect, test } from '@playwright/test';

test.describe('luminous component gallery', () => {
  test('renders the brand components', async ({ page }) => {
    await page.goto('/styleguide');

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.ui-glass')).toHaveCount(2);
    await expect(page.locator('.ui-glass').first()).toBeVisible();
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

    const glass = page.locator('.ui-glass').last();
    await glass.hover({ position: { x: 30, y: 30 } });

    const spotX = await glass.evaluate((element) => element.style.getPropertyValue('--spot-x'));
    expect(spotX).not.toBe('');
    expect(spotX).not.toBe('50%');
  });

  test('the brand mark follows the pointer and settles on leave', async ({ page }) => {
    await page.goto('/styleguide');

    const mark = page.locator('.brand-logo-tile .brand-mark-svg[data-lit], .brand-logo-tile .brand-mark-live').first();
    await expect(mark).toBeVisible();
    const box = await mark.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.3);
    await expect(mark).toHaveAttribute('data-lit', 'true');
    const tiltY = await mark.evaluate((element) => element.style.getPropertyValue('--logo-tilt-y'));
    expect(tiltY).not.toBe('');
    expect(tiltY).not.toBe('0.00deg');

    const cx = await mark.locator('.brand-spec').getAttribute('cx');
    expect(Number(cx)).toBeLessThan(24);

    await page.mouse.move(5, 5);
    await expect(mark).not.toHaveAttribute('data-lit', 'true');
    expect(
      await mark.evaluate((element) => element.style.getPropertyValue('--logo-tilt-x'))
    ).toBe('0deg');
  });
});
