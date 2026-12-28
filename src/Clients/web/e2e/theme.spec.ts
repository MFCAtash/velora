import { expect, test } from '@playwright/test';

const THEME_COUNT = 42;
const RECIPE_COUNT = 7;

test.describe('theme switcher', () => {
  test('defaults to Obsidian Gold and exposes 42 palette and 7 recipe options', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    const switcher = page.locator('.theme-switch');
    await expect(switcher).toBeVisible();
    await expect(switcher.locator('summary')).toBeVisible();

    await switcher.locator('summary').click();
    const recipes = switcher.locator('.recipe-option');
    await expect(recipes).toHaveCount(RECIPE_COUNT);
    for (const id of ['orosi-night', 'zarrin-qalam', 'abnus-silver', 'anar-yalda', 'mah-kavir', 'sahar-baran', 'firouzeh-dawn']) {
      await expect(page.locator(`[data-recipe-option="${id}"]`)).toBeVisible();
    }
    const options = switcher.locator('.theme-option');
    await expect(options).toHaveCount(THEME_COUNT);
    await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
    for (let index = 1; index < THEME_COUNT; index += 1) {
      await expect(options.nth(index)).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(page.locator('[data-theme-option="pearl-daylight"]')).toBeVisible();
    await expect(page.locator('[data-theme-option="ivory-sand"]')).toBeVisible();
    await expect(page.locator('[data-theme-option="firouzeh-dawn"]')).toBeVisible();
  });

  test('applies a Light Recipe atomically, marks it active and keeps it after reload', async ({ page }) => {
    await page.goto('/');

    // Automatic mode must be cleared by an explicit recipe choice.
    await page.locator('.pref-panel summary').click();
    const autoToggle = page.locator('[data-auto-theme-toggle="true"]');
    await autoToggle.click();
    await expect(autoToggle).toHaveAttribute('aria-checked', 'true');
    await page.locator('.pref-panel summary').click();

    await page.locator('.theme-switch summary').click();
    const recipe = page.locator('[data-recipe-option="zarrin-qalam"]');
    await expect(recipe).toHaveAttribute('aria-pressed', 'false');
    await recipe.click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'zarrin-qalam');
    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
    await expect(page.locator('html')).toHaveAttribute('data-finish', 'matte');
    await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    ).toBe('105deg');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'zarrin-qalam');
    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
    await expect(page.locator('html')).toHaveAttribute('data-finish', 'matte');
    await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    ).toBe('105deg');

    await page.locator('.theme-switch summary').click();
    await expect(page.locator('[data-recipe-option="zarrin-qalam"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.theme-switch summary').click();

    await page.locator('.pref-panel summary').click();
    await expect(page.locator('[data-auto-theme-toggle="true"]')).toHaveAttribute('aria-checked', 'false');
    await page.locator('[data-finish-option="glass"]').click();
    await page.locator('.pref-panel summary').click();

    await page.locator('.theme-switch summary').click();
    await expect(page.locator('[data-recipe-option="zarrin-qalam"]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('selects a theme and keeps it after reload', async ({ page }) => {
    await page.goto('/');

    await page.locator('.theme-switch summary').click();
    await page.locator('.theme-option').nth(14).click(); // Solar Amber (luminous set)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'solar');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'solar');
  });

  test('selects a light theme and keeps it after reload', async ({ page }) => {
    await page.goto('/');
    await page.locator('.theme-switch summary').click();
    await page.locator('[data-theme-option="pearl-daylight"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');
  });

  test('previews a palette on hover and restores the saved choice on leave', async ({ page }) => {
    await page.goto('/');
    await page.locator('.theme-switch summary').click();

    const velvet = page.locator('[data-theme-option="velvet"]');
    await velvet.hover();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');

    // Leaving the option restores the persisted palette without saving the preview.
    await page.locator('h1').first().hover();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');
  });
});

