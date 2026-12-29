import type {
  ArticleBlockDto,
  ArticleDto,
  ArticleRevisionDto,
  ArticleTranslationDto,
} from '../../admin/contentAdminApi';

const SEED_AT = '2026-12-20T09:00:00.000Z';
const UPDATED_AT = '2026-12-24T10:00:00.000Z';

function block(type: string, fields: Partial<ArticleBlockDto> = {}): ArticleBlockDto {
  return {
    type,
    text: fields.text ?? null,
    items: fields.items ?? null,
    level: fields.level ?? null,
    mediaUrl: fields.mediaUrl ?? null,
    mediaAlt: fields.mediaAlt ?? null,
    caption: fields.caption ?? null,
    source: fields.source ?? null,
    label: fields.label ?? null,
  };
}

function translation(
  locale: 'fa' | 'en',
  slug: string,
  title: string,
  summary: string,
  blocks: ArticleBlockDto[],
): ArticleTranslationDto {
  return { locale, slug, title, summary, blocks };
}

function revision(
  articleId: string,
  revisionNumber: number,
  changeSummary: string,
  translations: ArticleTranslationDto[],
  createdAt = UPDATED_AT,
): ArticleRevisionDto {
  return {
    id: `${articleId}-revision-${revisionNumber}`,
    revisionNumber,
    changeSummary,
    editedBy: 'staff@velora.test',
    createdAt,
    translations: translations.map((item) => ({ ...item, blocks: item.blocks.map((entry) => ({ ...entry })) })),
  };
}

function article(input: {
  id: string;
  status: string;
  version: number;
  translations: ArticleTranslationDto[];
  revisions: ArticleRevisionDto[];
  publishedAt?: string | null;
  scheduledPublishAt?: string | null;
  updatedAt?: string;
  rejectionReason?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
}): ArticleDto {
  return {
    id: input.id,
    status: input.status,
    version: input.version,
    authorId: '00000000-0000-0000-0000-000000000001',
    createdAt: SEED_AT,
    updatedAt: input.updatedAt ?? UPDATED_AT,
    updatedBy: 'staff@velora.test',
    scheduledPublishAt: input.scheduledPublishAt ?? null,
    publishedAt: input.publishedAt ?? null,
    translations: input.translations,
    revisions: input.revisions,
    publications: input.publishedAt
      ? input.translations.map((item, index) => ({
          id: `${input.id}-publication-${index + 1}`,
          locale: item.locale,
          version: input.version,
          publishedAt: input.publishedAt ?? UPDATED_AT,
          publishedBy: 'staff@velora.test',
        }))
      : [],
    rejectionReason: input.rejectionReason ?? null,
    rejectedBy: input.rejectedBy ?? null,
    rejectedAt: input.rejectedAt ?? null,
  };
}

/**
 * Dev/MSW staff editorial fixtures. The real API persists these through the Content module;
 * these seeds only exercise the admin UI against the same DTO and ETag contract.
 */
export function createMockStaffArticles(): ArticleDto[] {
  const guideEn = translation(
    'en',
    'trim-comparison-guide',
    'A practical guide to comparing trim levels',
    'How to evaluate trim differences against real needs instead of guessing.',
    [
      block('paragraph', {
        text: 'Before comparing trims, write down your actual requirements and place only the differences side by side.',
      }),
      block('heading', { level: 2, text: 'Three steps for a fair comparison' }),
      block('steps', {
        items: [
          'Split requirements into must-have and nice-to-have.',
          'Record a source for every difference you rely on.',
          'Remove irrelevant options so the decision stays simple.',
        ],
      }),
    ],
  );
  const guideFa = translation(
    'fa',
    'trim-comparison-guide',
    'راهنمای عملی مقایسهٔ تریم‌ها',
    'چگونه تفاوت تریم‌ها را بر اساس نیاز واقعی بسنجیم.',
    [
      block('paragraph', {
        text: 'پیش از مقایسه، نیازهای واقعی خود را بنویسید و فقط تفاوت‌های مهم را کنار هم بگذارید.',
      }),
      block('heading', { level: 2, text: 'سه گام برای مقایسهٔ منصفانه' }),
      block('list', {
        items: ['نیازها را به بایدها و خوش‌بودها تقسیم کنید.', 'برای هر تفاوت منبع ثبت کنید.'],
      }),
    ],
  );

  const costEn = translation(
    'en',
    'ownership-cost-basics',
    'Five-year ownership cost: what to include',
    'A transparent checklist of ownership-cost components and how to record assumptions.',
    [
      block('paragraph', {
        text: 'Ownership cost is more than the initial price. Separate recurring and one-off components.',
      }),
      block('list', {
        items: ['Depreciation', 'Fuel or energy', 'Insurance and fees', 'Routine service and repairs'],
      }),
    ],
  );

  const futureEn = translation(
    'en',
    'future-mobility-guide',
    'Future mobility guide',
    'A draft editorial note about electric and hybrid ownership.',
    [
      block('paragraph', {
        text: 'Electric and plug-in hybrid vehicles change the ownership-cost mix; record every assumption.',
      }),
    ],
  );

  return [
    article({
      id: '11111111-1111-7111-8111-111111111111',
      status: 'Published',
      version: 3,
      translations: [guideEn, guideFa],
      revisions: [
        revision('11111111-1111-7111-8111-111111111111', 1, 'Initial draft', [guideEn]),
        revision('11111111-1111-7111-8111-111111111111', 2, 'Add Persian translation', [guideEn, guideFa]),
      ],
      publishedAt: '2026-12-20T10:00:00.000Z',
    }),
    article({
      id: '22222222-2222-7222-8222-222222222222',
      status: 'InReview',
      version: 2,
      translations: [costEn],
      revisions: [revision('22222222-2222-7222-8222-222222222222', 1, 'Initial draft', [costEn])],
    }),
    article({
      id: '33333333-3333-7333-8333-333333333333',
      status: 'Draft',
      version: 1,
      translations: [futureEn],
      revisions: [revision('33333333-3333-7333-8333-333333333333', 1, 'Initial draft', [futureEn])],
    }),
  ];
}
