import { expect, test } from '@playwright/test';
import { contrastPairs, contrastRatio, gradientStops } from '../src/theme/contrast';
import { lightThemeIds, themeIds } from '../src/theme/themes';
import { applyFixedTheme, waitForStablePage } from './support';

/**
 * Real-browser token contrast audit. Instead of parsing styles.css, this opens
 * the app, switches `data-theme` on the mounted document and reads the computed
 * custom properties the browser actually paints with. Every semantic pair must
 * stay at or above its WCAG AA minimum; light themes must also resolve to the
 * light colour scheme.
 */
test('computed tokens keep WCAG AA contrast in the browser for all 42 themes', async ({ page }) => {
  await applyFixedTheme(page);
  await page.goto('/en/styleguide');
  await waitForStablePage(page);

  const rows = await page.evaluate(
    ({ themes, pairs }) => {
      const root = document.documentElement;
      const original = root.dataset.theme ?? 'obsidian';
      const output: Array<{
        theme: string;
        pair: string;
        foreground: string;
        background: string;
        colorScheme: string;
      }> = [];
      for (const theme of themes) {
        root.dataset.theme = theme;
        const styles = window.getComputedStyle(root);
        const colorScheme = styles.colorScheme;
        for (const pair of pairs) {
          output.push({
            theme,
            pair: pair.id,
            foreground: styles.getPropertyValue(pair.foreground).trim(),
            background: styles.getPropertyValue(pair.background).trim(),
            colorScheme
          });
        }
      }
      root.dataset.theme = original;
      return output;
    },
    {
      themes: [...themeIds],
      pairs: contrastPairs.map(({ id, foreground, background, gradient }) => ({
        id,
        foreground,
        background,
        gradient: Boolean(gradient)
      }))
    }
  );

  expect(rows).toHaveLength(themeIds.length * contrastPairs.length);

  const failures: string[] = [];
  const lightSchemeFailures: string[] = [];
  for (const row of rows) {
    const pair = contrastPairs.find((entry) => entry.id === row.pair);
    if (!pair) {
      failures.push(`${row.theme}/${row.pair}: unknown pair`);
      continue;
    }
    let ratio: number | null = null;
    if (pair.gradient) {
      const ratios = gradientStops(row.background)
        .map((stop) => contrastRatio(row.foreground, stop))
        .filter((value): value is number => value != null);
      ratio = ratios.length > 0 ? Math.min(...ratios) : null;
    } else {
      ratio = contrastRatio(row.foreground, row.background);
    }
    if (ratio == null || ratio < pair.minimum) {
      failures.push(
        `${row.theme}/${row.pair}: ${ratio == null ? 'unparsed' : ratio.toFixed(2)}:1 < ${pair.minimum}:1 (${row.foreground} on ${row.background})`
      );
    }
    if ((lightThemeIds as readonly string[]).includes(row.theme) && row.colorScheme !== 'light') {
      lightSchemeFailures.push(`${row.theme}: color-scheme=${row.colorScheme}`);
    }
  }

  expect(failures, 'computed contrast failures').toEqual([]);
  expect(lightSchemeFailures, 'light palettes must resolve to color-scheme: light').toEqual([]);
});

test('light palettes report their computed semantic ratios', async ({ page }) => {
  await applyFixedTheme(page);
  await page.goto('/en/styleguide');
  await waitForStablePage(page);

  for (const theme of lightThemeIds) {
    await page.evaluate((id) => {
      document.documentElement.dataset.theme = id;
    }, theme);

    const values = await page.evaluate(
      (pairs) => {
        const styles = window.getComputedStyle(document.documentElement);
        return pairs.map((pair) => ({
          id: pair.id,
          foreground: styles.getPropertyValue(pair.foreground).trim(),
          background: styles.getPropertyValue(pair.background).trim(),
          gradient: Boolean(pair.gradient)
        }));
      },
      contrastPairs.map(({ id, foreground, background, gradient }) => ({
        id,
        foreground,
        background,
        gradient: Boolean(gradient)
      }))
    );

    for (const value of values) {
      const pair = contrastPairs.find((entry) => entry.id === value.id);
      expect(pair, `${theme}/${value.id}`).toBeTruthy();
      const ratio = value.gradient
        ? Math.min(
            ...gradientStops(value.background)
              .map((stop) => contrastRatio(value.foreground, stop))
              .filter((entry): entry is number => entry != null)
          )
        : contrastRatio(value.foreground, value.background);
      expect(ratio, `${theme}/${value.id} ratio`).not.toBeNull();
      expect(ratio ?? 0, `${theme}/${value.id} AA`).toBeGreaterThanOrEqual(pair?.minimum ?? 4.5);
    }
  }
});

