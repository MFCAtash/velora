import {
  BODY_KEYWORDS,
  BRAND_KEYWORDS,
  FUEL_KEYWORDS,
  MODEL_KEYWORDS,
  PRICE_CURRENCY_CODES,
  PRICE_MILLION_UNITS,
  PRICE_NUMBER_PATTERN,
  PRICE_PREFIX_PATTERN,
  PRICE_THOUSAND_UNITS,
  TRANSMISSION_KEYWORDS,
  YEAR_PREFIX_PATTERN,
  type StructuredKeyword
} from '../i18n/searchKeywords';
import { normalizeSearchText, sanitizeSearchQuery } from './searchText';

/**
 * I-13 Persian structured search: a pure, rule-based parser that turns a typed
 * query into ordered filter segments (brand/model/year/price/body/fuel/transmission)
 * plus unknown residual terms. It reuses the existing Persian/Arabic normalizer and
 * the local keyword lexicon; there is no LLM and no network call.
 *
 * ADR-006: Catalog owns no price/listing data, so price expressions are parsed only
 * to explain honestly that price filtering is unavailable. They are never sent as
 * a filter or silently treated as free-text search.
 */
export type StructuredFilterKind =
  | 'brand'
  | 'model'
  | 'year'
  | 'price'
  | 'body'
  | 'fuel'
  | 'transmission';

export type SearchSegmentKind = StructuredFilterKind | 'unknown';

export interface UnknownSuggestion {
  kind: 'brand' | 'model' | 'body' | 'fuel' | 'transmission';
  label: string;
  value: string;
  replacement: string;
}

export interface SearchSegment {
  id: string;
  kind: SearchSegmentKind;
  source: 'search' | 'param';
  /** Raw user-entered text for search segments; display value for URL param segments. */
  raw: string;
  start: number;
  end: number;
  value: string;
  suggestions: UnknownSuggestion[];
}

export interface StructuredFilters {
  brand?: string;
  model?: string;
  year?: number;
  bodyType?: string;
  fuelType?: string;
  transmission?: string;
}

export interface ParsedPrice {
  raw: string;
  amount: number | null;
  currency: string | null;
}

export interface StructuredSearchResult {
  raw: string;
  normalized: string;
  segments: SearchSegment[];
  filters: StructuredFilters;
  price: ParsedPrice | null;
  prices: ParsedPrice[];
  /** Unknown terms that stay as the existing free-text server search fallback. */
  residual: string;
  unknownTerms: string[];
}

interface RawToken {
  raw: string;
  start: number;
  end: number;
}

interface PhraseEntry {
  kind: Exclude<StructuredFilterKind, 'year' | 'price'>;
  value: string;
  label: string;
  replacement: string;
}

const PHRASE_ENTRIES = new Map<string, PhraseEntry>();
const SUGGESTION_ENTRIES: Array<{
  kind: UnknownSuggestion['kind'];
  value: string;
  label: string;
  terms: string[];
}> = [];

