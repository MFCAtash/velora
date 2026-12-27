import type { VehicleSuggestion } from '../api/catalog';
import { normalizeSearchText } from './searchText';

/**
 * Query chips and no-results assist helpers (D1). These are pure, local
 * transforms over user-visible query terms; product suggestions still come
 * from the server suggestions endpoint and are never invented here.
 */
export interface QueryChip {
  index: number;
  term: string;
}

/** Splits the raw query into the exact terms the visitor typed (whitespace separated). */
export function queryChips(query: string): QueryChip[] {
  const matches = query.trim().match(/\S+/g) ?? [];
  return matches.map((term, index) => ({ index, term }));
}

/** Removes one visible term while preserving the remaining terms and their order. */
export function removeQueryChip(query: string, index: number): string {
  return queryChips(query)
    .filter((chip) => chip.index !== index)
    .map((chip) => chip.term)
    .join(' ');
}

export interface RelaxedQuery {
  /** The term that is dropped from the original query. */
  term: string;
  /** The simpler query that remains after dropping the term. */
  query: string;
}

/** Simpler queries created by dropping one term from a multi-term query. */
export function relaxedQueries(query: string): RelaxedQuery[] {
  const chips = queryChips(query);
  if (chips.length < 2) return [];
  const seen = new Set<string>();
  const result: RelaxedQuery[] = [];
  for (const chip of chips) {
    const reduced = chips
      .filter((entry) => entry.index !== chip.index)
      .map((entry) => entry.term)
      .join(' ');
    const key = normalizeSearchText(reduced);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({ term: chip.term, query: reduced });
  }
  return result;
}

export type AssistKind = 'alias' | 'spelling';

export interface AssistSuggestion {
  kind: AssistKind;
  label: string;
  value: string;
  suggestion: VehicleSuggestion;
}

function hasNonAscii(value: string): boolean {
  for (const ch of value) {
    if ((ch.codePointAt(0) ?? 0) > 0x7f) return true;
  }
  return false;
}

/**
 * Classifies a server suggestion relative to the raw query:
 * - a non-Latin (for example Persian alias) query resolved to a Latin label is an
 *   equivalent name ("alias");
 * - any other differing label is offered as a suggested spelling/completion.
 * A suggestion identical to the normalized query is not repeated.
 */
export function classifySuggestion(
  query: string,
  suggestion: VehicleSuggestion
): AssistSuggestion | null {
  const normalizedQuery = normalizeSearchText(query);
  const label = suggestion.label.trim();
  const normalizedLabel = normalizeSearchText(label);
  if (!normalizedQuery || !normalizedLabel || normalizedLabel === normalizedQuery) return null;
  const hasNonLatin = hasNonAscii(query);
  const labelIsLatin = !hasNonAscii(label) && /[A-Za-z]/.test(label);
  return {
    kind: hasNonLatin && labelIsLatin ? 'alias' : 'spelling',
    label,
    value: suggestion.value,
    suggestion
  };
}

/** Deduplicates server suggestions by label and kind, preserving server order. */
export function assistSuggestions(
  query: string,
  suggestions: VehicleSuggestion[],
  max = 4
): AssistSuggestion[] {
  const seen = new Set<string>();
  const result: AssistSuggestion[] = [];
  for (const suggestion of suggestions) {
    const classified = classifySuggestion(query, suggestion);
    if (!classified) continue;
    const key = `${classified.kind}:${normalizeSearchText(classified.label)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(classified);
    if (result.length >= max) break;
  }
  return result;
}
