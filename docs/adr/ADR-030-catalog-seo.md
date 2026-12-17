# ADR-030 — SEO کاتالوگ: sitemap و JSON-LD بدون قیمت/VIN (B-08)

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (B-08)** — **به‌روزرسانی ۲۰۲۶-۱۲-۱۷:** sitemap شامل آگهی‌های عمومی Commerce
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم محصول (SEO/محتوا)

## زمینه

صفحهٔ خودرو متادیتای سمت کلاینت داشت، اما هیچ خروجی قابل‌ crawler و قابل‌ cache از سمت
سرور نبود: نه sitemap، نه JSON-LD ساخت‌یافته، نه hreflang. ADR-003 (SSR/prerender) هنوز
باز است و تا تعیین‌تکلیف آن نمی‌توان به رندر کلاینت برای ایندکس اتکا کرد.در همان حال
قاعدهٔ ADR-006 برجاست: Catalog نه قیمت دارد نه VIN، و هر دادهٔ نمایشی باید صادق باشد.

## تصمیم

- **دو endpoint فقط‌خواندنی و cacheable** در ماژول Catalog (`Cache-Control: public, max-age=300`):
  - `GET /api/v1/catalog/seo/sitemap.xml` — sitemap استاندارد با `xhtml:link` برای
    `hreflang` (`en`, `fa`, `x-default`). فقط مسیرهایی که واقعاً در وب‌اپ وجود دارند
    (خانه، `/catalog`، `/about`، صفحهٔ هر خودرو و **صفحهٔ هر آگهی عمومی** `/listings/lst_...`)
    و فقط خودروهای غیر `Archived`. Catalog به Commerce وابسته نمی‌شود: اینترفیس
    `IPublicListingSitemapSource` (پیش‌فرض خالی در ماژول) در Host با منبع فقط‌خواندنی
    `CommerceListingSitemapSource` جایگزین می‌شود که فقط آگهی‌های `Active`/`Reference` را
    برمی‌گرداند (Draft/Archived هرگز).
  - `GET /api/v1/catalog/vehicles/{id}/seo` — خروجی JSON با `canonicalUrl`، `jsonLd`
    (schema.org `Vehicle`)، `breadcrumbJsonLd` و `alternates`. خودروی ناشناس = 404
    Problem Details یکدست (ADR-020).
- **JSON-LD فقط از دادهٔ موجود ساخته می‌شود:** برند، مدل، تیپ، بدنه، سوخت، دیفرانسیل،
  سال مدل و تصاویر تأییدشده/پردازش‌شده. **هیچ `offers`/`price` و هیچ
  `vehicleIdentificationNumber` تولید نمی‌شود** — چون Catalog مالک آن‌ها نیست و
  «قیمت مرجع» قابل انتشار به‌عنوان offer نیست.
- **URL پایه** از `Seo:BaseUrl` خوانده می‌شود؛ در نبود آن از `Scheme`/`Host` همان درخواست
  (بدون هاردکد دامنه). تصاویر نسبی با همان base مطلق می‌شوند.
- **زبان:** `?lang=fa|en` فقط برای انتخاب `x-default` و ترتیب alternates استفاده می‌شود؛
  URL کانونیکال تغییر نمی‌کند (زبان از query می‌آید، نه segment).
- **بدون نوشتن:** این برش هیچ جدول/ستون جدیدی ندارد و روی repository موجود
  (`IVehicleRepository`) کار می‌کند؛ بنابراین مهاجرت DB لازم نیست.

## گزینه‌های بررسی‌شده

| گزینه | مزیت | هزینه/ریسک | نتیجه |
|---|---|---|---|
| endpointهای JSON/XML در Catalog + رندر metadata در کلاینت | سریع، بدون وابستگی به SSR، cacheable | crawlerهایی که JS اجرا نمی‌کنند فقط sitemap را می‌بینند | **پذیرش** |
| prerender در build | HTML کامل برای crawler | با هر تغییر داده rebuild لازم است؛ برای کاتالوگ پویا مقیاس‌ناپذیر | در ADR-003 به‌عنوان گزینه A پذیرفته شد؛ sitemap پویا همچنان همین Endpoint است |
| افزودن `offers` با قیمت مرجع | نتیجهٔ غنی‌تر در Google | نقض ADR-006/صداقت قیمت؛ offer یعنی قابل خرید با آن قیمت | رد |
| sitemap ایستا در build | ساده | با دادهٔ زنده کهنه می‌شود | رد |

## پیامدها

- **مثبت:** sitemap، breadcrumb و hreflang واقعی و قابل‌تست؛ بدون ادعای قیمت یا VIN؛
  بدون migration.
- **تکمیل با ADR-003 (پذیرفته‌شده):** خروجی JSON-LD/B-08 حالا در HTML سرورِ Prerenderشده
  تزریق می‌شود (**۱۲۲ مسیر دوزبانه = ۶۱ صفحه × fa/en، ۲۳۸ بلوک JSON-LD، بدون `offers`/VIN**). هر ۲۹ صفحهٔ
  `/listings/:reference` هم Prerender می‌شوند (JSON-LD `Vehicle` با `sku=reference` + `BreadcrumbList`)
  و sitemap ایستا/Build، `public/sitemap.xml` و Endpoint API هر سه ۱۲۲ URL یکسان با `lst_...`
  برمی‌گردانند؛ تست `CatalogVehicleSeoApiTests` حضور آگهی‌ها و نبود URL اشتباه `/listings/<vehicleId>`
  را تأیید می‌کند.
- **منفی:** URL کانونیکال بر پایهٔ شناسهٔ خودرو است (slug محلی B-04 هنوز در مسیر هاب نیست)؛
  دادهٔ Prerenderشده در زمان Build ثابت است و با تغییر کاتالوگ نیاز به Build مجدد دارد.
- **نیازمند اقدام:** `Seo:BaseUrl` در هر محیط production برابر `SITE_ORIGIN` تنظیم شود؛
  محدودیت نرخ sitemap برای کاتالوگ بزرگ (pagination یا sitemap index) در صورت رشد. تصمیم
  دربارهٔ صفحه‌های آگهی بسته شد: Prerender شدند و sitemap ایستا/API هم‌راستاست.

## معیار بازبینی

- اگر تعداد خودروهای منتشرشده از سقف یک فایل sitemap (۵۰٬۰۰۰ URL) بگذرد.
- اگر ADR-003 به SSR واقعی برسد و منبع واحد metadata تغییر کند.
- اگر مسیر محصول از شناسه به slug محلی مهاجرت کند (URL کانونیکال باید تغییر کند).