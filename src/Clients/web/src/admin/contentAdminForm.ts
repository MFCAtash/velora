import { ApiError } from '../api/sdk';
import type { Language, MessageKey } from '../i18n/messages';
import type {
  ArticleBlockDto,
  ArticleBlockInput,
  ArticleDto,
  ArticleTranslationInput,
} from './contentAdminApi';

/**
 * Pure form model for the staff editorial workflow. It mirrors the Content module's
 * validation rules (locale, slug, title, blocks) so the editor can explain errors before
 * a round-trip while the server remains the source of truth.
 */
export const ARTICLE_BLOCK_TYPES = [
  'paragraph',
  'heading',
  'quote',
  'callout',
  'image',
  'list',
  'steps',
  'timeline',
  'metrics',
] as const;

export type ArticleBlockType = (typeof ARTICLE_BLOCK_TYPES)[number];

const TEXT_BLOCK_TYPES = new Set<string>(['paragraph', 'heading', 'quote', 'callout']);
const ITEM_BLOCK_TYPES = new Set<string>(['list', 'steps', 'timeline', 'metrics']);
const RESERVED_SLUGS = new Set(['admin', 'api', 'new', 'preview', 'revisions', 'manage']);

export interface ArticleBlockForm {
  type: string;
  text: string;
  /** One item per line, matching the server's item array. */
  items: string;
  level: 2 | 3;
  mediaUrl: string;
  mediaAlt: string;
  caption: string;
  source: string;
  label: string;
}

export interface ArticleTranslationForm {
  locale: string;
  slug: string;
  title: string;
  summary: string;
  blocks: ArticleBlockForm[];
}

export interface ArticleFormState {
  translations: ArticleTranslationForm[];
  changeSummary: string;
}

export type ArticleFormErrors = Record<string, MessageKey>;

export interface ArticleErrorInfo {
  key: MessageKey;
  conflict: boolean;
  refresh: boolean;
  notFound: boolean;
}

export function blockLabelKey(type: string): MessageKey {
  switch (type) {
    case 'heading':
      return 'admin.content.block.heading';
    case 'quote':
      return 'admin.content.block.quote';
    case 'callout':
      return 'admin.content.block.callout';
    case 'image':
      return 'admin.content.block.image';
    case 'list':
      return 'admin.content.block.list';
    case 'steps':
      return 'admin.content.block.steps';
    case 'timeline':
      return 'admin.content.block.timeline';
    case 'metrics':
      return 'admin.content.block.metrics';
    default:
      return 'admin.content.block.paragraph';
  }
}

export function isTextBlock(type: string): boolean {
  return TEXT_BLOCK_TYPES.has(type);
}

export function isItemBlock(type: string): boolean {
  return ITEM_BLOCK_TYPES.has(type);
}

export function parseItems(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isSafeMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/media/processed/')) {
    return !trimmed.includes('..') && !trimmed.includes('\\') && !trimmed.includes('"') && !trimmed.includes('<');
  }
  if (!/^https:\/\//i.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
}

export function isValidSlug(value: string): boolean {
  const slug = value.trim().toLowerCase();
  if (slug.length < 2 || slug.length > 140) return false;
  if (slug.startsWith('-') || slug.endsWith('-') || slug.includes('--')) return false;
  if (!/^[a-z0-9-]+$/.test(slug)) return false;
  return !RESERVED_SLUGS.has(slug);
}

export function emptyBlock(type: ArticleBlockType = 'paragraph'): ArticleBlockForm {
  return {
    type,
    text: '',
    items: '',
    level: 2,
    mediaUrl: '',
    mediaAlt: '',
    caption: '',
    source: '',
    label: '',
  };
}

export function emptyTranslation(locale: Language | string): ArticleTranslationForm {
  return {
    locale: locale === 'fa' ? 'fa' : 'en',
    slug: '',
    title: '',
    summary: '',
    blocks: [emptyBlock()],
  };
}

export function emptyArticleForm(language: Language): ArticleFormState {
  return {
    translations: [emptyTranslation(language)],
    changeSummary: '',
  };
}

