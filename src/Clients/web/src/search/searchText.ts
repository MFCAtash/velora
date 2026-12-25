/**
 * Client-side mirror of the server's `SearchTextNormalizer` used only for local
 * matching (palette routes/actions) and query bookkeeping. Product/content
 * search itself always runs on the server API; this helper never replaces it.
 *
 * It folds Arabic letter variants to Persian, Persian/Arabic digits to ASCII,
 * removes diacritics and zero-width marks, collapses whitespace and lowercases,
 * so Arabic/Persian letter variants, Persian/Arabic digits and ZWNJ spellings
 * compare equal.
 */
const ARABIC_DIACRITICS = /[\u064B-\u0652\u0670\u06D6-\u06ED]/g;
const ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E]/g;

const LETTER_FOLDS: Record<string, string> = {
  '\u064A': '\u06CC', // Arabic Ya -> Persian Yeh
  '\u0649': '\u06CC', // Alef Maqsura
  '\uFBAF': '\u06CC',
  '\uFBF1': '\u06CC',
  '\uFBF2': '\u06CC',
  '\uFBF3': '\u06CC',
  '\u0643': '\u06A9', // Arabic Kaf -> Persian Keheh
  '\uFB8E': '\u06A9',
  '\uFB8F': '\u06A9',
  '\uFB90': '\u06A9',
  '\uFB91': '\u06A9',
  '\uFBDC': '\u06A9',
  '\uFBD9': '\u06A9',
  '\uFBDA': '\u06A9',
  '\u0629': '\u0647', // Teh Marbuta -> Heh
  '\u06C0': '\u0647',
  '\u0623': '\u0627', // Alef with hamza -> Alef
  '\u0625': '\u0627',
  '\u0622': '\u0627',
  '\u0671': '\u0627',
  '\u0624': '\u0648',
  '\u0626': '\u06CC',
  '\u200C': ' ', // ZWNJ
  '\u200D': ' ', // ZWJ
  '\u200E': ' ',
  '\u200F': ' ',
  '\u200B': ' '
};

export function normalizeSearchText(value: string | null | undefined): string {
  if (!value || !value.trim()) return '';
  const nfkc = value.normalize('NFKC');
  let folded = '';
  for (const ch of nfkc) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x06F0 && code <= 0x06F9) {
      folded += String.fromCharCode(0x30 + (code - 0x06F0));
    } else if (code >= 0x0660 && code <= 0x0669) {
      folded += String.fromCharCode(0x30 + (code - 0x0660));
    } else {
      folded += LETTER_FOLDS[ch] ?? ch;
    }
  }
  return folded
    .replace(ARABIC_DIACRITICS, '')
    .replace(ZERO_WIDTH, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Trims control characters and bounds URL-provided search text before use. */
export function sanitizeSearchQuery(value: string | null | undefined, maxLength = 120): string {
  if (!value) return '';
  let cleaned = '';
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    cleaned += code < 0x20 || code === 0x7f ? ' ' : ch;
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function searchTokens(query: string): string[] {
  const normalized = normalizeSearchText(query);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

export function matchesSearchText(haystack: string, query: string): boolean {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return true;
  const normalizedHaystack = normalizeSearchText(haystack);
  return tokens.every((token) => normalizedHaystack.includes(token));
}

/**
 * True when the raw query contains Arabic letter variants, Persian/Arabic
 * digits, diacritics or zero-width marks that the normalizer folds. Used only
 * for an honest Persian search hint in the no-results state.
 */
const FOLDABLE_CODES = new Set<number>([
  0x064a, 0x0643, 0x0649, 0x0629, 0x0623, 0x0625, 0x0622, 0x0624, 0x0626, 0x0670, 0x200c, 0x200d
]);

export function hasFoldableSearchCharacters(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      FOLDABLE_CODES.has(code) ||
      (code >= 0x0660 && code <= 0x0669) ||
      (code >= 0x06f0 && code <= 0x06f9) ||
      (code >= 0x064b && code <= 0x0652) ||
      (code >= 0x06d6 && code <= 0x06ed) ||
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e)
    ) {
      return true;
    }
  }
  return false;
}
