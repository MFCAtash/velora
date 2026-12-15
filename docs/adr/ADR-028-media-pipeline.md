# ADR-028 — Media pipeline امن با quarantine و اسکن ClamAV (B-06)

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (B-06)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

رسانه‌های کاتالوگ تا پیش از B-06 فقط ارجاع فایل بودند (`/media/...` یا URL خارجی) که
از seed وارد می‌شدند؛ هیچ مسیر آپلود امنی وجود نداشت. آپلود خام بدون اعتبارسنجی یعنی
ریسک فایل مخرب، MIME جعلی، ابعاد/حجم غیرمنطقی و انتشار تصویر اسکن‌نشده. همچنین
ImageSharp در نسخه‌های فعلی برای buildهای Release لایسنس تجاری می‌خواهد و نسخهٔ
3.1.11 هم آسیب‌پذیری‌های شناخته‌شده داشت؛ پس کتابخانهٔ پردازش تصویر باید آزاد باشد.

## تصمیم

- **چرخهٔ حیات:** `VehicleMedia.Status` اضافه شد: `Referenced` (ارجاع‌های import‌شدهٔ
  فعلی)، `Quarantined` (آپلود جدید)، `Processed` (اسکن‌شده و مشتق‌یافته)، `Rejected`.
  فقط `Referenced` و `Processed` در کارت/جزئیات عمومی دیده می‌شوند؛ quarantine و
  rejected هرگز serve نمی‌شوند.
- **آپلود امن:** `POST /catalog/vehicles/{id}/media` (RBAC `Media/update` +
  antiforgery + idempotency-key) با سقف ۱۰MB، بررسی magic bytes
  (JPEG/PNG/WebP)، probe دیکود واقعی و سقف ابعاد ۸۰۰۰px. فرادادهٔ مجوز
  (credit/license/sourceUrl/licenseExpiresAt) و alt اجباری ثبت می‌شود؛ checksum
  SHA-256 و نام اصلی (سانیتایز‌شده) نگه‌داری می‌شود. آپلود هرگز Verified نیست.
- **اسکن:** `IMediaScanner` با پیاده‌سازی ClamAV INSTREAM
  (`Media:ClamAvHost/Port`). اگر اسکنر پیکربندی نشده یا در دسترس نباشد نتیجه
  `Unavailable` است و فایل در quarantine می‌ماند — هرگز «تمیز» فرض نمی‌شود.
  آلوده → `Rejected`.
- **پردازش:** فقط پس از اسکن Clean، با SkiaSharp (آزاد، جایگزین ImageSharp به‌دلیل
  لایسنس/آسیب‌پذیری) resize به حداکثر عرض ۱۹۲۰ و encode به WebP با کیفیت ۸۲؛ خروجی
  در `processed/` و فقط همان پوشه پشت `/media/processed` به‌صورت استاتیک serve
  می‌شود. پوشهٔ quarantine در هیچ مسیری عمومی نیست.
- **ذخیره‌سازی:** `IMediaFileStore` با پیاده‌سازی لوکال (`Media:StorePath`، پیش‌فرض
  `media-store` کنار باینری)؛ نام فایل‌ها GUID تولیدی‌اند و مسیر خواندن فقط
  quarantine/processed یا نام ساده را می‌پذیرد (بدون traversal). در production با
  object storage پشت همان پورت جایگزین می‌شود.
- **پردازش:** `POST /catalog/vehicles/{id}/media/{mediaId}/process` — idempotent
  برای فایل Processedشده.

## گزینه‌های بررسی‌شده

| گزینه | مزیت | هزینه/ریسک | نتیجه |
|---|---|---|---|
| SkiaSharp + quarantine + ClamAV | آزاد، resize/WebP واقعی، اسکن صادقانه | وابستگی native در هر RID | **پذیرش** |
| ImageSharp 3.1.11 | API آشنا | آسیب‌پذیری‌های شناخته‌شده + در 3.2/4 لایسنس تجاری Release | رد |
| بدون اسکن، آپلود مستقیم | ساده‌ترین | انتشار فایل اسکن‌نشده | رد |
| اسکنر در دسترس‌نبود = ادامه | راحتی dev | دروغ امنیتی | رد |

## پیامدها

- **مثبت:** مسیر آپلود رسانه برای پنل ادمین امن و قابل‌ردیابی است؛ تصاویر نمایشی
  نسخهٔ WebP فشرده می‌گیرند؛ quarantine نامرئی می‌ماند.
- **منفی:** تا وقتی ClamAV در محیط هدف بالا نیاید، آپلودها quarantine می‌مانند
  (رفتار درست امنیتی، ولی نیازمند اپراتوری). SkiaSharp native asset برای هر RID
  در CI/host هدف لازم است.
- **نیازمند اقدام:** راه‌اندازی ClamAV در staging/production و health check آن
  (O-10)؛ migration رسانه‌های قدیمی به processed در صورت نیاز (فعلاً Referenced
  می‌مانند و از همان مسیر قبلی serve می‌شوند).

## معیار بازبینی

- اگر object storage (MinIO/S3) جایگزین استور لوکال شود.
- اگر ClamAV به سرویس متمرکز اسکن (sidecar/job) منتقل شود.