function blockFromDto(block: ArticleBlockDto): ArticleBlockForm {
  return {
    type: ARTICLE_BLOCK_TYPES.includes(block.type as ArticleBlockType) ? block.type : 'paragraph',
    text: block.text ?? '',
    items: (block.items ?? []).join('\n'),
    level: block.level === 3 ? 3 : 2,
    mediaUrl: block.mediaUrl ?? '',
    mediaAlt: block.mediaAlt ?? '',
    caption: block.caption ?? '',
    source: block.source ?? '',
    label: block.label ?? '',
  };
}

export function formFromArticle(article: ArticleDto): ArticleFormState {
  return {
    translations: article.translations.map((translation) => ({
      locale: translation.locale,
      slug: translation.slug,
      title: translation.title,
      summary: translation.summary ?? '',
      blocks:
        translation.blocks.length > 0
          ? translation.blocks.map(blockFromDto)
          : [emptyBlock()],
    })),
    changeSummary: '',
  };
}

function blockInput(block: ArticleBlockForm): ArticleBlockInput {
  const type = block.type;
  if (type === 'heading') {
    return { type, text: block.text.trim() || null, level: block.level };
  }
  if (type === 'quote') {
    return { type, text: block.text.trim() || null, source: block.source.trim() || null };
  }
  if (type === 'callout') {
    return { type, text: block.text.trim() || null, label: block.label.trim() || null };
  }
  if (type === 'metrics') {
    return { type, items: parseItems(block.items), label: block.label.trim() || null };
  }
  if (isItemBlock(type)) {
    return { type, items: parseItems(block.items) };
  }
  if (type === 'image') {
    return {
      type,
      mediaUrl: block.mediaUrl.trim() || null,
      mediaAlt: block.mediaAlt.trim() || null,
      caption: block.caption.trim() || null,
    };
  }
  return { type, text: block.text.trim() || null };
}

export function toTranslationInputs(translations: ArticleTranslationForm[]): ArticleTranslationInput[] {
  return translations.map((translation) => ({
    locale: translation.locale.trim().toLowerCase(),
    slug: translation.slug.trim().toLowerCase(),
    title: translation.title.trim(),
    summary: translation.summary.trim() || null,
    blocks: translation.blocks.map(blockInput),
  }));
}

export function validateArticleForm(form: ArticleFormState): ArticleFormErrors {
  const errors: ArticleFormErrors = {};
  if (form.translations.length === 0 || form.translations.length > 2) {
    errors.translations = 'admin.content.error.translations';
  }

  const seenLocales = new Set<string>();
  form.translations.forEach((translation, translationIndex) => {
    const prefix = `translations.${translationIndex}`;
    const locale = translation.locale.trim().toLowerCase();
    if (locale !== 'fa' && locale !== 'en') {
      errors[`${prefix}.locale`] = 'admin.content.error.locale';
    }
    if (seenLocales.has(locale)) {
      errors[`${prefix}.locale`] = 'admin.content.error.localeDuplicate';
    }
    seenLocales.add(locale);

    if (!isValidSlug(translation.slug)) {
      errors[`${prefix}.slug`] = 'admin.content.error.slug';
    }

    const title = translation.title.trim();
    if (title.length < 2 || title.length > 200) {
      errors[`${prefix}.title`] = 'admin.content.error.title';
    }
    if (translation.summary.trim().length > 500) {
      errors[`${prefix}.summary`] = 'admin.content.error.summary';
    }
    if (translation.blocks.length === 0 || translation.blocks.length > 60) {
      errors[`${prefix}.blocks`] = 'admin.content.error.blocks';
    }

    translation.blocks.forEach((block, blockIndex) => {
      const blockPrefix = `${prefix}.blocks.${blockIndex}`;
      if (!ARTICLE_BLOCK_TYPES.includes(block.type as ArticleBlockType)) {
        errors[`${blockPrefix}.type`] = 'admin.content.error.invalid';
        return;
      }

      if (isTextBlock(block.type)) {
        const text = block.text.trim();
        if (text.length === 0 || text.length > 8000) {
          errors[`${blockPrefix}.text`] = 'admin.content.error.blockText';
        }
        if (block.type === 'heading' && block.level !== 2 && block.level !== 3) {
          errors[`${blockPrefix}.level`] = 'admin.content.error.blockText';
        }
        if (block.type === 'quote' && block.source.trim().length > 300) {
          errors[`${blockPrefix}.source`] = 'admin.content.error.blockSource';
        }
        if (block.type === 'callout' && block.label.trim().length > 120) {
          errors[`${blockPrefix}.label`] = 'admin.content.error.blockLabel';
        }
      }

      if (isItemBlock(block.type)) {
        const items = parseItems(block.items);
        if (items.length === 0 || items.length > 20 || items.some((item) => item.length > 600)) {
          errors[`${blockPrefix}.items`] = 'admin.content.error.blockItems';
        }
        if (block.type === 'metrics' && block.label.trim().length > 120) {
          errors[`${blockPrefix}.label`] = 'admin.content.error.blockLabel';
        }
      }

      if (block.type === 'image') {
        if (!isSafeMediaUrl(block.mediaUrl)) {
          errors[`${blockPrefix}.mediaUrl`] = 'admin.content.error.blockMediaUrl';
        }
        if (block.mediaAlt.trim().length === 0) {
          errors[`${blockPrefix}.mediaAlt`] = 'admin.content.error.blockMediaAlt';
        }
        if (block.caption.trim().length > 300) {
          errors[`${blockPrefix}.caption`] = 'admin.content.error.blockCaption';
        }
      }
    });
  });

  if (form.changeSummary.trim().length > 300) {
    errors.changeSummary = 'admin.content.error.changeSummary';
  }
  return errors;
}

