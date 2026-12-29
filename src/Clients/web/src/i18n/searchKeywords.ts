/**
 * Local keyword dictionary used by Smart Paste spec detection (D2).
 * These are parser inputs (brand aliases, spec labels, fuel words), not UI copy;
 * keeping them alongside the i18n data separates language dictionaries from
 * interface text while the UI messages stay in messages.ts.
 */

export interface BrandKeywords {
  name: string;
  slug: string;
  aliases: string[];
}

export const BRAND_KEYWORDS: BrandKeywords[] = [
  {
    name: 'BMW',
    slug: 'bmw',
    aliases: ['bmw', 'بی ام و', 'ب ام و', 'بی‌ام‌و', 'بی ام وی', 'بی‌ام‌وی', 'bavarian motor works']
  },
  {
    name: 'Mercedes-Benz',
    slug: 'mercedes-benz',
    aliases: [
      'mercedes-benz',
      'mercedes benz',
      'mercedes',
      'benz',
      'مرسدس',
      'مرسدس بنز',
      'مرسدس‌بنز',
      'مرسیدس',
      'مرسیدس بنز',
      'مرسیدس‌بنز',
      'بنز'
    ]
  },
  { name: 'Porsche', slug: 'porsche', aliases: ['porsche', 'پورشه', 'پورش'] },
  { name: 'Jaguar', slug: 'jaguar', aliases: ['jaguar', 'جگوار', 'جاگوار'] },
  { name: 'Maserati', slug: 'maserati', aliases: ['maserati', 'مازراتی'] },
  {
    name: 'Rolls-Royce',
    slug: 'rolls-royce',
    aliases: ['rolls-royce', 'rolls royce', 'رولز رویس', 'رولزرویس', 'رولز‌رویس']
  },
  { name: 'Tesla', slug: 'tesla', aliases: ['tesla', 'تسلا'] },
  { name: 'Hyundai', slug: 'hyundai', aliases: ['hyundai', 'هیوندای', 'هیوندا'] },
  { name: 'BYD', slug: 'byd', aliases: ['byd', 'بی وای دی', 'بی‌وای‌دی'] },
  { name: 'Denza', slug: 'denza', aliases: ['denza', 'دنزا'] },
  { name: 'NIO', slug: 'nio', aliases: ['nio', 'نیو'] },
  { name: 'Xiaomi', slug: 'xiaomi', aliases: ['xiaomi', 'شیائومی'] },
  { name: 'Zeekr', slug: 'zeekr', aliases: ['zeekr', 'زیکر'] }
];

/** Known catalog models keep extraction conservative: free text is never guessed as a model. */
export const MODEL_KEYWORDS: Array<{ brandSlug: string; model: string }> = [
  { brandSlug: 'bmw', model: 'M5' },
  { brandSlug: 'bmw', model: 'M4' },
  { brandSlug: 'bmw', model: 'M3' },
  { brandSlug: 'bmw', model: 'X5 M' },
  { brandSlug: 'bmw', model: 'XM' },
  { brandSlug: 'bmw', model: 'X7' },
  { brandSlug: 'mercedes-benz', model: 'AMG G 63' },
  { brandSlug: 'mercedes-benz', model: 'AMG GT 63 Coupe' },
  { brandSlug: 'mercedes-benz', model: 'S-Class' },
  { brandSlug: 'mercedes-benz', model: 'Maybach GLS 600' },
  { brandSlug: 'rolls-royce', model: 'Cullinan' },
  { brandSlug: 'rolls-royce', model: 'Spectre' },
  { brandSlug: 'rolls-royce', model: 'Ghost Series II' },
  { brandSlug: 'tesla', model: 'Model S' },
  { brandSlug: 'tesla', model: 'Model 3' },
  { brandSlug: 'tesla', model: 'Model Y' },
  { brandSlug: 'porsche', model: '911 GT3 RS' },
  { brandSlug: 'porsche', model: '911 Turbo S' },
  { brandSlug: 'porsche', model: 'Cayenne Turbo GT' },
  { brandSlug: 'maserati', model: 'MC20 Cielo' },
  { brandSlug: 'maserati', model: 'GranTurismo Trofeo' },
  { brandSlug: 'jaguar', model: 'F-PACE SVR' },
  { brandSlug: 'hyundai', model: 'IONIQ 5 N' },
  { brandSlug: 'hyundai', model: 'Palisade' },
  { brandSlug: 'byd', model: 'Yangwang U8' },
  { brandSlug: 'denza', model: 'N9' },
  { brandSlug: 'xiaomi', model: 'SU7 Ultra' },
  { brandSlug: 'zeekr', model: '001 FR' },
  { brandSlug: 'nio', model: 'ET9' }
];

export const YEAR_PATTERNS: RegExp[] = [
  /(?:سال|مدل|year|model year)\s*[:=-]?\s*((?:19[89]|20[0-3])\d)\b/,
  /\b((?:19[89]|20[0-3])\d)\b/
];

export const POWER_PATTERNS: RegExp[] = [
  /(?:قدرت|power)\s*[:=-]?\s*(\d{2,4})\b/,
  /\b(\d{2,4})\s*(?:hp|bhp|ps|اسب(?:\s*بخار)?)\b/,
  /\b(\d{2,4})\s*اسب/
];

export const MILEAGE_PATTERNS: RegExp[] = [
  /(?:کارکرد|مایل?ژ|مایلاژ|mileage)\s*[:=-]?\s*([\d,]+)\s*(?:km|کیلومتر)?/,
  /\b([\d,]+)\s*(?:km|کیلومتر)\b/
];

