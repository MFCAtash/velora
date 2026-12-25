import type { MessageKey } from '../i18n/messages';

/**
 * Live contrast measurement for the theme studio. Values are read from the
 * computed style of an element that carries `data-theme`, so the numbers always
 * match what the browser actually paints. Pure parsing/ratio helpers stay
 * independent of the DOM so they are easy to reason about and test.
 *
 * Translucent tokens are composited over their backdrop (the theme `--paper`
 * when measured live) before the WCAG ratio is calculated, and gradients are
 * checked against their weakest colour stop. If a translucent surface has no
 * opaque backdrop, white is used as the conservative fallback rather than
 * silently dropping alpha.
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

export type Rgba = [number, number, number, number];

export const contrastPairs: ContrastPair[] = [
  { id: 'body', labelKey: 'themeStudio.pairs.body', foreground: '--ink', background: '--paper', minimum: 4.5 },
  { id: 'soft', labelKey: 'themeStudio.pairs.soft', foreground: '--ink-soft', background: '--paper', minimum: 4.5 },
  { id: 'surface', labelKey: 'themeStudio.pairs.surface', foreground: '--ink', background: '--surface-2', minimum: 4.5 },
  { id: 'muted', labelKey: 'themeStudio.pairs.muted', foreground: '--muted', background: '--paper', minimum: 4.5 },
  { id: 'accent', labelKey: 'themeStudio.pairs.accent', foreground: '--gold', background: '--surface', minimum: 4.5 },
  { id: 'cta', labelKey: 'themeStudio.pairs.cta', foreground: '--cta-ink', background: '--cta-bg', minimum: 4.5, gradient: true }
];

const white: Rgba = [255, 255, 255, 1];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseAlpha(raw: string | undefined): number {
  if (!raw) return 1;
  const text = raw.trim();
  if (!text) return 1;
  if (text.endsWith('%')) {
    const percent = Number.parseFloat(text.slice(0, -1));
    return Number.isFinite(percent) ? clamp(percent / 100, 0, 1) : 1;
  }
  const numeric = Number.parseFloat(text);
  return Number.isFinite(numeric) ? clamp(numeric, 0, 1) : 1;
}

function parseRgbChannel(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (text.endsWith('%')) {
    const percent = Number.parseFloat(text.slice(0, -1));
    return Number.isFinite(percent) ? clamp((percent / 100) * 255, 0, 255) : null;
  }
  const numeric = Number.parseFloat(text);
  return Number.isFinite(numeric) ? clamp(numeric, 0, 255) : null;
}

function parseHue(raw: string): number | null {
  const text = raw.trim().toLowerCase();
  const numeric = Number.parseFloat(text);
  if (!Number.isFinite(numeric)) return null;
  if (text.endsWith('rad')) return (numeric * 180) / Math.PI;
  if (text.endsWith('grad')) return numeric * 0.9;
  if (text.endsWith('turn')) return numeric * 360;
  return numeric;
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const h = (((hue % 360) + 360) % 360) / 360;
  const s = clamp(saturation, 0, 1);
  const l = clamp(lightness, 0, 1);
  if (s === 0) {
    const value = Math.round(l * 255);
    return [value, value, value];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [
    Math.round(channel(h + 1 / 3) * 255),
    Math.round(channel(h) * 255),
    Math.round(channel(h - 1 / 3) * 255)
  ];
}

function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseHexRgba(text: string): Rgba | null {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (!hex) return null;
  const digits = hex[1] ?? '';
  const expand = (part: string) => Number.parseInt(part.length === 1 ? part.repeat(2) : part, 16);
  if (digits.length === 3 || digits.length === 4) {
    return [
      expand(digits[0] ?? '0'),
      expand(digits[1] ?? '0'),
      expand(digits[2] ?? '0'),
      digits.length === 4 ? expand(digits[3] ?? 'f') / 255 : 1
    ];
  }
  if (digits.length === 6 || digits.length === 8) {
    return [
      Number.parseInt(digits.slice(0, 2), 16),
      Number.parseInt(digits.slice(2, 4), 16),
      Number.parseInt(digits.slice(4, 6), 16),
      digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1
    ];
  }
  return null;
}

function parseFunctionRgba(value: string): Rgba | null {
  const rgb = /^rgba?\(([\s\S]+)\)$/i.exec(value);
  if (rgb) {
    const body = rgb[1] ?? '';
    const [channelPart = '', alphaPart] = body.split(/\s*\/\s*/);
    const channels = channelPart.trim().split(/[\s,]+/).filter(Boolean);
    if (channels.length < 3) return null;
    const r = parseRgbChannel(channels[0] ?? '');
    const g = parseRgbChannel(channels[1] ?? '');
    const b = parseRgbChannel(channels[2] ?? '');
    if (r == null || g == null || b == null) return null;
    const alphaSource =
      alphaPart ??
      (channels.length >= 4 && !channelPart.includes(',') ? channels[3] : undefined) ??
      (channels.length >= 4 && channelPart.includes(',') ? channels[3] : undefined);
    return [r, g, b, parseAlpha(alphaSource)];
  }

  const hsl = /^hsla?\(([\s\S]+)\)$/i.exec(value);
  if (hsl) {
    const body = hsl[1] ?? '';
    const [channelPart = '', alphaPart] = body.split(/\s*\/\s*/);
    const channels = channelPart.trim().split(/[\s,]+/).filter(Boolean);
    if (channels.length < 3) return null;
    const hue = parseHue(channels[0] ?? '');
    const saturation = Number.parseFloat(channels[1] ?? '');
    const lightness = Number.parseFloat(channels[2] ?? '');
    if (hue == null || !Number.isFinite(saturation) || !Number.isFinite(lightness)) return null;
    const [r, g, b] = hslToRgb(hue, saturation / 100, lightness / 100);
    const alphaSource = alphaPart ?? channels[3];
    return [r, g, b, parseAlpha(alphaSource)];
  }

  return null;
}

