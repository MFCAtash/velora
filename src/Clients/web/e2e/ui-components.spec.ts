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
    await expect(page.locator('.brand-aperture-svg').first()).toBeVisible();
    await expect(page.locator('.brand-velocity-svg').first()).toBeVisible();
    await expect(page.locator('.brand-playground [data-brand-concept]')).toHaveCount(5);
    await expect(page.locator('.brand-playground .brand-ribbon-svg')).toBeVisible();
    await expect(page.locator('.brand-playground .brand-lockup')).toHaveCount(3);
    await expect(page.locator('.brand-playground [data-brand-assets]')).toBeVisible();
    const assets = page.locator('.brand-playground [data-brand-asset]');
    await expect(assets).toHaveCount(6);
    for (const asset of await assets.all()) {
      await asset.scrollIntoViewIfNeeded();
      await expect
        .poll(async () => asset.evaluate((node: Element) => (node as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    }
  });

  test('renders product, trust and operations components', async ({ page }) => {
    await page.goto('/styleguide');

    await expect(page.locator('.money-text')).toHaveCount(1);
    await expect(page.locator('.provenance-badge')).toHaveCount(2);
    await expect(page.locator('.step-progress')).toHaveCount(1);
    await expect(page.locator('.upload-dropzone')).toHaveCount(1);
    await expect(page.locator('.ui-kpi')).toHaveCount(1);
    await expect(page.locator('.ui-sparkline')).toHaveCount(1);
    await expect(page.locator('.data-grid')).toHaveCount(1);

    await page.locator('.upload-input').setInputFiles({
      name: 'receipt.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4')
    });
    await expect(page.locator('.upload-dropzone')).toHaveClass(/has-file/);
    await expect(page.locator('.upload-copy strong')).toContainText('receipt.pdf');

    await page.locator('.data-grid-sort').first().click();
    await expect(page.locator('.data-grid th').first()).toHaveAttribute('aria-sort', 'ascending');

    await page.locator('.ui-component-demo button.button').click();
    await expect(page.locator('.step-up-dialog')).toBeVisible();
    await expect(page.locator('.step-up-note')).toBeVisible();
    await page.locator('.step-up-actions .button').first().click();
    await expect(page.locator('.step-up-dialog')).toHaveCount(0);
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
