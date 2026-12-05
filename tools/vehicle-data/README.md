# @velora/vehicle-data

ابزار خط فرمان برای اعتبارسنجی، نرمال‌سازی و ساخت Seed داده‌ی خودرو.

## نصب

```powershell
pnpm install
```

## دستورها

| دستور | خروجی | توضیح |
|---|---|---|
| `pnpm data:validate` | گزارش خطا/هشدار | JSON Schema + قواعد کسب‌وکار |
| `pnpm data:normalize` | `dist/normalized/*.json` | NFKC، ی/ك، ZWNJ، Slug |
| `pnpm data:build` | `dist/seed.json`، `dist/report.json`، Fixtureهای MSW | ادغام و تولید شناسه‌ی پایدار |
| `node scripts/image-manifest.mjs <dir>` | `data/image-manifest.csv` | نام واقعی، ابعاد JPEG، SHA-256، تشخیص تکراری |

## ورودی اعتبارسنجی

- پیش‌فرض: همه‌ی JSONهای `data/seed/` به‌جز `brands.json` و `models.json`.
- یا مسیر صریح: `node scripts/validate.mjs path/to/file.json`.

هر فایل می‌تواند یک سند `{ schema_version, vehicle }` یا آرایه‌ای از آن باشد.

## افزودن برند/مدل جدید

1. رکورد برند را در `data/seed/brands.json` اضافه کنید (Slug یکتا).
2. مدل/نسل/تیپ را در `data/seed/models.json` اضافه کنید (`brandSlug` باید موجود باشد).
3. `pnpm data:build` را اجرا کنید؛ اگر برند ناشناخته باشد، اسکریپت خطا می‌دهد.

## نکته‌ی پیاده‌سازی

نرمال‌سازی فارسی (`normalizeText`) عمداً با تابع SQL در
[`docs/poc/search-poc.md`](../../docs/poc/search-poc.md) هم‌رفتار است: NFKC،
`ي→ی`، `ك→ک`، حذف ZWNJ و یکسان‌سازی فاصله. تغییر در یکی باید در دیگری هم اعمال شود.
