import type { MessageKey } from '../i18n/messages';

/**
 * Live contrast measurement for the theme studio. Values are read from the
 * computed style of an element that carries `data-theme`, so the numbers always
 * match what the browser actually paints. Pure parsing/ratio helpers stay
 * independent of the DOM so they are easy to reason about and test.
 */
export interface ContrastPair {
  id: string;
  labelKey: MessageKey;
  /** Custom property names, e.g. `--ink`. */
  foreground: string;
  background: string;
  minimum: number;
  /** A gradient background is measured against its weakest colour stop. */
  gradient?: boolean;
}

export interface ContrastResult extends ContrastPair {
  ratio: number | null;
  passes: boolean;
}

export const contrastPairs: ContrastPair[] = [
  { id: 'body', labelKey: 'themeStudio.pairs.body', foreground: '--ink', background: '--paper', minimum: 4.5 },
  { id: 'soft', labelKey: 'themeStudio.pairs.soft', foreground: '--ink-soft', background: '--paper', minimum: 4.5 },
  { id: 'surface', labelKey: 'themeStudio.pairs.surface', foreground: '--ink', background: '--surface-2', minimum: 4.5 },
  { id: 'muted', labelKey: 'themeStudio.pairs.muted', foreground: '--muted', background: '--paper', minimum: 4.5 },
  { id: 'accent', labelKey: 'themeStudio.pairs.accent', foreground: '--gold', background: '--surface', minimum: 4.5 },
  { id: 'cta', labelKey: 'themeStudio.pairs.cta', foreground: '--cta-ink', background: '--cta-bg', minimum: 4.5, gradient: true }
];

export function parseColor(value: string): [number, number, number] | null {
  const text = value.trim();
  if (!text) return null;

  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex) {
    const digits = hex[1] ?? '';
    if (digits.length === 3 || digits.length === 4) {
      return [0, 1, 2].map((index) =>
        Number.parseInt((digits[index] ?? '0').repeat(2), 16)
      ) as [number, number, number];
    }
    if (digits.length === 6 || digits.length === 8) {
      return [0, 2, 4].map((index) =>
        Number.parseInt(digits.slice(index, index + 2), 16)
      ) as [number, number, number];
    }
    return null;
  }

  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
  if (rgb) {
    return [Number(rgb[1] ?? 0), Number(rgb[2] ?? 0), Number(rgb[3] ?? 0)].map((channel) =>
      Math.min(255, Math.max(0, channel))
    ) as [number, number, number];
  }

  return null;
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  const r = channelLuminance(rgb[0] ?? 0);
  const g = channelLuminance(rgb[1] ?? 0);
  const b = channelLuminance(rgb[2] ?? 0);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number | null {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return null;
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function gradientStops(value: string): string[] {
  return value.match(/#(?:[0-9a-f]{3,8})\b/gi) ?? [];
}

/** Measure every semantic pair against one themed element. */
export function measureContrast(element: HTMLElement | null): ContrastResult[] {
  if (!element || typeof window === 'undefined') {
    return contrastPairs.map((pair) => ({ ...pair, ratio: null, passes: false }));
  }

  const styles = window.getComputedStyle(element);
  return contrastPairs.map((pair) => {
    const foreground = styles.getPropertyValue(pair.foreground).trim();
    const background = styles.getPropertyValue(pair.background).trim();

    let ratio: number | null = null;
    if (pair.gradient) {
      const stops = gradientStops(background);
      const ratios = stops
        .map((stop) => contrastRatio(foreground, stop))
        .filter((value): value is number => value != null);
      ratio = ratios.length > 0 ? Math.min(...ratios) : null;
    } else {
      ratio = contrastRatio(foreground, background);
    }

    return {
      ...pair,
      ratio,
      passes: ratio != null && ratio >= pair.minimum
    };
  });
}

/** Tokens copied by the studio "copy tokens" action, in a stable order. */
export const copyableTokens = [
  '--ink',
  '--ink-soft',
  '--muted',
  '--paper',
  '--surface',
  '--surface-2',
  '--line',
  '--gold',
  '--brand-500',
  '--cta-bg',
  '--cta-ink'
] as const;

export function readTokenBlock(element: HTMLElement | null): string {
  if (!element || typeof window === 'undefined') return '';
  const styles = window.getComputedStyle(element);
  return copyableTokens
    .map((token) => {
      const value = styles.getPropertyValue(token).trim();
      return value ? `${token}: ${value};` : '';
    })
    .filter(Boolean)
    .join('\n');
}