export function firstFormError(errors: ArticleFormErrors): MessageKey | null {
  const keys = Object.keys(errors);
  if (keys.length === 0) return null;
  return errors[keys[0]!] ?? null;
}

function problemCodeKey(code: string | undefined): MessageKey | null {
  switch (code) {
    case 'article.slug.invalid':
    case 'article.slug.reserved':
      return 'admin.content.error.slug';
    case 'article.title.invalid':
      return 'admin.content.error.title';
    case 'article.summary.too_long':
      return 'admin.content.error.summary';
    case 'article.locale.invalid':
      return 'admin.content.error.locale';
    case 'article.locale.duplicate':
      return 'admin.content.error.localeDuplicate';
    case 'article.translations.required':
    case 'article.translations.too_many':
      return 'admin.content.error.translations';
    case 'article.blocks.count':
      return 'admin.content.error.blocks';
    case 'article.block.text_required':
    case 'article.block.text_too_long':
    case 'article.block.heading_level':
      return 'admin.content.error.blockText';
    case 'article.block.items_invalid':
    case 'article.block.item_invalid':
      return 'admin.content.error.blockItems';
    case 'article.block.media_url_invalid':
      return 'admin.content.error.blockMediaUrl';
    case 'article.block.media_alt_required':
      return 'admin.content.error.blockMediaAlt';
    case 'article.block.caption_too_long':
      return 'admin.content.error.blockCaption';
    case 'article.block.metadata_too_long':
      return 'admin.content.error.blockSource';
    case 'article.change_summary.too_long':
      return 'admin.content.error.changeSummary';
    case 'article.rejection_reason.required':
      return 'admin.content.action.rejectReasonRequired';
    case 'article.rejection_reason.too_long':
      return 'admin.content.action.rejectReasonTooLong';
    case 'article.publication.schedule_in_future':
    case 'article.publish.schedule_not_due':
      return 'admin.content.action.scheduleFuture';
    default:
      return null;
  }
}

/**
 * Maps server failures to honest UI copy. Stale/missing preconditions and version conflicts
 * are flagged so the panel reloads the latest article instead of retrying blindly.
 */
export function articleErrorInfo(error: unknown): ArticleErrorInfo {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return { key: 'admin.content.error.forbidden', conflict: false, refresh: false, notFound: false };
    }
    if (error.status === 428) {
      return { key: 'admin.content.error.missingPrecondition', conflict: true, refresh: true, notFound: false };
    }
    if (error.status === 412) {
      return { key: 'admin.content.error.preconditionFailed', conflict: true, refresh: true, notFound: false };
    }
    if (error.status === 409) {
      return { key: 'admin.content.error.conflict', conflict: true, refresh: true, notFound: false };
    }
    if (error.status === 404) {
      return { key: 'admin.content.error.notFound', conflict: false, refresh: true, notFound: true };
    }
    if (error.status === 400) {
      return {
        key: problemCodeKey(error.problem.code) ?? 'admin.content.error.invalid',
        conflict: false,
        refresh: false,
        notFound: false,
      };
    }
  }
  return { key: 'admin.content.error.failed', conflict: false, refresh: false, notFound: false };
}
