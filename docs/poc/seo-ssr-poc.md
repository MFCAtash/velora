# PoC SEO/SSR — برنامه‌ی اجرایی

- **هدف:** انتخاب معماری فرانت برای صفحات قابل‌خزش (ADR-003).
- **مدت:** ۱۰ روز کاری (دو هفته تقویمی).
- **مالک:** تیم فرانت + معماری.
- **خروجی:** گزارش مقایسه + به‌روزرسانی ADR-003.

## ۱) دامنه‌ی PoC

فقط سه صفحه، اما با داده‌ی واقعی:

1. صفحه‌ی خودرو (پربازدیدترین و سنگین‌ترین): گالری، مشخصات، قیمت، CTA.
2. صفحه‌ی فهرست/جستجو با Facet (نسخه‌ی ساده‌شده).
3. صفحه‌ی برند (SEO محلی + hreflang).

## ۲) گزینه‌های مقایسه

| گزینه | توضیح | ریسک اصلی |
|---|---|---|
| A | React Router + Prerender (مثلاً `vite-plugin-ssr`-style یا prerender ایستا) | محتوای پویا/فیلترها |
| B | Vike (SSR/Prerender روی Vite) | بلوغ و تجربه‌ی تیم |
| C | Next.js فقط به‌عنوان لایه‌ی وب (بک‌اند .NET) | دو Runtime و هزینه‌ی نگهداری |
| D | SPA + Prerender ایستا | ضعیف‌ترین برای محتوای پویا |

## ۳) معیارهای پذیرش (همه باید پاس شوند)

| معیار | روش اندازه‌گیری | آستانه |
|---|---|---|
| Lighthouse Performance (Mobile) | Lighthouse CI، ۳ اجرا، میانه | ≥ ۹۰ |
| LCP | Lighthouse/WebPageTest | ≤ ۲.۵s |
| TTFB (کش سرد) | curl -w time_starttransfer | ≤ ۸۰۰ms |
| CLS | Lighthouse | < ۰.۱ |
| HTML اولیه شامل محتوا | `curl` و بررسی متن/JSON-LD بدون JS | بله |
| JSON-LD معتبر | Rich Results Test / Schema Validator | بدون خطا |
| Sitemap + hreflang | بازرسی XML | کامل و معتبر |
| RTL/LTR | بررسی دستی + Screenshot Diff | بدون پرش Layout |
| هزینه‌ی استقرار | برآورد ماهانه | در بودجه‌ی ADR-009 |

## ۴) الزامات بک‌اند (مستقل از گزینه‌ی فرانت)

- `GET /api/v1/catalog/brands/{slug}` و صفحه‌ی خودرو با `ETag` و `Cache-Control`.
- Endpoint `sitemap.xml` و `robots.txt` قابل‌تنظیم بر اساس محیط.
- فیلدهای SEO در DTO: `title`، `description`، `canonical`، `ogImage`، `jsonLd`.
- `Surrogate-Key` برای Invalidate هدفمند CDN.
- پشتیبانی از `Accept-Language` و مسیرهای `/{lang}/...`.

## ۵) روش اجرا

```powershell
# هر گزینه در یک برنچ/پوشه‌ی مستقل با همان داده و همان CSS
pnpm --dir src/Clients/web-seo-poc-a install
pnpm --dir src/Clients/web-seo-poc-a build
pnpm --dir src/Clients/web-seo-poc-a preview

# اندازه‌گیری
npx lighthouse http://localhost:4173/fa/cars/bmw-m5-2026 --preset=desktop --output=json --output-path=docs/poc/results/a-car.json
npx lighthouse http://localhost:4173/fa/cars/bmw-m5-2026 --form-factor=mobile --throttling-method=simulate --output=json --output-path=docs/poc/results/a-car-mobile.json
```

سه اجرا برای هر صفحه/دستگاه؛ میانه ثبت می‌شود. اسکرین‌شات RTL/LTR در همان پوشه نگه
داشته می‌شود.

## ۶) معیار تصمیم

- گزینه‌ای که **همه‌ی** آستانه‌ها را پاس کند و کمترین هزینه‌ی نگهداری را داشته باشد.
- در صورت تساوی فنی: گزینه‌ای که تیم تجربه‌ی بیشتری دارد (کاهش Bus Factor).
- اگر هیچ‌کدام پاس نشد: بازگشت به تحلیل علت و تمدید PoC حداکثر ۵ روز.

نتیجه در ADR-003 ثبت و سپس Routing فاز ۰ ساخته می‌شود.

## ۷) نتیجه‌ی اجرا (۲۰۲۶-۱۲-۱۷) — گزینه A پذیرفته شد

PoC روی خود اپلیکیشن اصلی (مسیر `src/Clients/web`) و با داده‌ی واقعی API محلی اجرا شد.
دستورهای واقعی:

```powershell
# API باید با Seo__BaseUrl = SITE_ORIGIN (پیش‌فرض https://velora.example) در حال اجرا باشد
pnpm --dir src/Clients/web run build:ssg     # ۱۲۲ مسیر Prerender (۶۱ صفحه × fa/en: خانه، کاتالوگ، درباره، ۲۹ خودرو، ۲۹ آگهی)
pnpm ssr:check                               # HTML/Crawler، JSON-LD، payload، sitemap، robots
pnpm --dir src/Clients/web run preview:ssg   # سرور ایستا با نگاشت Clean URL + پروکسی API
node src/Clients/web/scripts/verify-ssr.mjs  # Hydration، ناوبری SPA، RTL/LTR، اسکرین‌شات
# Lighthouse موبایل ۳ بار برای هر صفحه (خودرو/خانه/کاتالوگ) و محاسبه‌ی میانه
```

نتیجه‌ی میانه‌ی ۳ اجرای موبایل: Performance خودرو **۱.۰۰**، LCP **۱.۷s**، TBT **۲۲ms**،
CLS **۰**؛ خانه Performance **۰.۹۹** و LCP **۰.۹s**؛ کاتالوگ **۱.۰۰** و **۰.۹s**.
TTFB سرور پیش‌نمایش محلی ~۲ms؛ `ssr:check` با **۱۲۲ مسیر (۶۱ صفحه × fa/en)، ۲۳۸ بلوک JSON-LD و sitemap ۱۲۲ URL
هم‌راستا** پاس شد (تکمیل ۲۰۲۶-۱۲-۱۷: Prerender ۲۹ آگهی؛ Lighthouse آگهی Performance ۱.۰۰، LCP
۱.۷s، CLS ۰؛ و Prerender دوزبانهٔ کامل زیر `/en`)؛ `verify-ssr` بدون خطای اسکریپت پاس شد. جزئیات کامل، محدودیت‌ها و داده‌ی خام:
[`results/seo-ssr-poc-report.md`](results/seo-ssr-poc-report.md) و
[`ADR-003`](../adr/ADR-003-seo-ssr.md).