test.describe('display preferences', () => {
  test('stores light intensity and keeps it after reload', async ({ page }) => {
    await page.goto('/');
    await page.locator('.pref-panel summary').click();
    await page.locator('[data-light-option="soft"]').click();

    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
  });

  test('stores finish, halo speed and reflection angle and keeps them after reload', async ({ page }) => {
    await page.goto('/');
    await page.locator('.pref-panel summary').click();

    await page.locator('[data-finish-option="chrome"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-finish', 'chrome');

    await page.locator('[data-halo-option="off"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');

    await page.locator('#pref-reflect-angle').fill('45');
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
        )
      )
      .toBe('45deg');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-finish', 'chrome');
    await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    ).toBe('45deg');
  });

  test('automatic theme follows the local hour and an explicit choice exits auto mode', async ({ page }) => {
    await page.goto('/');
    const hour = await page.evaluate(() => new Date().getHours());
    const expected = hour >= 7 && hour < 19 ? 'solar' : 'sapphire';

    await page.locator('.pref-panel summary').click();
    const autoToggle = page.locator('[data-auto-theme-toggle="true"]');
    await expect(autoToggle).toHaveAttribute('aria-checked', 'false');
    await autoToggle.click();
    await expect(autoToggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-theme', expected);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', expected);

    // A manual palette choice is persisted and turns the automatic rule off.
    await page.locator('.theme-switch summary').click();
    await page.locator('[data-theme-option="velvet"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'velvet');
    await page.locator('.pref-panel summary').click();
    await expect(page.locator('[data-auto-theme-toggle="true"]')).toHaveAttribute('aria-checked', 'false');
  });

  test('system automatic theme maps light and dark OS schemes and survives reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.locator('.pref-panel summary').click();
    await page.locator('[data-system-theme-toggle="true"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');
  });

  test('display currency converts indicatively and persists without changing the source amount', async ({ page }) => {
    await page.goto('/listings/lst_bmw-m5-g90-2026');
    const price = page.locator('.listing-price strong .money-text');
    await expect(price).toContainText('USD');
    await expect(price).not.toHaveAttribute('data-approximate', 'true');

    await page.locator('.pref-panel summary').click();
    await page.locator('[data-currency-option="EUR"]').click();

    await expect(price).toHaveAttribute('data-approximate', 'true');
    await expect(price).toContainText('~');
    await expect(price).toContainText('EUR');

    await page.reload();
    await page.locator('.pref-panel summary').click();
    await expect(page.locator('[data-currency-option="EUR"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.listing-price strong .money-text')).toContainText('EUR');
  });
});

