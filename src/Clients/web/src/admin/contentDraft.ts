import { ADMIN_CONTENT_DRAFT_KEY } from '../forms/formDraft';
import { containsSalesCardData, containsSalesSecret } from '../forms/formValidation';
import {
  ARTICLE_BLOCK_TYPES,
  type ArticleBlockForm,
  type ArticleBlockType,
  type ArticleFormState,
  type ArticleTranslationForm,
} from './contentAdminForm';

/**
 * Draft contract for the staff editorial editor.
 *
 * The editor state is nested (two locales × up to 60 blocks), so it cannot use the flat
 * `sanitizeDraftData` allowlist. This module supplies an equivalent strict sanitizer:
 * only known block types, bounded array lengths and bounded plain-text strings are
 * restored, and any unknown field or wrong type rejects the whole draft. The draft is
 * stored under a single owner-scoped server key (`admin-content-article`, 24h TTL) and
 * carries its target article so a draft for one article is never restored into another.
 */
export { ADMIN_CONTENT_DRAFT_KEY };

export type ContentDraftTarget = 'create' | 'edit';

export type ContentDraftValues = {
  form: ArticleFormState;
  target: ContentDraftTarget;
  articleId: string;
};

export const CONTENT_DRAFT_FIELDS = ['form', 'target', 'articleId'] as const;

export const EMPTY_CONTENT_DRAFT: ContentDraftValues = {
  form: { translations: [], changeSummary: '' },
  target: 'create',
  articleId: '',
};

const MAX_TEXT = 8000;
const MAX_SHORT_TEXT = 2000;
const MAX_TRANSLATIONS = 2;
const MAX_BLOCKS = 60;
const MAX_ARTICLE_ID = 64;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === allowed.length && keys.every((key) => allowed.includes(key));
}

function readText(
  record: Record<string, unknown>,
  key: string,
  maxLength: number,
): string | null {
  const value = record[key];
  if (typeof value !== 'string' || value.length > maxLength) return null;
  return value;
}

function sanitizeBlock(raw: unknown): ArticleBlockForm | null {
  if (!isRecord(raw)) return null;
  if (
    !hasOnlyKeys(raw, [
      'type',
      'text',
      'items',
      'level',
      'mediaUrl',
      'mediaAlt',
      'caption',
      'source',
      'label',
    ])
  ) {
    return null;
  }
  const type = raw.type;
  if (
    typeof type !== 'string' ||
    !ARTICLE_BLOCK_TYPES.includes(type as ArticleBlockType)
  ) {
    return null;
  }
  const text = readText(raw, 'text', MAX_TEXT);
  const items = readText(raw, 'items', MAX_TEXT);
  const mediaUrl = readText(raw, 'mediaUrl', MAX_SHORT_TEXT);
  const mediaAlt = readText(raw, 'mediaAlt', MAX_SHORT_TEXT);
  const caption = readText(raw, 'caption', MAX_SHORT_TEXT);
  const source = readText(raw, 'source', MAX_SHORT_TEXT);
  const label = readText(raw, 'label', MAX_SHORT_TEXT);
  const level = raw.level;
  if (
    text === null ||
    items === null ||
    mediaUrl === null ||
    mediaAlt === null ||
    caption === null ||
    source === null ||
    label === null ||
    (level !== 2 && level !== 3)
  ) {
    return null;
  }
  return { type, text, items, level, mediaUrl, mediaAlt, caption, source, label };
}

function sanitizeTranslation(raw: unknown): ArticleTranslationForm | null {
  if (!isRecord(raw)) return null;
  if (!hasOnlyKeys(raw, ['locale', 'slug', 'title', 'summary', 'blocks'])) return null;
  const locale = readText(raw, 'locale', 8);
  const slug = readText(raw, 'slug', 400);
  const title = readText(raw, 'title', MAX_SHORT_TEXT);
  const summary = readText(raw, 'summary', MAX_SHORT_TEXT);
  if (locale === null || slug === null || title === null || summary === null) return null;
  if (locale !== 'fa' && locale !== 'en') return null;
  if (!Array.isArray(raw.blocks)) return null;
  if (raw.blocks.length === 0 || raw.blocks.length > MAX_BLOCKS) return null;
  const blocks: ArticleBlockForm[] = [];
  for (const block of raw.blocks) {
    const sanitized = sanitizeBlock(block);
    if (!sanitized) return null;
    blocks.push(sanitized);
  }
  return { locale, slug, title, summary, blocks };
}

/** Strict allowlist sanitizer for a restored editorial draft; `null` rejects the draft. */
export function sanitizeContentDraft(raw: unknown): ContentDraftValues | null {
  if (!isRecord(raw)) return null;
  if (!hasOnlyKeys(raw, ['form', 'target', 'articleId'])) return null;
  const target = raw.target;
  if (target !== 'create' && target !== 'edit') return null;
  const articleId = readText(raw, 'articleId', MAX_ARTICLE_ID);
  if (articleId === null) return null;
  if (target === 'create' ? articleId !== '' : articleId.trim() === '') return null;
  if (articleId !== '' && !/^[a-z0-9-]+$/.test(articleId)) return null;

  const form = raw.form;
  if (!isRecord(form)) return null;
  if (!hasOnlyKeys(form, ['translations', 'changeSummary'])) return null;
  const changeSummary = readText(form, 'changeSummary', MAX_TEXT);
  if (changeSummary === null) return null;
  if (!Array.isArray(form.translations)) return null;
  if (form.translations.length === 0 || form.translations.length > MAX_TRANSLATIONS) {
    return null;
  }
  const translations: ArticleTranslationForm[] = [];
  for (const translation of form.translations) {
    const sanitized = sanitizeTranslation(translation);
    if (!sanitized) return null;
    translations.push(sanitized);
  }
  return { form: { translations, changeSummary }, target, articleId };
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (isRecord(value)) {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
}

/**
 * Editorial drafts never persist card-like numbers or secret markers. Phone/email text is
 * allowed because published articles may legitimately contain public contact details.
 */
export function hasSensitiveContentDraft(values: ContentDraftValues): boolean {
  const strings: string[] = [];
  collectStrings(values.form, strings);
  return strings.some((value) => containsSalesCardData(value) || containsSalesSecret(value));
}