test('Light Recipes apply atomically, persist, stay active only while all preferences match and preview in the studio', async ({ page }) => {
  await applyFixedTheme(page);
  await page.goto('/en/styleguide');
  await waitForStablePage(page);

  const switcher = page.locator('.theme-switch');
  await switcher.locator('summary').click();
  await expect(switcher.locator('.recipe-option')).toHaveCount(7);
  await expect(switcher.locator('.theme-option')).toHaveCount(42);
  await expect(page.locator('[data-recipe-option="orosi-night"]')).toBeVisible();

  await page.locator('[data-recipe-option="zarrin-qalam"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'zarrin-qalam');
  await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'matte');
  await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    )
    .toBe('105deg');
  await expect(page.locator('[data-recipe-option="zarrin-qalam"]')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await waitForStablePage(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'zarrin-qalam');
  await expect(page.locator('html')).toHaveAttribute('data-light', 'soft');
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'matte');
  await expect(page.locator('html')).toHaveAttribute('data-halo', 'off');
  await expect(page.locator('[data-recipe-option="zarrin-qalam"]')).toHaveAttribute('aria-pressed', 'true');

  // Changing one preference keeps the palette but clears the recipe match.
  await page.locator('.pref-panel summary').click();
  await page.locator('[data-finish-option="glass"]').click();
  await page.locator('.pref-panel summary').click();
  await expect(page.locator('[data-recipe-option="zarrin-qalam"]')).toHaveAttribute('aria-pressed', 'false');

  const studio = page.locator('.theme-studio');
  const recipeCard = studio.locator('[data-studio-recipe="sahar-baran"]');
  await recipeCard.click();
  await expect(page).toHaveURL(/a=sahar-baran/);
  await expect(page).toHaveURL(/recipe=sahar-baran/);
  await expect(studio.locator('[data-studio-palette="a"]')).toHaveValue('sahar-baran');

  const previewA = page.locator('[data-theme-preview="sahar-baran"]');
  await expect(previewA).toHaveAttribute('data-recipe', 'sahar-baran');
  await expect(previewA).toHaveAttribute('data-light', 'cinematic');
  await expect(previewA).toHaveAttribute('data-finish', 'glass');
  await expect(previewA).toHaveAttribute('data-halo', 'slow');
  await expect(previewA).toHaveAttribute('style', /--reflect-angle:\s*120deg/);

  await studio.locator('[data-studio-toggle="reduce"]').click();
  await expect(previewA).toHaveAttribute('data-light', 'soft');
  await expect(previewA).toHaveAttribute('data-finish', 'matte');
  await expect(previewA).toHaveAttribute('data-halo', 'off');
  await studio.locator('[data-studio-toggle="reduce"]').click();

  await expect(studio.locator('.theme-studio-share input')).toHaveValue(/recipe=sahar-baran/);
  await studio.locator('[data-studio-action="apply"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sahar-baran');
  await expect(page.locator('html')).toHaveAttribute('data-light', 'cinematic');
  await expect(page.locator('html')).toHaveAttribute('data-finish', 'glass');
  await expect(page.locator('html')).toHaveAttribute('data-halo', 'slow');
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--reflect-angle').trim()
      )
    )
    .toBe('120deg');
  await expect(recipeCard).toHaveAttribute('data-recipe-active', 'true');
});