export const FUEL_PATTERNS = {
  plugInHybrid: /plug[\s-]?in\s*hybrid|\bphev\b|هیبرید\s*برقی|هایبرید\s*برقی/,
  hybrid: /\bhybrid\b|هیبرید|هایبرید/,
  electric: /\belectric\b|\bev\b|برقی|الکتریکی/,
  diesel: /\bdiesel\b|دیزل|گازوئیل/,
  petrol: /\bpetrol\b|\bgasoline\b|\bbenzin\b|بنزین/
};

export const EXPLICIT_SPECS_PATTERN = /(?:^|\s)(?:مشخصات|specs?)(?:\s|$)/;

/** Structured Persian search (I-13): body/fuel/transmission aliases mapped to catalog facet values. */
export interface StructuredKeyword {
  /** Canonical value sent to the catalog API. */
  value: string;
  /** Human-readable canonical label (used in suggestions). */
  label: string;
  aliases: string[];
}

export const BODY_KEYWORDS: StructuredKeyword[] = [
  {
    value: 'Sedan',
    label: 'Sedan',
    aliases: ['sedan', 'saloon', 'سدان', 'صندوق دار', 'صندوق‌دار', 'چهار درب']
  },
  {
    value: 'Coupe',
    label: 'Coupe',
    aliases: ['coupe', 'coupé', 'کوپه']
  },
  {
    value: 'SUV',
    label: 'SUV',
    aliases: ['suv', 'شاسی بلند', 'شاسی‌بلند', 'اس یو وی']
  },
  {
    value: 'Convertible',
    label: 'Convertible',
    aliases: ['convertible', 'cabriolet', 'roadster', 'کروک', 'کانورتیبل', 'روف باز']
  },
  {
    value: 'Crossover',
    label: 'Crossover',
    aliases: ['crossover', 'کراس اور', 'کراس‌اور']
  },
  {
    value: 'Shooting Brake',
    label: 'Shooting Brake',
    aliases: ['shooting brake', 'شوتینگ بریک', 'شوتینگ‌بریک']
  }
];

export const FUEL_KEYWORDS: StructuredKeyword[] = [
  {
    value: 'Plug-in Hybrid',
    label: 'Plug-in Hybrid',
    aliases: [
      'plug-in hybrid',
      'plug in hybrid',
      'phev',
      'پلاگین هیبرید',
      'پلاگین‌هیبرید',
      'هیبرید برقی',
      'هایبرید برقی'
    ]
  },
  {
    value: 'Petrol / Hybrid',
    label: 'Petrol / Hybrid',
    aliases: ['petrol / hybrid', 'petrol hybrid', 'hybrid', 'هیبرید', 'هایبرید']
  },
  {
    value: 'Electric',
    label: 'Electric',
    aliases: ['electric', 'ev', 'برقی', 'الکتریکی', 'تمام برقی']
  },
  {
    value: 'EREV',
    label: 'EREV',
    aliases: ['erev', 'range extended', 'برد افزا', 'بردافزا']
  },
  {
    value: 'Petrol',
    label: 'Petrol',
    aliases: ['petrol', 'gasoline', 'بنزین', 'بنزینی']
  },
  {
    value: 'Diesel',
    label: 'Diesel',
    aliases: ['diesel', 'دیزل', 'گازوئیل']
  }
];

export const TRANSMISSION_KEYWORDS: StructuredKeyword[] = [
  {
    value: 'dual-clutch',
    label: 'Dual-clutch',
    aliases: ['dual-clutch', 'dual clutch', 'dct', 'pdk', 'دو کلاچه', 'دوکلاچه', 'دو‌کلاچه']
  },
  {
    value: 'single-speed',
    label: 'Single-speed',
    aliases: ['single-speed', 'single speed', 'تک سرعته', 'تک‌سرعته']
  },
  {
    value: 'manual',
    label: 'Manual',
    aliases: ['manual', 'دستی', 'گیربکس دستی']
  },
  {
    value: 'automatic',
    label: 'Automatic',
    aliases: ['automatic', 'auto', 'اتوماتیک', 'اتومات', 'خودکار']
  }
];

/** Price cues are recognized only to explain honestly that Catalog cannot filter by price (ADR-006). */
export const PRICE_PREFIX_PATTERN =
  /^(?:زیر|کمتر از|کمتر|تا|حداکثر|بودجه|قیمت|حدود|around|under|below|max|up to|price)\s*[:=]?\s*/;
export const PRICE_NUMBER_PATTERN = /^(\d[\d,]*)\s*(هزار|میلیون|k|m)?\s*(دلار|درهم|تومان|تومن|ریال|usd|aed|dollars?)?/;
export const PRICE_SUFFIX_PATTERN = /(دلار|درهم|تومان|تومن|ریال|usd|aed|dollars?)$/;
export const PRICE_THOUSAND_UNITS = ['هزار', 'k'];
export const PRICE_MILLION_UNITS = ['میلیون', 'm'];
export const PRICE_CURRENCY_CODES: Record<string, string> = {
  دلار: 'USD',
  usd: 'USD',
  dollars: 'USD',
  dollar: 'USD',
  درهم: 'AED',
  aed: 'AED',
  تومان: 'IRT',
  تومن: 'IRT',
  ریال: 'IRR'
};
export const YEAR_PREFIX_PATTERN = /^(?:سال|مدل|year)\s+((?:19[89]|20[0-3])\d)$/;