test.describe('theme studio and brand playground', () => {
  test('compares two palettes, measures live contrast, shares the link and applies palette A', async ({ page }) => {
    await page.goto('/styleguide');
    const studio = page.locator('.theme-studio');
    await expect(studio).toBeVisible();

    await studio.locator('[data-studio-palette="a"]').selectOption('pearl-daylight');
    await studio.locator('[data-studio-palette="b"]').selectOption('obsidian');
    await expect(page).toHaveURL(/a=pearl-daylight/);
    await expect(page).toHaveURL(/b=obsidian/);

    const previewA = page.locator('[data-theme-preview="pearl-daylight"]');
    const previewB = page.locator('[data-theme-preview="obsidian"]');
    await expect(previewA).toBeVisible();
    await expect(previewB).toBeVisible();

    const bodyRow = studio.locator('[data-contrast-pair="body"]');
    await expect(bodyRow.locator('.theme-studio-ratio')).toContainText(':1');
    await expect(bodyRow.locator('.theme-studio-pass')).toBeVisible();
    await expect(studio.locator('.theme-studio-fail')).toHaveCount(0);

    const shareInput = studio.locator('.theme-studio-share input');
    await expect(shareInput).toHaveValue(/a=pearl-daylight&b=obsidian/);
    await expect(studio.locator('[data-studio-tokens="true"]')).toContainText('--ink:');
    await expect(studio.locator('[data-studio-tokens="true"]')).toContainText('--paper:');

    await studio.locator('[data-studio-toggle="reduce"]').click();
    await expect(previewA).toHaveAttribute('data-light', 'soft');
    await expect(previewA).toHaveAttribute('data-finish', 'matte');
    await expect(previewA).toHaveAttribute('data-halo', 'off');

    await studio.locator('[data-studio-toggle="contrast"]').click();
    await expect(previewA).toHaveAttribute('data-contrast', 'more');

    await studio.locator('[data-studio-action="swap"]').click();
    await expect(page).toHaveURL(/a=obsidian/);
    await expect(page).toHaveURL(/b=pearl-daylight/);

    await studio.locator('[data-studio-palette="a"]').selectOption('pearl-daylight');
    await studio.locator('[data-studio-palette="b"]').selectOption('obsidian');
    await studio.locator('[data-studio-action="apply"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'pearl-daylight');

    // The comparison survives a reload through the query string.
    await page.reload();
    await expect(page.locator('[data-studio-palette="a"]')).toHaveValue('pearl-daylight');
    await expect(page.locator('[data-studio-palette="b"]')).toHaveValue('obsidian');
  });

  test('compares a Light Recipe with its own preview effects, shares it and applies it atomically', async ({ page }) => {
    await page.goto('/styleguide');
    const studio = page.locator('.theme-studio');

    const recipeCard = studio.locator('[data-studio-recipe="sahar-baran"]');
    await recipeCard.click();
    await expect(page).toHaveURL(/a=sahar-baran/);
    await expect(page).toHaveURL(/recipe=sahar-baran/);
    await expect(studio.locator('[data-studio-palette="a"]')).toHaveValue('sahar-baran');
    await expect(recipeCard).toHaveAttribute('aria-pressed', 'true');

    const previewA = page.locator('[data-theme-preview="sahar-baran"]');
    await expect(previewA).toHaveAttribute('data-recipe', 'sahar-baran');
    await expect(previewA).toHaveAttribute('data-light', 'cinematic');
    await expect(previewA).toHaveAttribute('data-finish', 'glass');
    await expect(previewA).toHaveAttribute('data-halo', 'slow');
    await expect(previewA).toHaveAttribute('style', /--reflect-angle:\s*120deg/);

    // Reduced effects override the recipe preview only.
    await studio.locator('[data-studio-toggle="reduce"]').click();
    await expect(previewA).toHaveAttribute('data-light', 'soft');
    await expect(previewA).toHaveAttribute('data-finish', 'matte');
    await expect(previewA).toHaveAttribute('data-halo', 'off');
    await studio.locator('[data-studio-toggle="reduce"]').click();

    const shareInput = studio.locator('.theme-studio-share input');
    await expect(shareInput).toHaveValue(/recipe=sahar-baran/);

    // Selecting a manual palette clears the recipe selection.
    await studio.locator('[data-studio-palette="a"]').selectOption('pearl-daylight');
    await expect(page).not.toHaveURL(/recipe=/);
    await recipeCard.click();
    await studio.locator('[data-studio-action="apply"]').click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sahar-baran');
    await expect(page.locator('html')).toHaveAttribute('data-light', 'cinematic');
    await expect(page.locator('html')).toHaveAttribute('data-finish', 'glass');
    await expect(page.locator('html')).toHaveAttribute('data-halo', 'slow');
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    ).toBe('120deg');
    await expect(recipeCard).toHaveAttribute('data-recipe-active', 'true');
  });

  test('canonicalizes forged shared palette links instead of trusting the query string', async ({ page }) => {
    // Unknown palette and recipe ids are stripped from the URL; palette B remains valid.
    await page.goto('/styleguide?a=evil&b=obsidian&recipe=evil');
    const studio = page.locator('.theme-studio');
    await expect(studio).toBeVisible();
    await expect(page).toHaveURL(/\/styleguide\?b=obsidian$/);
    await expect(studio.locator('[data-studio-palette="b"]')).toHaveValue('obsidian');

    // A valid recipe is authoritative for palette A; a mismatched A is corrected.
    await page.goto('/styleguide?recipe=sahar-baran&a=obsidian&b=pearl-daylight');
    await expect(studio.locator('[data-studio-palette="a"]')).toHaveValue('sahar-baran');
    await expect(studio.locator('[data-studio-palette="b"]')).toHaveValue('pearl-daylight');
    await expect(page).toHaveURL(/a=sahar-baran/);
    await expect(page).toHaveURL(/recipe=sahar-baran/);
    await expect(page).not.toHaveURL(/a=obsidian/);
  });

  test('renders five brand concepts and the horizontal, vertical and mono lockups', async ({ page }) => {
    await page.goto('/styleguide');
    const playground = page.locator('.brand-playground');
    await expect(playground).toBeVisible();
    await expect(playground.locator('[data-brand-concept]')).toHaveCount(5);
    await expect(playground.locator('[data-brand-concept="c"] .brand-ribbon-svg')).toBeVisible();
    await expect(playground.locator('.brand-lockup')).toHaveCount(3);
    await expect(playground.locator('.brand-lockup-native').first()).toHaveAttribute('lang', 'fa');
    await expect(playground.locator('.brand-lockup-native').first()).not.toBeEmpty();
    const assets = playground.locator('[data-brand-asset]');
    await expect(assets).toHaveCount(6);
    const emailHeader = playground.locator('[data-brand-asset="email-header"]');
    await emailHeader.scrollIntoViewIfNeeded();
    await expect(emailHeader).toHaveAttribute('width', '1200');
    await expect(emailHeader).toHaveAttribute('height', '300');
    await expect(emailHeader).not.toHaveAttribute('alt', '');
    await expect
      .poll(async () => emailHeader.evaluate((node: Element) => (node as HTMLImageElement).naturalWidth))
      .toBe(1200);

    const printKit = playground.locator('[data-brand-print-kit]');
    await printKit.scrollIntoViewIfNeeded();
    await expect(printKit).toBeVisible();
    const printSheet = printKit.locator('.brand-print-sheet');
    await expect(printSheet).toHaveAttribute('data-print-sheet', 'brand-sheet');
    await expect(printSheet).toHaveAttribute('data-print-default', 'true');
    await expect(printKit.locator('[data-brand-print-lockup]')).toHaveAttribute('src', '/logo-mono.svg');
    await expect(printKit.locator('.brand-print-watermark')).toHaveAttribute('src', '/velora-watermark.svg');

    const exhibitionKit = playground.locator('[data-brand-exhibition-kit]');
    await exhibitionKit.scrollIntoViewIfNeeded();
    await expect(exhibitionKit).toBeVisible();
    await expect(exhibitionKit.locator('[data-brand-exhibition]')).toHaveCount(3);
    await expect(exhibitionKit.locator('[data-print-sheet="vehicle-label"]')).toHaveCount(1);
    await expect(exhibitionKit.locator('[data-print-sheet="business-card"]')).toHaveCount(1);
    await expect(exhibitionKit.locator('[data-print-sheet="envelope"]')).toHaveCount(1);
    await expect(exhibitionKit.locator('.qr-code')).toBeVisible();
    await expect(exhibitionKit.locator('.business-card-sheet .brand-print-lockup')).toHaveAttribute('src', '/logo-mono.svg');
    await expect(exhibitionKit.locator('.envelope-sheet .brand-print-watermark')).toHaveAttribute('src', '/velora-watermark.svg');
  });
});
