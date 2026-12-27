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
  { name: 'BMW', slug: 'bmw', aliases: ['bmw', 'بی ام و', 'ب ام و', 'ب‌ام‌و'] },
  {
    name: 'Mercedes-Benz',
    slug: 'mercedes-benz',
    aliases: ['mercedes-benz', 'mercedes benz', 'mercedes', 'benz', 'مرسدس', 'مرسدس بنز', 'بنز']
  },
  { name: 'Porsche', slug: 'porsche', aliases: ['porsche', 'پورشه'] },
  { name: 'Jaguar', slug: 'jaguar', aliases: ['jaguar', 'جگوار'] },
  { name: 'Maserati', slug: 'maserati', aliases: ['maserati', 'مازراتی'] },
  {
    name: 'Rolls-Royce',
    slug: 'rolls-royce',
    aliases: ['rolls-royce', 'rolls royce', 'رولز رویس', 'رولزرویس']
  },
  { name: 'Tesla', slug: 'tesla', aliases: ['tesla', 'تسلا'] },
  { name: 'Hyundai', slug: 'hyundai', aliases: ['hyundai', 'هیوندای'] },
  { name: 'BYD', slug: 'byd', aliases: ['byd'] },
  { name: 'Denza', slug: 'denza', aliases: ['denza'] },
  { name: 'NIO', slug: 'nio', aliases: ['nio'] },
  { name: 'Xiaomi', slug: 'xiaomi', aliases: ['xiaomi'] },
  { name: 'Zeekr', slug: 'zeekr', aliases: ['zeekr'] }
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
