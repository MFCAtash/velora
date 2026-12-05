#!/usr/bin/env node
/** Builds a human-review image gallery + CSV template. This model cannot view images. */
import { readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const RAW = path.join(ROOT, 'data', 'media', 'raw');
const MEDIA = path.join(ROOT, 'data', 'media');
const DOCS = path.join(ROOT, 'docs', 'data');

const CARS = (JSON.parse(await readFileSafe(path.join(ROOT, 'dist', 'normalized', 'vehicles.json')) ?? '[]'))
  .map((d) => d.vehicle ?? d);

async function readFileSafe(p) { try { return await (await import('node:fs/promises')).readFile(p, 'utf8'); } catch { return null; } }

const names = (await readdir(RAW)).filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).sort();

const carList = CARS.map((v) => `| ${v.vehicle_id} | ${v.brand.name} | ${v.model.name} | ${v.trim?.name ?? ''} | ${v.model_year} |`).join('\n')
  || '| (run `pnpm data:normalize` first) | | | | |';

const gallery = names.map((n, i) => `### ${i + 1}. \`${n}\`\n\n![${n}](../../data/media/raw/${encodeURIComponent(n)})\n\n- اصلی نام: \`${n}\`\n- مسیر: \`data/media/raw/${n}\`\n- **carId:** _(برای پر کردن انسانی — خالی)_\n- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_\n- **کیفیت/کارفرما نظر:** _(خالی)_\n`).join('\n');

const md = `# بازبینی انسانی تصاویر (Human image review) — VELOXIA-30

> این مدل **نمی‌تواند تصاویر را ببیند/خواندن**. تمام عکس‌های اصلی در \`data/media/raw/\` کپی و manifest شدند.
> این صفحه برای **بازبینی انسانی** است. **اول این را انجام بده**، سپس نگاشت + کیفیت + مشخصات را به من بگویی
> یا تصاویر را دوباره جداگانه بفرستی و بگویی مال کدام خودرو است.
>
> **نیازی به تأیید مجوز تجاری نیست** (طبق درخواست تو)؛ اما **منبع/حق‌نشر** همچنان باید در manifest نوشته شود
> (طبق ADR-011 + no-secret/no-leak، ولی مسئولیت تأیید با توست).
> **تأیید مشخصات با کمک من** انجام می‌شود؛ **قیمت دقیق USD** را تو می‌دهی (من پرسش‌محور می‌پرسم).

## شمار تصاویر
**${names.length} عکس اصلی** در \`data/media/raw/\`. \`data/media/manifest.json\` sha256/bytes + \`mappingStatus=unmapped\`.
\`vehiclesWithImage=0\`. پس از نگاشت، \`data/media/review.csv\` را پر کن و/یا \`data/media/manifest.json\` را به‌روز کن.

## الگوی نگاشت
\`carId\` باید یکی از \`vehicle_id\`های زیر باشد. یک خودرو می‌تواند چند عکس داشته باشد (≥۸ توصیه). یک عکس به یک car.

## لیست ۳۰ خودرو (carId)
| vehicle_id | brand | model | trim | year |
|---|---|---|---|---|
${carList}

## قالب CSV
\`data/media/review-template.csv\` → کپی به \`data/media/review.csv\`. ستون‌ها:
\`file,originalName,carId,angle,quality,notes,source,license,verifiedBy\`.

## تصاویر یکی‌یکی (قابل مشاهده توسط انسان)
${gallery}
`;

await mkdir(DOCS, { recursive: true });
await mkdir(MEDIA, { recursive: true });
await writeFile(path.join(DOCS, 'image-review.md'), md, 'utf8');
await writeFile(path.join(MEDIA, 'review-template.csv'),
  'file,originalName,carId,angle,quality,notes,source,license,verifiedBy\n', 'utf8');
console.log(`image-review: ${names.length} images listed`);
