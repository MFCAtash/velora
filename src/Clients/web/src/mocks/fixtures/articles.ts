import type { ArticleBlockDto, PublicArticleDto } from '../../api/sdk';

type ArticleSeed = Omit<PublicArticleDto, 'blocks'> & { blocks: Partial<ArticleBlockDto>[] };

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

function normalize(seed: ArticleSeed): PublicArticleDto {
  return { ...seed, blocks: seed.blocks.map((entry) => block(entry.type ?? 'paragraph', entry)) };
}

const PUBLISHED_AT = '2026-12-20T10:00:00.000Z';
const UPDATED_AT = '2026-12-24T10:00:00.000Z';

function seed(
  slug: string,
  locale: 'fa' | 'en',
  title: string,
  summary: string,
  blocks: Partial<ArticleBlockDto>[],
  readingMinutes: number,
  wordCount: number,
): PublicArticleDto {
  return normalize({
    id: `article-${slug}`,
    locale,
    slug,
    title,
    summary,
    blocks,
    wordCount,
    readingMinutes,
    readingDepth: 'standard',
    availableLocales: ['fa', 'en'],
    publishedAt: PUBLISHED_AT,
    updatedAt: UPDATED_AT,
    version: 1,
    authorId: null,
  });
}

export const mockArticles: PublicArticleDto[] = [
  seed(
    'trim-comparison-guide',
    'fa',
    'راهنمای عملی مقایسه سطح تجهیزات',
    'چطور تفاوت سطح‌ها را بر اساس نیاز واقعی بسنجیم، نه حدس و گمان.',
    [
      {
        type: 'paragraph',
        text: 'پیش از مقایسه سطح‌ها، نیازهای واقعی خود را بنویسید: استفاده روزانه، تعداد سرنشین، بودجه نگهداری و اولویت‌های ایمنی. سپس فقط تفاوت‌ها را کنار هم بگذارید.',
      },
      { type: 'heading', level: 2, text: 'سه گام برای مقایسه منصفانه' },
      {
        type: 'steps',
        items: [
          'نیازها را به «باید داشته باشد» و «خوب است داشته باشد» تقسیم کنید.',
          'برای هر تفاوتی که به آن استناد می‌کنید منبع ثبت کنید.',
          'گزینه‌های نامرتبط را حذف کنید تا تصمیم ساده بماند.',
        ],
      },
      {
        type: 'callout',
        label: 'اصل صداقت داده',
        text: 'هر رقم در مقایسه به منبع و تاریخ نیاز دارد. اگر داده‌ای موجود نیست، صریح آن را نامعلوم بنویسید.',
      },
    ],
    3,
    82,
  ),
  seed(
    'trim-comparison-guide',
    'en',
    'A practical guide to comparing trim levels',
    'How to evaluate trim differences against real needs instead of guessing.',
    [
      {
        type: 'paragraph',
        text: 'Before comparing trims, write down your actual requirements: daily use, passenger count, ownership budget and safety priorities. Then place only the differences between those trims side by side.',
      },
      { type: 'heading', level: 2, text: 'Three steps for a fair comparison' },
      {
        type: 'steps',
        items: [
          'Split requirements into must-have and nice-to-have.',
          'Record a source for every difference you rely on.',
          'Remove irrelevant options so the decision stays simple.',
        ],
      },
      {
        type: 'callout',
        label: 'Data honesty principle',
        text: 'Every figure in a comparison needs a source and a date. If data is missing, label it clearly as unknown.',
      },
    ],
    3,
    78,
  ),
  seed(
    'ownership-cost-basics',
    'fa',
    'هزینه پنج‌ساله مالکیت: چه چیزهایی را حساب کنیم؟',
    'فهرستی شفاف از اجزای هزینه مالکیت و روش ثبت فرض‌ها.',
    [
      {
        type: 'paragraph',
        text: 'هزینه مالکیت بیش از قیمت اولیه است. برای مقایسه منصفانه، اجزای دوره‌ای و یک‌بار مصرف را جدا کنید و برای هرکدام فرض و بازه زمانی مشخص بنویسید.',
      },
      { type: 'heading', level: 2, text: 'اجزای اصلی' },
      {
        type: 'list',
        items: ['استهلاک', 'سوخت یا انرژی', 'بیمه و عوارض', 'سرویس دوره‌ای و تعمیرات'],
      },
      {
        type: 'paragraph',
        text: 'فرض‌ها را قابل ویرایش نگه دارید. هر نتیجه محاسبه‌شده باید همراه با تاریخ، منابع و داده‌های ناموجود نمایش داده شود تا قابل بازبینی باشد.',
      },
    ],
    3,
    74,
  ),
  seed(
    'ownership-cost-basics',
    'en',
    'Five-year ownership cost: what to include',
    'A transparent checklist of ownership-cost components and how to record assumptions.',
    [
      {
        type: 'paragraph',
        text: 'Ownership cost is more than the initial price. For a fair comparison, separate recurring and one-off components, and state an assumption and time window for each.',
      },
      { type: 'heading', level: 2, text: 'Main components' },
      {
        type: 'list',
        items: ['Depreciation', 'Fuel or energy', 'Insurance and fees', 'Routine service and repairs'],
      },
      {
        type: 'paragraph',
        text: 'Keep assumptions editable. Every calculated result should be shown with its date, sources and missing data so people can review it.',
      },
    ],
    3,
    72,
  ),
  seed(
    'vehicle-document-checklist',
    'fa',
    'چک‌لیست مدارک و شواهد خودرو',
    'پیش از تصمیم، کدام شواهد را بررسی کنیم و چطور اعتبارشان را بسنجیم.',
    [
      {
        type: 'paragraph',
        text: 'شواهد قابل راستی‌آزمایی کمک می‌کند ادعاهای خودرو با واقعیت سنجیده شود. برای هر مدرک، نوع، تاریخ و صادرکننده را ثبت کنید.',
      },
      { type: 'heading', level: 2, text: 'موارد ضروری' },
      {
        type: 'list',
        items: [
          'سند مالکیت و تاریخچه کاربری',
          'گزارش بازرسی فنی تاریخ‌دار',
          'تاریخچه تصادف و تعمیر',
          'وضعیت بیمه و معاینه فنی',
        ],
      },
      { type: 'quote', text: 'شواهد بدون تاریخ و منبع فقط یک ادعاست.' },
    ],
    2,
    58,
  ),
  seed(
    'vehicle-document-checklist',
    'en',
    'Vehicle document and evidence checklist',
    'Which evidence to review before deciding, and how to judge its reliability.',
    [
      {
        type: 'paragraph',
        text: "Verifiable evidence helps you test a vehicle's claims against reality. For each document, record its type, date and issuing party.",
      },
      { type: 'heading', level: 2, text: 'Essential items' },
      {
        type: 'list',
        items: [
          'Ownership document and usage history',
          'Dated technical inspection report',
          'Accident and repair history',
          'Insurance and inspection status',
        ],
      },
      { type: 'quote', text: 'Evidence without a date and a source is only a claim.' },
    ],
    2,
    56,
  ),
];

export const mockArticleSlugs = [
  'trim-comparison-guide',
  'ownership-cost-basics',
  'vehicle-document-checklist',
] as const;