/**
 * Parse a literal CSS colour into sRGB channels plus alpha. Literal `color-mix`
 * and `var()` expressions are resolved by `resolveCssColor`.
 */
export function parseRgba(value: string): Rgba | null {
  const text = value.trim();
  if (!text) return null;
  if (text.toLowerCase() === 'transparent') return [0, 0, 0, 0];
  return parseHexRgba(text) ?? parseFunctionRgba(text);
}

function resolveCssColorInternal(
  value: string,
  lookup: ((name: string) => string) | undefined,
  depth: number
): Rgba | null {
  if (depth > 8) return null;
  const text = value.trim();
  if (!text) return null;

  const variable = /^var\(\s*(--[a-z0-9-_]+)\s*(?:,\s*([\s\S]+))?\)$/i.exec(text);
  if (variable) {
    const name = variable[1] ?? '';
    const fallback = variable[2];
    const resolved = lookup?.(name)?.trim();
    if (resolved && resolved !== text) {
      const color = resolveCssColorInternal(resolved, lookup, depth + 1);
      if (color) return color;
    }
    return fallback ? resolveCssColorInternal(fallback, lookup, depth + 1) : null;
  }

  if (/^color-mix\(/i.test(text)) {
    const open = text.indexOf('(');
    if (open === -1 || !text.endsWith(')')) return null;
    const body = text.slice(open + 1, -1);
    const parts = splitTopLevel(body);
    if (parts.length !== 3) return null;
    const space = (parts[0] ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (space !== 'in srgb' && space !== 'in srgb-linear') return null;

    const parsedComponents = parts.slice(1).map((part) => {
      const match = /^([\s\S]*?)(?:\s+([\d.]+)%)?$/.exec(part.trim());
      const colorText = (match?.[1] ?? part).trim();
      const percentText = match?.[2];
      return {
        color: resolveCssColorInternal(colorText, lookup, depth + 1),
        percent: percentText == null ? null : Number.parseFloat(percentText)
      };
    });
    const [first, second] = parsedComponents;
    if (!first?.color || !second?.color) return null;
    let firstPercent = first.percent;
    let secondPercent = second.percent;
    if (firstPercent == null && secondPercent == null) {
      firstPercent = 50;
      secondPercent = 50;
    } else if (firstPercent == null) {
      firstPercent = 100 - (secondPercent ?? 50);
    } else if (secondPercent == null) {
      secondPercent = 100 - firstPercent;
    }
    const total = (firstPercent ?? 50) + (secondPercent ?? 50);
    if (!Number.isFinite(total) || total <= 0) return null;
    const firstWeight = (firstPercent ?? 50) / total;
    const secondWeight = (secondPercent ?? 50) / total;
    const mix = (index: 0 | 1 | 2 | 3) =>
      (first.color?.[index] ?? 0) * firstWeight + (second.color?.[index] ?? 0) * secondWeight;
    return [clamp(mix(0), 0, 255), clamp(mix(1), 0, 255), clamp(mix(2), 0, 255), clamp(mix(3), 0, 1)];
  }

  const literal = parseRgba(text);
  if (literal) return literal;

  // Legacy space-separated rgb with four channels (`rgb(0 0 0 0.5)`) is already
  // handled in parseFunctionRgba; bare percentage shorthand is not a colour.
  return null;
}

/** Resolve `var()`, `color-mix(in srgb, ...)` and literal colours to RGBA. */
export function resolveCssColor(
  value: string,
  lookup?: (name: string) => string
): Rgba | null {
  return resolveCssColorInternal(value, lookup, 0);
}

/** Source-over compositing of a translucent foreground over a backdrop. */
export function compositeOver(foreground: Rgba, background: Rgba): Rgba {
  const fgAlpha = clamp(foreground[3], 0, 1);
  const bgAlpha = clamp(background[3], 0, 1);
  const outAlpha = fgAlpha + bgAlpha * (1 - fgAlpha);
  if (outAlpha <= 0) return [0, 0, 0, 0];
  const channel = (fg: number, bg: number) =>
    (fg * fgAlpha + bg * bgAlpha * (1 - fgAlpha)) / outAlpha;
  return [
    channel(foreground[0], background[0]),
    channel(foreground[1], background[1]),
    channel(foreground[2], background[2]),
    outAlpha
  ];
}

export function parseColor(value: string): [number, number, number] | null {
  const rgba = resolveCssColor(value);
  if (!rgba) return null;
  return [rgba[0], rgba[1], rgba[2]];
}

function channelLuminance(channel: number): number {
  const value = clamp(channel, 0, 255) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  const r = channelLuminance(rgb[0] ?? 0);
  const g = channelLuminance(rgb[1] ?? 0);
  const b = channelLuminance(rgb[2] ?? 0);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratioFromRgba(foreground: Rgba, background: Rgba, backdrop: Rgba): number | null {
  const opaqueBackdrop = backdrop[3] >= 1 ? backdrop : compositeOver(backdrop, white);
  const opaqueBackground = background[3] >= 1
    ? background
    : compositeOver(background, opaqueBackdrop);
  if (opaqueBackground[3] <= 0) return null;
  const opaqueForeground = foreground[3] >= 1
    ? foreground
    : compositeOver(foreground, opaqueBackground);
  if (opaqueForeground[3] <= 0) {
    // Fully transparent text is invisible, so it can never meet AA.
    return 1;
  }
  const a = relativeLuminance([opaqueForeground[0], opaqueForeground[1], opaqueForeground[2]]);
  const b = relativeLuminance([opaqueBackground[0], opaqueBackground[1], opaqueBackground[2]]);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * WCAG contrast ratio with alpha compositing. `background` may be translucent
 * and is composited over `backdrop` (default white) before measuring; a
 * translucent foreground is composited over the resulting opaque background.
 */
export function contrastRatio(
  foreground: string,
  background: string,
  backdrop?: string
): number | null {
  const fg = resolveCssColor(foreground);
  const bg = resolveCssColor(background);
  if (!fg || !bg) return null;
  const backdropColor = backdrop ? resolveCssColor(backdrop) ?? white : white;
  return ratioFromRgba(fg, bg, backdropColor);
}

const gradientColorFunction = /(rgba?|hsla?|color-mix)\(/iy;

/**
 * Extract every colour stop from a CSS gradient or background value, including
 * hex, rgb/rgba, hsl/hsla and nested color-mix() functions.
 */
export function gradientStops(
  value: string,
  lookup?: (name: string) => string
): string[] {
  const stops: string[] = [];
  let index = 0;
  while (index < value.length) {
    const char = value[index];
    if (char === '#') {
      const hex = /^#(?:[0-9a-f]{3,8})(?![0-9a-f])/i.exec(value.slice(index));
      if (hex) {
        const stop = hex[0];
        const resolved = lookup ? resolveCssColor(stop, lookup) : null;
        stops.push(resolved ? formatRgba(resolved) : stop);
        index += stop.length;
        continue;
      }
    }
    gradientColorFunction.lastIndex = index;
    const fn = gradientColorFunction.exec(value);
    if (fn) {
      const open = index + fn[0].length - 1;
      let depth = 1;
      let cursor = open + 1;
      while (cursor < value.length && depth > 0) {
        if (value[cursor] === '(') depth += 1;
        else if (value[cursor] === ')') depth -= 1;
        cursor += 1;
      }
      if (depth === 0) {
        const stop = value.slice(index, cursor);
        const resolved = resolveCssColor(stop, lookup);
        stops.push(resolved ? formatRgba(resolved) : stop);
        index = cursor;
        continue;
      }
    }
    index += 1;
  }
  return stops;
}

function formatRgba(color: Rgba): string {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3]})`;
}

function isOpaque(color: Rgba | null): color is Rgba {
  return Boolean(color && color[3] >= 1);
}

/** Measure every semantic pair against one themed element. */
export function measureContrast(element: HTMLElement | null): ContrastResult[] {
  if (!element || typeof window === 'undefined') {
    return contrastPairs.map((pair) => ({ ...pair, ratio: null, passes: false }));
  }

  const styles = window.getComputedStyle(element);
  const lookup = (name: string) => styles.getPropertyValue(name).trim();
  const paperValue = lookup('--paper');
  const paper = isOpaque(resolveCssColor(paperValue, lookup))
    ? (resolveCssColor(paperValue, lookup) as Rgba)
    : ([7, 10, 15, 1] as Rgba);

  return contrastPairs.map((pair) => {
    const foregroundValue = lookup(pair.foreground);
    const backgroundValue = lookup(pair.background);
    const foreground = resolveCssColor(foregroundValue, lookup);

    let ratio: number | null = null;
    if (foreground) {
      if (pair.gradient) {
        const stops = gradientStops(backgroundValue, lookup)
          .map((stop) => resolveCssColor(stop, lookup))
          .filter((stop): stop is Rgba => stop != null);
        const ratios = stops
          .map((stop) => ratioFromRgba(foreground, stop, paper))
          .filter((value): value is number => value != null);
        ratio = ratios.length > 0 ? Math.min(...ratios) : null;
      } else {
        const background = resolveCssColor(backgroundValue, lookup);
        if (background) ratio = ratioFromRgba(foreground, background, paper);
      }
    }

    return {
      ...pair,
      ratio,
      passes: ratio != null && ratio >= pair.minimum
    };
  });
}

export interface ContrastValidation {
  ok: boolean;
  failures: ContrastResult[];
}

/** Validate a measured palette against every semantic pair minimum. */
export function validateContrast(results: readonly ContrastResult[]): ContrastValidation {
  const failures = results.filter((result) => !result.passes);
  return { ok: failures.length === 0, failures };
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