function cleanNorm(value: string): string {
  return normalizeSearchText(value)
    .replace(/^[\s"'([{]+/, '')
    .replace(/[\s"')\]}.!?;:]+$/, '');
}

function compact(value: string): string {
  return value.replace(/\s+/g, '');
}

function modelSlug(model: string): string {
  return normalizeSearchText(model)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function registerPhrase(entry: PhraseEntry, phrase: string): void {
  const key = cleanNorm(phrase);
  if (!key) return;
  if (!PHRASE_ENTRIES.has(key)) PHRASE_ENTRIES.set(key, entry);
  const packed = compact(key);
  if (packed.length >= 3 && packed !== key && !PHRASE_ENTRIES.has(packed)) {
    PHRASE_ENTRIES.set(packed, entry);
  }
}

function registerStructuredKeywords(
  kind: 'body' | 'fuel' | 'transmission',
  entries: StructuredKeyword[]
): void {
  for (const entry of entries) {
    const phraseEntry: PhraseEntry = {
      kind,
      value: entry.value,
      label: entry.label,
      replacement: entry.label
    };
    for (const alias of entry.aliases) registerPhrase(phraseEntry, alias);
    registerPhrase(phraseEntry, entry.label);
    SUGGESTION_ENTRIES.push({
      kind,
      value: entry.value,
      label: entry.label,
      terms: [entry.label, ...entry.aliases]
    });
  }
}

function buildLexicon(): void {
  for (const brand of BRAND_KEYWORDS) {
    const entry: PhraseEntry = {
      kind: 'brand',
      value: brand.slug,
      label: brand.name,
      replacement: brand.name
    };
    for (const alias of brand.aliases) registerPhrase(entry, alias);
    registerPhrase(entry, brand.name);
    registerPhrase(entry, brand.slug);
    SUGGESTION_ENTRIES.push({
      kind: 'brand',
      value: brand.slug,
      label: brand.name,
      terms: [brand.name, brand.slug, ...brand.aliases]
    });
  }

  for (const item of MODEL_KEYWORDS) {
    const value = modelSlug(item.model);
    const brandName = BRAND_KEYWORDS.find((brand) => brand.slug === item.brandSlug)?.name;
    const entry: PhraseEntry = {
      kind: 'model',
      value,
      label: item.model,
      replacement: item.model
    };
    registerPhrase(entry, item.model);
    const spaced = item.model.replace(/-/g, ' ');
    if (spaced !== item.model) registerPhrase(entry, spaced);
    SUGGESTION_ENTRIES.push({
      kind: 'model',
      value,
      label: brandName ? `${brandName} ${item.model}` : item.model,
      terms: [item.model, spaced, brandName ? `${brandName} ${item.model}` : ''].filter(Boolean)
    });
  }

  registerStructuredKeywords('body', BODY_KEYWORDS);
  registerStructuredKeywords('fuel', FUEL_KEYWORDS);
  registerStructuredKeywords('transmission', TRANSMISSION_KEYWORDS);
}

buildLexicon();

function tokenizeRaw(raw: string): RawToken[] {
  const tokens: RawToken[] = [];
  const pattern = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    tokens.push({ raw: match[0], start: match.index, end: match.index + match[0].length });
  }
  return tokens;
}

function sliceText(tokens: RawToken[], startIndex: number, endIndex: number): string {
  return tokens
    .slice(startIndex, endIndex + 1)
    .map((token) => token.raw)
    .join(' ');
}

function parsePriceText(text: string): ParsedPrice | null {
  const normalized = cleanNorm(text);
  if (!normalized) return null;

  let rest = normalized;
  let prefixed = false;
  const prefix = PRICE_PREFIX_PATTERN.exec(rest);
  if (prefix) {
    rest = rest.slice(prefix[0].length);
    prefixed = true;
  }

  let symbolCurrency: string | null = null;
  const symbol = /^([$€£])\s*/.exec(rest);
  if (symbol) {
    rest = rest.slice(symbol[0].length);
    symbolCurrency = symbol[1] === '$' ? 'USD' : symbol[1] === '€' ? 'EUR' : 'GBP';
  }

  const number = PRICE_NUMBER_PATTERN.exec(rest);
  if (!number) return null;
  const tail = rest.slice(number[0].length).trim();
  if (tail) return null;

  const currencyWord = number[3] ?? null;
  if (!prefixed && !currencyWord && !symbolCurrency) return null;

  const digits = (number[1] ?? '').replace(/,/g, '');
  const base = Number(digits);
  if (!Number.isFinite(base)) return null;
  const multiplier = number[2];
  const factor = multiplier
    ? PRICE_THOUSAND_UNITS.includes(multiplier)
      ? 1_000
      : PRICE_MILLION_UNITS.includes(multiplier)
        ? 1_000_000
        : 1
    : 1;

  const currency =
    symbolCurrency ??
    (currencyWord ? (PRICE_CURRENCY_CODES[currencyWord] ?? 'USD') : null);

  return { raw: text.trim(), amount: base * factor, currency };
}

function parseYearText(text: string): number | null {
  const normalized = cleanNorm(text);
  const direct = /^((?:19[89]|20[0-3])\d)$/.exec(normalized);
  if (direct) return Number(direct[1]);
  const prefixed = YEAR_PREFIX_PATTERN.exec(normalized);
  return prefixed ? Number(prefixed[1]) : null;
}

function levenshtein(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const previous = new Array<number>(cols);
  const current = new Array<number>(cols);
  for (let col = 0; col < cols; col += 1) previous[col] = col;
  for (let row = 1; row < rows; row += 1) {
    current[0] = row;
    for (let col = 1; col < cols; col += 1) {
      const cost = a[row - 1] === b[col - 1] ? 0 : 1;
      current[col] = Math.min(
        (previous[col] ?? 0) + 1,
        (current[col - 1] ?? 0) + 1,
        (previous[col - 1] ?? 0) + cost
      );
    }
    for (let col = 0; col < cols; col += 1) previous[col] = current[col] ?? 0;
  }
  return previous[cols - 1] ?? 0;
}

function suggestionsForUnknown(rawToken: string): UnknownSuggestion[] {
  const token = cleanNorm(rawToken);
  if (token.length < 2) return [];
  const limit = token.length <= 4 ? 1 : 2;
  const scored: Array<{ distance: number; suggestion: UnknownSuggestion }> = [];
  const seen = new Set<string>();

  for (const entry of SUGGESTION_ENTRIES) {
    let best = Infinity;
    for (const term of entry.terms) {
      const normalizedTerm = cleanNorm(term);
      if (!normalizedTerm) continue;
      const distance = levenshtein(token, normalizedTerm);
      if (distance < best) best = distance;
    }
    if (best > limit) continue;
    const key = `${entry.kind}:${entry.value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({
      distance: best,
      suggestion: {
        kind: entry.kind,
        label: entry.label,
        value: entry.value,
        replacement: entry.label
      }
    });
  }

  scored.sort((a, b) => a.distance - b.distance || a.suggestion.label.localeCompare(b.suggestion.label));
  return scored.slice(0, 3).map((entry) => entry.suggestion);
}

function makeSegment(
  id: string,
  kind: SearchSegmentKind,
  rawText: string,
  start: number,
  end: number,
  value: string,
  suggestions: UnknownSuggestion[] = []
): SearchSegment {
  return { id, kind, source: 'search', raw: rawText, start, end, value, suggestions };
}

/**
 * Parses a raw search query into ordered removable/editable segments and effective
 * structured filters. All known structured tokens are removed from the free-text
 * fallback; unknown tokens remain as residual search terms.
 */
export function parseStructuredSearch(value: string): StructuredSearchResult {
  const raw = sanitizeSearchQuery(value);
  const normalized = normalizeSearchText(raw);
  const tokens = tokenizeRaw(raw);
  const segments: SearchSegment[] = [];
  const filters: StructuredFilters = {};
  const prices: ParsedPrice[] = [];
  const unknownTerms: string[] = [];
  let index = 0;
  let segmentIndex = 0;

  while (index < tokens.length) {
    const token = tokens[index];
    if (!token) break;

    // Price expressions first: consume the longest exact price phrase starting here.
    let matchedPrice = false;
    const maxPriceEnd = Math.min(tokens.length - 1, index + 5);
    for (let end = maxPriceEnd; end >= index; end -= 1) {
      const text = sliceText(tokens, index, end);
      const price = parsePriceText(text);
      if (!price) continue;
      prices.push(price);
      const startOffset = tokens[index]?.start ?? 0;
      const endOffset = tokens[end]?.end ?? startOffset;
      segments.push(
        makeSegment(
          `price-${segmentIndex}`,
          'price',
          raw.slice(startOffset, endOffset),
          startOffset,
          endOffset,
          price.amount != null ? String(price.amount) : raw.slice(startOffset, endOffset)
        )
      );
      segmentIndex += 1;
      index = end + 1;
      matchedPrice = true;
      break;
    }
    if (matchedPrice) continue;

    // Year: either a bare 1980-2039 token or a year-prefix word + year token.
    let matchedYear = false;
    const maxYearEnd = Math.min(tokens.length - 1, index + 1);
    for (let end = maxYearEnd; end >= index; end -= 1) {
      const text = sliceText(tokens, index, end);
      const year = parseYearText(text);
      if (year == null) continue;
      const startOffset = tokens[index]?.start ?? 0;
      const endOffset = tokens[end]?.end ?? startOffset;
      if (filters.year == null) filters.year = year;
      segments.push(
        makeSegment(
          `year-${segmentIndex}`,
          'year',
          raw.slice(startOffset, endOffset),
          startOffset,
          endOffset,
          String(year)
        )
      );
      segmentIndex += 1;
      index = end + 1;
      matchedYear = true;
      break;
    }
    if (matchedYear) continue;

    // Lexicon phrases: longest match wins so "AMG GT 63 Coupe" is a model and not
    // a body word, and "Plug-in Hybrid" is not reduced to "Hybrid".
    let matchedPhrase = false;
    for (let end = tokens.length - 1; end >= index; end -= 1) {
      const text = sliceText(tokens, index, end);
      const key = cleanNorm(text);
      if (!key) continue;
      const entry = PHRASE_ENTRIES.get(key);
      if (!entry) continue;
      const startOffset = tokens[index]?.start ?? 0;
      const endOffset = tokens[end]?.end ?? startOffset;
      if (entry.kind === 'brand' && !filters.brand) filters.brand = entry.value;
      if (entry.kind === 'model' && !filters.model) filters.model = entry.value;
      if (entry.kind === 'body' && !filters.bodyType) filters.bodyType = entry.value;
      if (entry.kind === 'fuel' && !filters.fuelType) filters.fuelType = entry.value;
      if (entry.kind === 'transmission' && !filters.transmission) filters.transmission = entry.value;
      segments.push(
        makeSegment(
          `${entry.kind}-${segmentIndex}`,
          entry.kind,
          raw.slice(startOffset, endOffset),
          startOffset,
          endOffset,
          entry.value
        )
      );
      segmentIndex += 1;
      index = end + 1;
      matchedPhrase = true;
      break;
    }
    if (matchedPhrase) continue;

    const rawTerm = token.raw;
    unknownTerms.push(rawTerm);
    segments.push(
      makeSegment(
        `unknown-${segmentIndex}`,
        'unknown',
        rawTerm,
        token.start,
        token.end,
        rawTerm,
        suggestionsForUnknown(rawTerm)
      )
    );
    segmentIndex += 1;
    index += 1;
  }

  return {
    raw,
    normalized,
    segments,
    filters,
    price: prices[0] ?? null,
    prices,
    residual: unknownTerms.join(' '),
    unknownTerms
  };
}

/** Removes one raw segment range while preserving the remaining raw query text/order. */
export function removeSearchSegment(query: string, segment: Pick<SearchSegment, 'start' | 'end'>): string {
  const raw = sanitizeSearchQuery(query);
  const start = Math.max(0, Math.min(raw.length, segment.start));
  const end = Math.max(start, Math.min(raw.length, segment.end));
  return sanitizeSearchQuery(`${raw.slice(0, start)} ${raw.slice(end)}`);
}

/** Replaces one raw segment range with edited text (empty text removes it). */
export function replaceSearchSegment(
  query: string,
  segment: Pick<SearchSegment, 'start' | 'end'>,
  replacement: string
): string {
  const raw = sanitizeSearchQuery(query);
  const start = Math.max(0, Math.min(raw.length, segment.start));
  const end = Math.max(start, Math.min(raw.length, segment.end));
  return sanitizeSearchQuery(`${raw.slice(0, start)} ${sanitizeSearchQuery(replacement)} ${raw.slice(end)}`);
}

/** Applies a local lexicon suggestion for one unknown segment. */
export function applyUnknownSuggestion(
  query: string,
  segment: Pick<SearchSegment, 'start' | 'end'>,
  suggestion: UnknownSuggestion
): string {
  return replaceSearchSegment(query, segment, suggestion.replacement);
}

/**
 * Builds a structured chip for an explicit URL parameter (brand/body/fuel/model/year/
 * transmission) so URL-restored filters are also removable/editable chips.
 */
export function paramSearchSegment(
  kind: Exclude<StructuredFilterKind, 'price'>,
  raw: string,
  value: string,
  index: number
): SearchSegment {
  return {
    id: `param-${kind}-${index}`,
    kind,
    source: 'param',
    raw: raw.trim() || value,
    start: 0,
    end: 0,
    value,
    suggestions: []
  };
}
