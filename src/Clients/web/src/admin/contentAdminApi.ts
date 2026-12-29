import { api, type ApiResponse, type Paged } from '../api/sdk';

/**
 * Staff editorial workflow API (F6/6B). Mirrors the Content module contract exactly:
 * reads are `Content:read`, edits/submit are `Content:write|submit`, and publish/schedule/
 * reject/archive require `Content:publish`. Every mutation sends the strong ETag read from
 * the detail endpoint as `If-Match` so concurrent editors get 412/428 instead of overwriting.
 */
const contentBase = '/api/v1/content';

export interface ArticleBlockDto {
  type: string;
  text: string | null;
  items: string[] | null;
  level: number | null;
  mediaUrl: string | null;
  mediaAlt: string | null;
  caption: string | null;
  source: string | null;
  label: string | null;
}

export interface ArticleTranslationDto {
  locale: string;
  slug: string;
  title: string;
  summary: string | null;
  blocks: ArticleBlockDto[];
}

export interface ArticleTranslationSummaryDto {
  locale: string;
  slug: string;
  title: string;
  summary: string | null;
}

export interface ArticleRevisionDto {
  id: string;
  revisionNumber: number;
  changeSummary: string;
  editedBy: string;
  createdAt: string;
  translations: ArticleTranslationDto[];
}

export interface ArticlePublicationDto {
  id: string;
  locale: string;
  version: number;
  publishedAt: string;
  publishedBy: string;
}

export interface ArticleDto {
  id: string;
  status: string;
  version: number;
  authorId: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  translations: ArticleTranslationDto[];
  revisions: ArticleRevisionDto[];
  publications: ArticlePublicationDto[];
  rejectionReason: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
}

export interface ArticleListItemDto {
  id: string;
  status: string;
  version: number;
  translations: ArticleTranslationSummaryDto[];
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  updatedBy: string;
}

export interface ArticleDiffChangeDto {
  locale: string;
  field: string;
  before: string | null;
  after: string | null;
}

export interface ArticleDiffDto {
  fromRevision: number;
  toRevision: number;
  changes: ArticleDiffChangeDto[];
}

/** Input shape accepted by create/update; the server validates locale, slug and blocks. */
export interface ArticleBlockInput {
  type: string;
  text?: string | null;
  items?: string[] | null;
  level?: number | null;
  mediaUrl?: string | null;
  mediaAlt?: string | null;
  caption?: string | null;
  source?: string | null;
  label?: string | null;
}

export interface ArticleTranslationInput {
  locale: string;
  slug: string;
  title: string;
  summary?: string | null;
  blocks: ArticleBlockInput[];
}

export interface ArticleResource {
  article: ArticleDto;
  etag: string;
}

export interface StaffArticleQuery {
  status?: string;
  locale?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

function etagOf(response: ApiResponse<unknown>): string {
  return response.headers.get('ETag') ?? '';
}

function resourceOf(response: ApiResponse<ArticleDto>): ArticleResource {
  return { article: response.data, etag: etagOf(response) };
}

function queryString(query: StaffArticleQuery): string {
  const params = new URLSearchParams();
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 50));
  if (query.status) params.set('status', query.status);
  if (query.locale) params.set('locale', query.locale);
  if (query.search?.trim()) params.set('search', query.search.trim());
  return params.toString();
}

export function fetchStaffArticles(
  query: StaffArticleQuery = {},
  signal?: AbortSignal,
): Promise<Paged<ArticleListItemDto>> {
  return api.get<Paged<ArticleListItemDto>>(
    `${contentBase}/admin/articles?${queryString(query)}`,
    signal,
  );
}

export async function fetchStaffArticle(id: string, signal?: AbortSignal): Promise<ArticleResource> {
  const response = await api.getWithMeta<ArticleDto>(
    `${contentBase}/articles/${encodeURIComponent(id)}`,
    signal,
  );
  return resourceOf(response);
}

/** Authorized staff preview of draft/review/scheduled content (same shape as the detail read). */
export async function fetchStaffArticlePreview(
  id: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  const response = await api.getWithMeta<ArticleDto>(
    `${contentBase}/articles/${encodeURIComponent(id)}/preview`,
    signal,
  );
  return resourceOf(response);
}

export async function createStaffArticle(
  translations: ArticleTranslationInput[],
  signal?: AbortSignal,
): Promise<ArticleResource> {
  const response = await api.postWithMeta<ArticleDto>(
    `${contentBase}/articles`,
    { translations },
    signal,
  );
  return resourceOf(response);
}

export async function updateStaffArticle(
  id: string,
  translations: ArticleTranslationInput[],
  changeSummary: string | null,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  const response = await api.patchWithMeta<ArticleDto>(
    `${contentBase}/articles/${encodeURIComponent(id)}`,
    { translations, changeSummary: changeSummary?.trim() || null },
    signal,
    { ifMatch: etag },
  );
  return resourceOf(response);
}

export async function submitArticleForReview(
  id: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/submit-review`,
      undefined,
      signal,
      { ifMatch: etag },
    ),
  );
}

export async function publishArticle(
  id: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/publish`,
      undefined,
      signal,
      { ifMatch: etag },
    ),
  );
}

export async function rejectArticle(
  id: string,
  reason: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/reject`,
      { reason: reason.trim() },
      signal,
      { ifMatch: etag },
    ),
  );
}

export async function scheduleArticle(
  id: string,
  scheduledAt: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/schedule`,
      { scheduledAt },
      signal,
      { ifMatch: etag },
    ),
  );
}

export async function cancelScheduledArticle(
  id: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/schedule/cancel`,
      undefined,
      signal,
      { ifMatch: etag },
    ),
  );
}

export async function archiveArticle(
  id: string,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  return resourceOf(
    await api.postWithMeta<ArticleDto>(
      `${contentBase}/articles/${encodeURIComponent(id)}/archive`,
      undefined,
      signal,
      { ifMatch: etag },
    ),
  );
}

export function fetchArticleRevisions(
  id: string,
  signal?: AbortSignal,
): Promise<ArticleRevisionDto[]> {
  return api.get<ArticleRevisionDto[]>(
    `${contentBase}/articles/${encodeURIComponent(id)}/revisions`,
    signal,
  );
}

export function fetchArticleDiff(
  id: string,
  revisionNumber: number,
  againstRevision?: number,
  signal?: AbortSignal,
): Promise<ArticleDiffDto> {
  const query = againstRevision ? `?againstRevision=${againstRevision}` : '';
  return api.get<ArticleDiffDto>(
    `${contentBase}/articles/${encodeURIComponent(id)}/revisions/${revisionNumber}/diff${query}`,
    signal,
  );
}

export async function restoreArticleRevision(
  id: string,
  revisionNumber: number,
  changeSummary: string | null,
  etag: string,
  signal?: AbortSignal,
): Promise<ArticleResource> {
  const response = await api.postWithMeta<ArticleDto>(
    `${contentBase}/articles/${encodeURIComponent(id)}/revisions/${revisionNumber}/restore`,
    { changeSummary: changeSummary?.trim() || null },
    signal,
    { ifMatch: etag },
  );
  return resourceOf(response);
}
