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
test('computed tokens keep WCAG AA contrast in the browser for all 35 themes', async ({ page }) => {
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
