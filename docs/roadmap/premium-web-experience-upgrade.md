# VELORA — تحلیل و ارتقای سند Premium Web Experience System

> **تاریخ تحلیل:** ۲۰۲۶-۱۲-۲۵
> **مبنای مخزن:** `main` در `5af7cbd` (بدون push)
> **سند ورودی:** `Premium_Web_Experience_System_FA_Final` — ۱۲۷ قابلیت/ایده در ۲۴۰۰ خط، شامل بخش‌های الف تا ح
> **دامنه:** تحلیل کامل، تطبیق با پشته واقعی VELORA، شناسایی ضعف/تناقض، کاتالوگ اولویت‌دار ۱ تا ۱۲۷، ایده‌های تکمیلی، معماری هدف و نقشه راه فازی
> **وضعیت این دور:** مستندسازی/تحلیل؛ در این دور کد محصول تغییر نکرده و تست محصول اجرا نشده است. تنها گیت مستندات (`link-check` و `git diff --check`) اجرا می‌شود.

## ۱. خلاصه اجرایی

سند ورودی یک کتابخانه‌ی بزرگ از ایده‌های تجربه‌ی پریمیوم، حرکت، تعامل، جست‌وجو، محتوا، 3D/AI و مهندسی بک‌اند است؛ اما سه مشکل بنیادی دارد:

1. **فرض پشته‌ی اشتباه:** تقریباً همه‌ی نمونه‌ها بر Next.js App Router/RSC، Tailwind/shadcn، next-intl، Prisma/NestJS/BullMQ، Redis Pub/Sub، Meilisearch و کتابخانه‌هایی مثل Motion/GSAP/R3F/ECharts بنا شده‌اند؛ در حالی که VELORA یک مونولیت ماژولار **.NET 10** با **React 19 + React Router 7 + Vite 7**، CSS توکنی سفارشی، i18n سفارشی، PostgreSQL FTS/pg_trgm، Outbox مرکزی روی PostgreSQL/Hangfire و SkiaSharp/ClamAV/S3 است.
2. **دامنه‌ی عمومی و بدون برش:** سند برای «هر نوع وب‌سایت» (پورتفولیو، میراث فرهنگی، SaaS، آموزش، گردشگری، فروشگاه) نوشته شده و قابلیت‌هایی دارد که در یک مارکت‌پلیس خودرو یا بی‌ربط‌اند یا باید به نیاز واقعی خریدار/فروشنده/admin ترجمه شوند. ضمناً بخشی از ایده‌ها با قواعد سخت VELORA (ممنوعیت Web Storage، ممنوعیت کش داده‌ی کاربر در PWA، تعویق AI/3D، حفظ بودجه‌ی حجم) **مستقیماً در تضاد** هستند.
3. **کیفیت مهندسی ناهمگون:** شماره‌گذاری ۱۰۰–۱۰۴ و ۱۱۳–۱۱۶ قبل از ۱۰۵–۱۱۲ آمده، چند قابلیت تکراری/هم‌پوشان‌اند، تنظیمات نمونه «همه افکت‌ها روشن» است و بعداً به presets اصلاح شده، و دسترسی‌پذیری/عملکرد در نقشه راه اولیه به مرحله‌ی آخر موکول شده است؛ در حالی که باید **گیت هر فاز** باشند.

**نتیجه‌ی کلیدی:** VELORA نه‌فقط از بخش زیادی از این سند عقب نیست، بلکه بخش قابل‌توجهی از هسته‌ی آن را از قبل دارد: i18n دوزبانه/RTL، ۳۵ تم با کنتراست AA، Theme Studio، View Transitions با reduced-motion، PWA پوسته‌ی امن، Command Palette دسترس‌پذیر، مقایسه‌ی ۲–۴ خودرو، گالری/لایت‌باکس/نمای ۳۶۰ تقریبی، اعلان‌های سمت‌سرور، Skeleton/Shimmer، Outbox/Hangfire، Idempotency، Audit hash-chain، Publication workflow، Search با نرمال‌ساز فارسی و pg_trgm، رسانه‌ی quarantine/ClamAV/SkiaSharp WebP، امنیت لایه‌ای و CI/Storybook/axe/Visual Regression/PWA tests. بنابراین نقشه راه درست، **بازسازی این‌ها نیست**؛ تکمیل شکاف‌ها، یکپارچه‌سازی، حذف دوباره‌کاری و افزودن تجربه‌های ارزش‌محورِ سازگار با معماری فعلی است.

**پیشنهاد اجرایی فوری (به‌ترتیب):**

1. ثبت ADRهای تجربه/پرچم/حریم‌خصوصی/Realtime/محتوا و تثبیت بودجه‌ها (E0).
2. تکمیل «مرکز تجربه»: سطح کیفیت، حالت آرام سراسری، شبیه‌ساز دستگاه ضعیف و بازرس افکت (E1).
3. یکپارچه‌سازی URL/حافظه‌ی دقیق، Command Palette + Search، و حالت بدون نتیجه‌ی مفید (E3).
4. Toast/Button state machine، Undo امن، Skeleton/blur و بهبود فرم‌ها (E2).
5. استانداردسازی Optimistic Concurrency و تکمیل Media pipeline/انتشار زمان‌بندی‌شده (E7).
6. سپس لایه‌های تجربه‌ای پریمیوم (ذرات، تایپوگرافی فارسی، نقوش ایرانی) و داده‌محور (نقشه‌ی بازار، TCO، خلاصه‌ی مقایسه) با گیت کنترلر کنتراست/عملکرد (E4/E5).
7. محتوا/CMS، 3D/AR/AI فقط در فازهای C2/C5/C6 با گیت داده، مجوز، بودجه و ADR-010/011/018.

---

## ۲. روش، دامنه و شواهد

- **بررسی سند:** هر ۱۲۷ مورد سند ورودی (شامل ۴۵ مورد بخش الف، ۵۴ مورد بخش ب، ۲۸ مورد بخش و و بخش‌های ج/د/هـ/ز/ح) خوانده و به کاتالوگ عددی ۱ تا ۱۲۷ نگاشت شده است. ترتیب عددی سند در بخش «و» نامرتب است (۱۰۰–۱۰۴، ۱۱۳–۱۱۶، سپس ۱۰۵–۱۱۲، سپس ۱۱۷–۱۲۷)؛ در این سند برای جست‌وجو، ترتیب عددی ۱ تا ۱۲۷ حفظ شده و در صورت نیاز به تکراری‌ها در بخش ۳ اشاره شده است.
- **شواهد مخزن:** فایل‌های کلیدی فرانت (`src/Clients/web/src/App.tsx`، `components/`، `theme/`، `i18n/`، `discovery/`، `navigation/`، `notifications/`، `pwa/`، `styles.css`، `package.json`)، ابزارهای کیفیت/بودجه/ممنوعیت‌ها، ماژول‌های بک‌اند (Catalog/Commerce/Inventory/Identity)، ADRهای ۰۰۱ تا ۰۳۲، نقشه راه v4.2 و `development-plan.md`، و گزارش‌های کیفیت/آمادگی بررسی شده‌اند.
- **واژگان وضعیت در کاتالوگ:**
  - **موجود:** در repo پیاده‌سازی و حداقل با کد/تست/گزارش مستند شده است؛ این برچسب به‌معنای تأیید production یا اجرای مجدد تست در این دور نیست.
  - **جزئی:** بخشی از قابلیت هست و بخشی نیازمند تکمیل/یکپارچه‌سازی است.
  - **نیست:** در repo شواهد پیاده‌سازی پیدا نشد.
  - **تعویق:** عمداً به فاز بعد از MVP/C2/C5/C6 موکول شده یا به گیت بیرونی وابسته است.
  - **نامنطبق:** برای مارکت‌پلیس خودروی VELORA توجیه محصولی کافی ندارد و پیشنهاد حذف/جایگزینی دارد.
- **واژگان اولویت (پیشنهادی VELORA، نه لزوماً اولویت سند مبدأ):**
  - **P0:** پیش‌نیاز ایمنی/دسترس‌پذیری/عملکرد/یکپارچگی داده، یا بستن شکاف یک قابلیت پایه‌ی موجود؛ باید در E0–E3/E7 قبل از گسترش تجربه‌های سنگین انجام شود.
  - **P1:** ارزش بالای کاربری/کسب‌وکاری با هزینه‌ی قابل‌توجیه؛ در E1–E5/E7.
  - **P2:** انتخابی و وابسته به محتوا/داده/نیاز admin یا فاز C2/C5.
  - **P3:** آزمایشی، تزئینی یا کم‌ارزش برای دامنه‌ی فعلی؛ فقط با تصمیم صریح و بودجه.
- **فازها:** E0 تا E9 در بخش ۷ تعریف شده‌اند و مکمل نقشه راه موجود [`development-plan.md`](development-plan.md) هستند؛ جایگزین فازهای ۰–۷/G0–G5/C1–C8 نمی‌شوند.
- **رعایت صداقت:** هیچ ادعای CI سبز روی HEAD فعلی، اجرای Docker/Compose، Prometheus/Alertmanager، SMTP واقعی، PSP، مرورگر Firefox/Safari، صفحه‌خوان دستی یا محیط production در این سند وجود ندارد. آخرین اجرای سبز CI مربوط به `c5f12d2` است و `e2e` روی GitHub هرگز اجرا نشده است؛ جزئیات باز در [`g1-readiness.md`](../dod/g1-readiness.md) و [`development-plan.md`](development-plan.md) آمده است.

---

## ۳. ضعف‌ها، تناقض‌ها و اصلاحات (سند مبدأ در برابر VELORA)

| # | ضعف/تناقض | اثر روی VELORA | اصلاح پیشنهادی |
|---|---|---|---|
| ۱ | فرض Next.js App Router/RSC/next-intl/next/image/next/dynamic/ImageResponse | VELORA با React Router 7 + Vite + prerender/SSG کار می‌کند؛ تغییر فریم‌ورک هزینه‌ی عظیم و خلاف ADR-003 است | حفظ SPA/SSR/Prerender فعلی؛ معادل‌ها: `LocalizedLink`/`useLocalizedNavigate`، `Interlingual` سفارشی، `media/media.ts`، `React.lazy` + `preloadRoute`، و endpoint سرور برای OG در صورت نیاز. هیچ migration به Next انجام نشود. |
| ۲ | پشته‌ی NestJS/Prisma/BullMQ/Pino | معماری واقعی .NET ماژولار + EF Core + Outbox مرکزی + Hangfire/PostgreSQL + Serilog/OTel است | حفظ معماری؛ الگوهای خوب سند (use case، port، policy، outbox، Problem Details) روی .NET اعمال شوند؛ Redis/BullMQ صرفاً برای صف جایگزین نشوند. |
| ۳ | Tailwind/shadcn/Radix/Motion/GSAP/R3F/ECharts/Zustand/Fuse/Meilisearch | وابستگی‌های فعلی وب حداقلی است (React، React Router، qrcode-generator)؛ بودجه‌ی JS گزیپ ۳۸۰ KiB و CSS ۶۰ KiB و largestAsset ۲۲۰ KiB سخت‌گیرانه است | ابتدا با CSS توکنی/کامپوننت‌های موجود/Canvas/SVG/View Transitions حل کنیم؛ هر وابستگی سنگین فقط با ADR، import انتخابی، lazy load و اثبات ماندن در بودجه. Fuse.js با API سرور موجود بی‌مورد است. |
| ۴ | localStorage/sessionStorage/IndexedDB (موارد ۲۷، ۳۶، ۶۰، ۹۴، ۱۰۵، ۱۰۷ و درک ذخیره‌ی Tour/پیش‌نویس) | گارد `lint:forbidden` استفاده از Web Storage/IndexedDB را ممنوع می‌کند و تست‌ها آن را enforce می‌کنند | بازطراحی: شناسه‌های عمومی/ترجیحات در **کوکی SameSite=Lax** (همانند theme/discovery)، وضعیت نما در **URL**، داده‌ی کاربر احرازشده در **سرور با TTL/مجوز**، وضعیت گذرا در **حافظه‌ی SPA**. هیچ PII/رمز/کارت/توکن در URL یا cookie غیرضروری. |
| ۵ | خواندن آفلاین و کش PWA (۹۸) | Service Worker فعلی عمداً `/api/*` و داده‌ی کاربر را کش نمی‌کند؛ تست PWA این را گارد می‌کند | فقط «بسته‌ی محتوای عمومی» با اقدام صریح کاربر، نسخه‌بندی و کلید invalidation؛ هرگز صفحه‌ی خصوصی/سبد/اعلان/احراز هویت کش نشود؛ خروج = پاک‌سازی بسته‌ها. نیازمند ADR و تست امنیتی. |
| ۶ | AI و جست‌وجوی معنایی (۲۹، ۷۴، ۷۶، ۷۸، ۱۲۰) | ADR-010 هنوز proposed/معوق است؛ داده‌ی VIN/مشتری/PII ممنوع؛ RAG/embedding هزینه و گیت کیفیت دارد | تا C6 و تأیید گیت‌ها شروع نشود. در صورت شروع: سرور فقط، ارجاع به منبع، «نمی‌دانم» در نبود منبع، سقف هزینه/نرخ، عدم اقدام خودکار، تست Prompt Injection و عدم دسترسی داده‌ی دیگران؛ fallback جست‌وجوی واژگانی موجود. |
| ۷ | 3D/AR/Configurator/Globe/Scroll-3D (۲۱، ۳۱، ۳۴، ۴۵، ۵۳، ۶۸، ۷۰، ۷۱، ۹۹، ۱۱۵) | C5/AR خارج از MVP؛ نیازمند مدل/عکس مجوزدار (ADR-011)، بودجه‌ی GLB ۵–۸MB، تست دستگاه واقعی؛ WebGL هزینه‌ی باتری/دسترس‌پذیری دارد | فقط بعد از C5 و تأیید مدل/مجوز. الگوی اجباری «پوستر اول، دانلود با کلیک، dynamic import، fallback بدون WebGL، متن جایگزین، توقف در reduced-motion/Save-Data». ۳۶۰ واقعی بهتر است قبل از 3D کامل بیاید. |
| ۸ | محتوای Journal/CMS/Timeline/خواندن (۲۲، ۲۳، ۵۲–۵۹، ۷۲، ۷۹، ۸۹، ۹۲، ۹۵، ۹۷، ۱۰۳، ۱۱۸) | مدل `article`/CMS در VELORA وجود ندارد؛ UI بدون دامنه/مجوز/مدل داده به بدهی تبدیل می‌شود | فاز E6/C2: ماژول Content مستقل با revision/انتشار/مجوز/audit؛ ابتدا مدل داده و API، سپس UI. تا آن زمان فقط کامپوننت‌های عمومی (Reading Progress، Timeline، Before/After) به‌صورت قابل‌تست در Storybook ساخته شوند. |
| ۹ | دسترسی‌پذیری/کاهش حرکت در مرحله‌ی آخر و ناقص (WCAG 2.2.2، 2.5.7) | سند خودش ضعف ۱۷ و ۱۸ را می‌پذیرد اما نقشه راه اولیه مراحل ۸ را آخر گذاشته | «گیت هر فاز»: axe صفر serious/critical، کیبورد/فوکوس/لمس/صفحه‌خوان، حالت آرام همیشه در دسترس، توقف حرکت خودکار، جایگزین کشیدن (دکمه بالا/پایین)، تست RTL/LTR و ۲۰۰٪ زوم در هر فاز. |
| ۱۰ | اهداف LCP/INP/CLS بدون بودجه‌ی حجمی و بدون سنجش میدانی | بودجه‌ی واقعی repo سخت‌گیرانه است؛ Lighthouse محلی/CI و RUM وجود ندارد | حفظ بودجه‌ی فعلی به‌عنوان گیت؛ افزودن threshold برای هر مسیر، سنجش web-vitals نمونه‌گیری‌شده بدون PII (E7)، و «حداکثر یک افکت سنگین در هر نما»؛ اعداد ۶۰fps هدف هستند نه ادعا. |
| ۱۱ | تایپوگرافی فارسی: تقسیم حرف‌به‌حرف/Scramble/کشیده | اتصال حروف و نیم‌فاصله را می‌شکند؛ screen reader و CLS آسیب می‌بینند؛ همه‌جا نیم‌فاصله/کشیده مجاز نیست | Word/Line/Mask Reveal؛ نگه‌داشتن متن کامل در DOM با `aria-label` یا متن اصلی؛ ممنوعیت opacity صفر برای محتوای اصلی؛ تأخیر ۴۰–۸۰ms؛ کشیده فقط بین حروف متصل و با احتیاط؛ تست Vazirmatn/ZWNJ/هجا/ارقام؛ نرمال‌ساز مشترک سرور/کلاینت برای ی/ک/اعراب/ارقام/نیم‌فاصله. |
| ۱۲ | تناقض تنظیمات «همه روشن» با presets بعدی و شماره‌گذاری/تکرار | تکرار ۸/۱۰/۳۹، ۱۴/۱۵/۱۶، 27/44، 4/21/34/45 و 1/10/19؛ اتلاف کار و پیچیدگی حالت | کاتالوگ این سند تکرارها را merge/علامت‌گذاری می‌کند. پیش‌فرض «calm» در reduced-motion/Save-Data/SSR؛ presets `calm/balanced/showcase`؛ افکت‌های تزئینی opt-in و قابل خاموش‌شدن با یک دکمه؛ شماره‌گذاری عددی مرجع. |
| ۱۳ | دامنه‌ی «همه نوع وب‌سایت» شامل پورتفولیو/میراث/آموزش | اولویت‌ها را منحرف می‌کند؛ مثلاً Globe/Timeline میراثی/تور روایی برای VELORA ارزش پایین دارد | برش به سفر خرید/فروش خودرو: کشف، مقایسه، بازرسی/گذرنامه، اعتماد، قیمت/هزینه مالکیت، ذخیره/اعلان، admin/CRM. موارد عمومی فقط اگر به این سفر کمک کنند یا کامپوننت پایه‌ی قابل‌استفاده باشند. |
| ۱۴ | مدل بک‌اند مقاله‌محور (`article`، `content_revision`) و عدم تطابق با دامنه‌ی خودرو | جداول/ماژول موازی با Catalog/Commerce/Inventory/Identity می‌سازد | الگوها (outbox/idempotency/audit/version) را حفظ و به ماژول موجود نگاشت کنیم؛ جدول content فقط در ماژول Content جدید (C2)؛ وسایل نقلیه/آگهی/سفارش در ماژول‌های فعلی می‌مانند. |
| ۱۵ | تکرار راهکارهای امنیتی سند (Redis rate limit، Nest Guards، CSRF) | VELORA از قبل ASP.NET authorization، FluentValidation، rate limiting، idempotency، antiforgery، CSP/security headers، host allowlist، audit hash-chain و startup guard دارد | چیزی دوباره ساخته نشود؛ شکاف‌ها: feature flags سمت سرور، consent/retention تحلیل‌ها، SSE auth، تست IDOR/DAST روی staging، آزمون آپلود مخرب و صریح EXIF-strip. |
| ۱۶ | Observability سند (Pino/OTel) در برابر واقعیت Serilog/OTel/health/alerts | ادعای پایش بدون تأیید firing/scrape در محیط | حفظ Serilog JSON/correlation + OTel + `/health/live`/`ready` + متریک‌های outbox/email؛ تکمیل داشبورد/SLO/تست firing در محیط staging؛ Docker/Prometheus/Alertmanager فعلاً تأییدنشده است. |
| ۱۷ | Media pipeline سند (sharp/AVIF/blur/tiles/BullMQ) | VELORA SkiaSharp WebP (حداکثر عرض ۱۹۲۰، کیفیت ۸۲) + quarantine/ClamAV + Local/S3 دارد؛ presigned/background/variants/AVIF/tiles ندارد | حفظ fail-fast و guard تولیدی S3؛ افزودن presigned اختیاری، صف پردازش با Outbox/Hangfire (نه BullMQ)، حذف EXIF با تست، واریانت‌های thumb/card/hero، blurhash/رنگ غالب، AVIF فقط با اندازه‌گیری؛ فایل تا پاک‌سازی عمومی نشود. |
| ۱۸ | Undo سراسری بدون مدل soft-delete/قابلیت برگشت در دامنه | وعده‌ی برگشت برای سفارش/پرداخت/رزرو خطرناک و نادرست است | Undo فقط برای اقدام‌های امن و برگشت‌پذیر (compare/favorites/saved search/dismiss/draft)؛ اقدام‌های مالی با state machine/Idempotency/Saga و بدون Undo مبهم؛ toast با زمان کافی و دسترسی کیبورد. |
| ۱۹ | ImageResponse/OG، Speculation Rules و View Transition سند | تولید تصویر OG در Next نیست؛ View Transitions فعلی manual + preload + reduced-motion fallback است؛ prefetch فعلی فقط chunk مسیر است | OG پویا در صورت نیاز با endpoint .NET، فونت فارسی RTL، محدودیت طول، کش و بدون PII؛ View Transitions موجود را برای shared-element/theme sunrise گسترش دهیم؛ prefetch فقط chunk عمومی/بدون اثر جانبی و با احترام Save-Data. |
| ۲۰ | آستانه‌ی عمومی «p95<300ms و خطا<1%» برای هر بار | بدون تعریف بار/داده/محیط قابل اتکا نیست؛ CI/perf-smoke دستی است | سناریوی k6 با endpointهای واقعی (کاتالوگ/جست‌وجو/جزئیات/آگهی/auth)، داده‌ی seed، محیط آزمایشی، threshold کالیبره‌شده و گزارش artifact؛ فقط پس از اجرا ادعا شود. |
| ۲۱ | «تحلیل توجه» و engagement بدون consent/retention مشخص | VELORA اکنون رویداد ناشناس `eventType/vehicleId/resultCount` می‌فرستد (بدون PII/متن جست‌وجو) اما سند سیاست نگهداری/رضایت/تجمیع را روشن نکرده | افزودن سیاست retention/TTL، تجمیع با حداقل k، حذف متن/شناسه‌ی شخصی، شفافیت/opt-out در صورت نیاز حقوقی، دسترسی گزارش فقط staff؛ رویدادهای حساس جدید بدون ADR اضافه نشوند. |
| ۲۲ | دیدگاه «کتابخانه‌ی مستقل در monorepo/Playground» | VELORA یک اپلیکیشن با Storybook و کامپوننت‌های feature-based است؛ monorepo جدید وابستگی و هزینه‌ی انتشار می‌آورد | الگوی «کتابخانه‌ی درون‌اپ»: پوشه‌های مشترک در همان `src/Clients/web/src` + Storybook + مستندات؛ فقط در صورت نیاز واقعی به اشتراک چند اپ، استخراج package با ADR انجام شود. |

---

## ۴. اصول ارتقا و معماری هدف سازگار با VELORA

### ۴.۱ نقشه‌ی نگاشت: از سند مبدأ به VELORA

| موضوع سند مبدأ | معادل واقعی VELORA | تصمیم |
|---|---|---|
| Next.js App Router/RSC | Vite 7 + React 19 + React Router 7 + prerender/SSG (`build:ssg`) | حفظ؛ SPA سریع + HTML پیش‌رندر دوزبانه |
| Tailwind/shadcn/Radix | CSS توکنی در `styles.css` + کامپوننت‌های `components/ui` + Stylelint no-raw-colors | حفظ؛ طراحی با توکن و `color-mix`، بدون کلاس‌های utility انبوه |
| next-intl | `i18n/messages.ts` + `I18nProvider` + `LocalizedLink` + `/en` | حفظ؛ افزودن کلید فقط در messages و تست parity |
| next/image | `media/media.ts` و `<img>` با ابعاد/`srcSet`/lazy | حفظ؛ تکمیل واریانت‌ها/placeholder در Media pipeline |
| Motion/GSAP | CSS transition/keyframes + `navigation/viewTransition.ts` | CSS-first؛ هر کتابخانه‌ی انیمیشن فقط با ADR و بودجه |
| Three.js/R3F | فعلاً `Viewer360` عکسی و `VehicleGalleryPro` | فاز E8/C5؛ پوسته‌ی poster + dynamic import الزامی |
| Fuse/Meilisearch | PostgreSQL FTS + pg_trgm + `SearchTextNormalizer` + API | حفظ؛ semantic/hybrid فقط C6 با ارزیابی |
| ECharts/Recharts | `Sparkline`/`KpiCard`/`DataGrid` + SVG/CSS | ابتدا سبک و دسترس‌پذیر؛ کتابخانه‌ی نمودار فقط در صورت نیاز واقعی |
| Prisma/NestJS/BullMQ | EF Core + ماژول‌های .NET + Outbox/Hangfire + PostgreSQL | حفظ؛ هیچ صف موازی Redis/BullMQ بدون ADR |
| Pino/OTel پیشنهادی | Serilog JSON + OpenTelemetry + health + متریک/هشدار | حفظ و تکمیل؛ Prometheus/Alertmanager در staging تأیید شود |
| sharp/BullMQ media | SkiaSharp/ClamAV/S3/Local + outbox | حفظ؛ گسترش با Hangfire/outbox و تست‌های امنیتی |
| localStorage/IndexedDB | کوکی/URL/سرور/حافظه (lint ممنوعیت Web Storage) | بازطراحی کامل؛ هیچ استثنایی بدون ADR امنیتی |

### ۴.۲ معماری فرانت‌اند پیشنهادی (افزایشی، نه بازنویسی)

```text
src/Clients/web/src/
  experience/                  # جدید: presets, tier, calm mode, motion tokens, effect registry
    experienceConfig.ts        # calm | balanced | showcase + safe defaults
    experienceStore.ts         # cookie-backed user choice (no Web Storage)
    usePerformanceTier.ts      # static | low | medium | high + hysteresis
    effectRegistry.ts          # اولویت و «حداکثر یک افکت سنگین در دید»
  components/experience/       # جدید: Reveal, Stagger, MotionSafe, ToastHost, EmptyState...
  navigation/                  # موجود: viewTransition, preloadRoute + focus/scroll helpers
  discovery/                   # موجود: compare/favorites/recent/saved + URL sync
  notifications/               # موجود: inbox hooks + SSE adapter بعدی
  media/                       # موجود: responsive helpers + blur/accent بعدی
  theme/                       # موجود: 35 themes, cookies, contrast, pre-paint
  i18n/                        # موجود: messages fa/en + Intl helpers
  pwa/                         # موجود: SW امن؛ فقط افزودن بسته‌ی محتوای عمومی بعد از ADR
```

- **پوشه‌ها feature-based بمانند** (مثل `discovery`، `theme`، `notifications`)؛ ساختار `app/` یا `visual/three/...` سند کپی نشود.
- **بدون Context سنگین برای هر حرکت:** state سطح تجربه در یک store سبک + `useSyncExternalStore` (الگوی موجود `themeStore`/`discoveryStore`).
- **حرکت‌ها با CSS و View Transitions**؛ فقط Canvas برای ذرات/نمودارهای واقعاً سنگین؛ هیچ re-render React در `pointermove`.
- **پیش‌بارگذاری چانک** از `preloadRoute` موجود؛ prefetch فقط برای مسیرهای عمومی و بدون side effect.
- **کیفیت:** Storybook + axe + Playwright quality + visual regression + بودجه‌ی حجم + تست‌های RTL/LTR و reduced-motion برای هر کامپوننت جدید.

### ۴.۳ پیکربندی مرکزی تجربه (پیش‌فرض امن)

```ts
export type ExperienceTier = 'static' | 'low' | 'medium' | 'high';
export type ExperiencePreset = 'calm' | 'balanced' | 'showcase';

export const experiencePresets = {
  calm:     { particles: false, parallax: false, tilt: false, three: 'poster', ambient: false },
  balanced: { particles: true,  parallax: false, tilt: false, three: 'poster', ambient: true  },
  showcase: { particles: true,  parallax: true,  tilt: true,  three: 'live',   ambient: true  }
} as const;

// ورودی تشخیص: SSR=static؛ prefers-reduced-motion=static/calm؛ Save-Data=low/calm؛
// انتخاب صریح کاربر مقدم است. مقدار در useEffect/لایه‌ی store خوانده شود تا hydration mismatch نباشد.
```

- **پیش‌فرض:** `calm` برای SSR، `prefers-reduced-motion: reduce`، `Save-Data` و دستگاه‌های ناشناس؛ `balanced` فقط پس از ارزیابی سمت کلاینت؛ `showcase` انتخابی.
- **هیچ‌گاه همه‌ی افکت‌ها هم‌زمان:** `effectRegistry` حداکثر یک افکت سنگین در viewport فعال نگه می‌دارد؛ در تب پنهان یا خارج از view، `IntersectionObserver`/`visibilitychange` آن را متوقف می‌کند.
- **حالت آرام سراسری:** یک کنترل همیشه‌دردسترس (Header/PreferencePanel) که همه‌ی حرکت‌های بی‌پایان، ویدئوها، پارالاکس و ذرات را متوقف می‌کند و در کوکی ذخیره می‌شود؛ `prefers-reduced-motion` نیز خودکار همان حالت را فعال می‌کند. این نیاز WCAG 2.2.2 را پوشش می‌دهد.
- **سطح کیفیت با هیسترزیس:** کاهش تدریجی بر اساس FPS نمونه‌گیری‌شده (نه فقط User-Agent)، با حداقل زمان پایداری تا نوسان نکند؛ WebGL/SAVE-Data فقط سیگنال کمکی هستند.

### ۴.۴ بک‌اند و قراردادهای سازگار

- **دامنه‌ها:** Catalog (خودرو/برند/مدیا/انتشار/جست‌وجو)، Commerce، Inventory، Identity؛ ماژول جدید **Content** فقط در E6/C2 برای مقاله/راهنما/نسخه‌ها. مدل مقاله‌ی سند در Catalog ادغام نشود.
- **پیام‌رسانی:** Outbox مرکزی موجود (`infra.outbox_messages`، lease، `FOR UPDATE SKIP LOCKED`، inbox، DLQ) + Hangfire recurring `outbox-dispatcher` با cron UTC `* * * * *`، queue `outbox`، `WorkerCount=1`، `MaxBatchesPerPass=100`، `[AutomaticRetry(Attempts = 3)]`، بدون dashboard، storage روی PostgreSQL. وابستگی جدید صف اضافه نشود.
- **Realtime:** SSE فقط با احراز هویت per-user، heartbeat، `Last-Event-ID`/reconnect و بازخوانی وضعیت فعلی؛ اگر چند instance شد، fan-out از Outbox/PG LISTEN یا Redis (در صورت وجود) با ADR. WebSocket/Yjs برای همکاری سند فعلاً لازم نیست.
- **همروندی:** استانداردسازی `xmin`/version + `If-Match`/ETag + پاسخ 409 با RFC 9457 + تست دو نوشتن هم‌زمان؛ Listing price concurrency و Brand `xmin` موجود است، اما خودرو/محتوای admin باید یکدست شود.
- **رسانه:** حفظ Local `/media/processed/...` برای توسعه و S3 fail-fast/guard برای production؛ افزودن presigned upload کوتاه‌عمر (اختیاری)، پردازش پس‌زمینه با outbox/Hangfire، حذف EXIF با تست، واریانت‌های responsive و blurhash/رنگ غالب؛ فایل تا تأیید ClamAV/اعتبارسنجی عمومی نشود.
- **امنیت:** Authorization در سرور/use case، rate limit، CSRF/antiforgery، HttpOnly cookie، CSP، idempotency، audit hash-chain، StartupConfigurationGuard، ممنوعیت secret در repo/log/state؛ تست IDOR/403/409/آپلود مخرب در هر فاز.
- **قرارداد API:** OpenAPI نسخه‌دار + SDK تولیدی + MSW + Problem Details + `Idempotency-Key` + `ETag` + `Accept-Language` + `X-Correlation-Id`؛ هر endpoint جدید تست قرارداد/OpenAPI داشته باشد.
- **حریم خصوصی:** هیچ PII/VIN/متن جست‌وجو/ایمیل در URL، لاگ، engagement یا پاسخ عمومی؛ تحلیل‌ها با consent/retention/تجمیع؛ AI فقط با گیت ADR-010 و بدون داده‌ی مشتری.

### ۴.۵ مرزهای سخت و غیرقابل‌مذاکره

1. ممنوعیت `localStorage|sessionStorage|indexedDB` و `innerHTML` خام در کد وب (گاردهای موجود حفظ شوند).
2. بودجه‌ی فعلی JS/CSS/بزرگ‌ترین asset کاهش داده نشود؛ هر افزایش نیازمند ADR و جبران/تأیید.
3. Service Worker هرگز `/api/*` یا داده‌ی کاربر را کش نکند.
4. در تولید، Startup Configuration Guard و fail-fast بودن S3/media و key ring/Data Protection حفظ شود؛ هیچ secret در Terraform state/tfvars/لاگ نرود.
5. آستانه‌های Lighthouse/coverage/quality پایین آورده نشوند.
6. هیچ قابلیت AI/3D/AR/Marketplace/PSP/Legal/KPI بدون gate و تأیید صریح آغاز نشود.

---

## ۵. کاتالوگ کامل ۱۲۷ قابلیت با اولویت، وضعیت و ارتقای سازگار با VELORA

> راهنمای خواندن: «اولویت»، «هزینه» و «فاز» پیشنهادی برای VELORA هستند. «وضعیت فعلی» بر مبنای repo در `5af7cbd` است و ممکن است شامل کد/تست قبلی باشد؛ در این دور تست محصول اجرا نشده است. تکراری‌ها/هم‌پوشان‌ها با «ادغام» مشخص شده‌اند.

### ۵.۱ قابلیت‌های ۱ تا ۲۰ — بصری، حرکت و تعامل پایه

| # | قابلیت | مفهوم و ارتقای سازگار با VELORA | اولویت | هزینه | فاز | وضعیت فعلی |
|---|---|---|---|---|---|---|
| ۱ | Floating Particles & Golden Dust | یک موتور Canvas (`ParticleField`) با presetهای goldenDust/lights/connected؛ `aria-hidden`، `pointer-events:none`، توقف در تب پنهان/خارج از دید، سقف DPR ۱.۵، بدون ساخت React برای هر ذره، فقط Hero/یک بخش شاخص. پیش‌فرض خاموش؛ در reduced-motion/Save-Data/calm خاموش. | P2 | متوسط | E5 | نیست |
| ۲ | Kinetic Typography | Reveal کلمه/خط/ماسک با حفظ متن کامل در DOM؛ **ممنوعیت تقسیم حرف‌به‌حرف/Scramble برای فارسی** (اتصال حروف و نیم‌فاصله)؛ تأخیر ۴۰–۸۰ms، اجرای یک‌باره در دید، CLS صفر؛ ادغام با ۴۶/۴۷/۸۹ در یک لایه‌ی نوع‌نگاری. در reduced-motion فوری. | P1 | کم | E2 | نیست |
| ۳ | 3D Tilt Cards | CSS perspective + نوشتن موقعیت در CSS variables (بدون re-render React)؛ زاویه ۶–۱۰ درجه، فقط `(hover:hover) and (pointer:fine)`، فوکوس کیبورد با حالت برجسته‌ی مشابه، خاموش در لمس/reduced-motion/Save-Data. | P3 | کم | E5 | نیست |
| ۴ | Parallax Scrolling | سند مبدأ P2 دارد؛ برای VELORA P3: فقط Hero/بنر خاص با CSS scroll-driven و جایگزین ثابت؛ پرهیز از `background-attachment:fixed` و اسکرول‌جکینگ؛ خاموش در موبایل ضعیف/reduced-motion. هسته‌ی مشترک با ۴۵. | P3 | متوسط | E5 | نیست |
| ۵ | Horizontal Scroll | برای کاروسل‌های کوتاه (مثلاً برندها/پیشنهادها) با `scroll-snap` بومی، دکمه‌ی قبلی/بعدی و پشتیبانی RTL/LTR؛ محتوا بدون JS کامل دیده شود. مسیر سینمایی طولانی برای مارکت‌پلیس خودرو ارزش کافی ندارد. | P3 | متوسط | E5 | نیست |
| ۶ | Smooth Section Transitions | تعریف motion tokens (مدت/ایزینگ؛ `--ease-out`/`--ease-spring` موجود است) + `Reveal`/`Stagger` با محتوای همیشه قابل‌دسترس (بدون opacity صفر برای تیتر اصلی)؛ انتقال فوری در reduced-motion؛ بدون افکت در همه‌ی عناصر. | P1 | کم | E2 | جزئی |
| ۷ | Mega Menu | فقط اگر کاتالوگ/برندها توجیه کرد: داده از API/config، دکمه‌ی `aria-expanded`، پنل لینک، Escape/کلیک بیرون، آکاردئون موبایل، تصاویر lazy؛ **از `role=menu` برای ناوبری سایت استفاده نشود**. فعلاً ناوبری ساده‌ی Header کافی است. | P2 | متوسط | E3 | نیست |
| ۸ | Command Palette | `SiteCommandPalette` موجود است (Ctrl/Cmd+K، دیالوگ دسترس‌پذیر، مسیرهای واقعی، عدم نمایش admin بدون نقش). ارتقا: ادغام با ۳۹، افزودن جست‌وجوی محصول/محتوا از API سرور (نه Fuse محلی)، فرمان‌های مجاز (تم/زبان/تنظیمات)، اخیرها در کوکی، بازگشت فوکوس، بررسی مجوز در سرور؛ جست‌وجوی فارسی با ی/ک عربی. | P1 | متوسط | E3 | موجود |
| ۹ | Skeleton & Shimmer Loading | اسکلت/شیمر پایه و `aria-busy` در کارت‌ها موجود است؛ تکمیل: Skeleton متناسب هر نوع محتوا (جدول/نمودار/فرم/گالری)، Blur placeholder با رنگ غالب/رسانه، تأخیر کوتاه برای جلوگیری از فلش، خاموشی shimmer در reduced-motion، CLS صفر. | P1 | کم | E2 | جزئی |
| ۱۰ | Smart Search | هسته‌ی جست‌وجوی فعلی قوی است: PostgreSQL FTS + pg_trgm + نرمال‌ساز فارسی/عربی/نیم‌فاصله/ارقام + پیشنهاددهنده‌ی خودکار + facets (بدنه/سوخت) + فیلتر/مرتب‌سازی + اخیر/ذخیره‌شده در کوکی + abort/debounce. تکمیل P0: حالت بدون نتیجه‌ی مفید (اصلاح املا/شل‌کردن فیلتر/نزدیک‌ها)، URL کامل جست‌وجو، اعلام تعداد به screen reader، ثبت ناشناس بی‌نتیجه بدون متن پرس‌وجو، ارزیابی مجموعه‌ی فارسی؛ semantic/visual/voice در ۱۲۰/آینده. | P0 | زیاد | E3 | جزئی |
| ۱۱ | Animated Data Visualization | `KpiCard`/`Sparkline`/`DataGrid` و جدول‌های admin موجود‌اند؛ ابتدا نمودار SVG/CSS دسترس‌پذیر با جدول جایگزین و رنگ غیرتنها؛ اگر کتابخانه لازم شد (ECharts/Recharts) فقط lazy + ADR + import انتخابی. داده‌ی زنده بعداً با polling/SSE؛ انیمیشن اعداد/نمودار در reduced-motion متوقف. | P2 | متوسط | E4 | جزئی |
| ۱۲ | Dynamic Localization | دوزبانه fa/en با مسیر `/en`، `lang/dir` پیش از رنگ‌آمیزی، RTL/LTR، Logical Properties، SEO/hreflang و Intl؛ پول فقط نمایش تقریبی با `CurrencySwitcher` بدون ادعای نرخ/تسویه. تکمیل: تست parity پیام‌ها، تقویم/ارقام/منطقه‌ی زمانی در همه‌ی نمایش‌ها، بازبینی رشته‌های hardcoded (lint موجود). next-intl لازم نیست. | P0 | متوسط | E1 | موجود |
| ۱۳ | Animated Counters | شمارنده فقط با داده‌ی واقعی، rAF یک‌باره در دید، `Intl.NumberFormat`، مقدار نهایی در DOM برای screen reader، `tabular-nums`، خاموش/فوری در reduced-motion؛ استفاده در KPI/آمار Hero نه اعداد تزئینی. | P2 | کم | E4 | نیست |
| ۱۴ | Button Micro-interactions | `GlowButton`/دکمه‌های پایه هستند؛ تکمیل با state machine مشترک `idle/loading/success/error`، جلوگیری از ارسال دوباره، موفقیت فقط پس از پاسخ واقعی سرور، اعلام وضعیت با متن/`aria-live` نه رنگ تنها، `focus-visible`؛ ripple/magnetic پیش‌فرض نیست. ادغام با ۱۵/۱۶ در هوک اشاره‌گر. | P1 | کم | E2 | جزئی |
| ۱۵ | Magnetic Cursor | فقط دسکتاپ با pointer دقیق؛ نشانگر سیستم هرگز حذف نشود؛ هیچ قابلیتی فقط با نشانگر کار نکند؛ لایه‌ی دنباله با transform، خاموش در لمس/reduced-motion. ارزش محصولی پایین؛ پیشنهاد Skip تا نیاز برند. | P3 | متوسط | E5 | نیست |
| ۱۶ | Magnetic Buttons | هوک مشترک با ۳/۱۵؛ جابه‌جایی حداکثر ۶–۱۰px فقط CTA اصلی، ناحیه‌ی کلیک ثابت، بازگشت spring، خاموش در reduced-motion؛ نباید کلیک لبه را خراب کند. | P3 | کم | E5 | نیست |
| ۱۷ | Interactive Image Reveal | `VehicleGalleryPro` (کیبورد/لایت‌باکس/زوم) و رسانه‌ی responsive پایه موجود است؛ تکمیل: reveal با clip-path/mask، before/after (۲۵)، placeholder/ابعاد ثابت، `alt` معنادار یا خالی تزئینی، تصویر LCP بدون lazy، CLS صفر؛ در reduced-motion فقط نمایش ساده. | P1 | کم | E2 | جزئی |
| ۱۸ | Glassmorphism & Liquid Glass | `finish` (matte/glass/chrome)، `GlassPanel`، زاویه/هاله/کنتراست و ThemeStudio موجود‌اند. محدودسازی: سطح شیشه فقط برای Nav/Modal/کارت منتخب، توکن blur، جایگزین مات با `@supports`، کنتراست ≥۴.۵:۱ روی روشن‌ترین پس‌زمینه، احترام به `prefers-reduced-transparency` و خاموشی در calm/low. | P2 | کم | E1 | جزئی |
| ۱۹ | Interactive Background Engine | موتور presetمحور با حداکثر یک پس‌زمینه در هر صفحه و فقط سه preset اول (Aurora/Golden Luxury/Minimal Glow)؛ هر preset lazy import، دکمه‌ی توقف/calm، آزادسازی canvas، DPR capped، بدون CSS/JS دلخواه از CMS (allowlist schema). ادغام با موتور ذرات ۱؛ سه‌بعدی/Globe در آن نیست. | P2 | زیاد | E5 | نیست |
| ۲۰ | Page Transitions & Shared Element Motion | `navigateWithViewTransition` + `preloadRoute` + fallback بدون API و reduced-motion موجود و تست‌شده است. تکمیل: `view-transition-name` یکتا برای تصویر کارت→جزئیات، مدیریت فوکوس/عنوان صفحه، درست‌بودن Back/اسکرول، عدم اجرا برای دانلود/لینک خارجی/کلیدهای اصلاح‌کننده؛ تست مسیرهای اصلی. | P1 | متوسط | E2 | جزئی |

### ۵.۲ قابلیت‌های ۲۱ تا ۴۵ — 3D/AR، محتوای تعاملی و پایه‌ی تجربه

| # | قابلیت | مفهوم و ارتقای سازگار با VELORA | اولویت | هزینه | فاز | وضعیت فعلی |
|---|---|---|---|---|---|---|
| ۲۱ | 3D Product Viewer | نمایش سه‌بعدی خودرو؛ عمداً در C5/E8 است: نیازمند مدل مجوزدار (ADR-011)، GLB سبک ۵–۸MB با Draco/Meshopt/KTX2، پوستر و fallback؛ ابتدا ۳۶۰ واقعی/گالری بهتر. دانلود فقط با کلیک، حداقل ۲ مدل Hero، تست دستگاه واقعی و بودجه. | P3 | زیاد | E8 | تعویق |
| ۲۲ | Reading Progress | نشانگر پیشرفت مطالعه برای مقاله/راهنمای محتوا؛ اکنون صفحه‌ی مقاله وجود ندارد. با ماژول Content/E6: بدون layout shift، `aria-hidden` یا معنای متنی، به‌روزرسانی throttle/rAF، در reduced-motion ساده و قابل چاپ. | P2 | کم | E6 | نیست |
| ۲۳ | Interactive Timeline | خط زمان تعاملی؛ `OrderTimeline` برای سفارش موجود است. تعمیم به تاریخچه‌ی خودرو/بازرسی/نسخه‌ها با کیبورد و لیست جایگزین، فقط پس از داده/مجوز؛ سفارش فعلی حفظ و تست شود. | P2 | متوسط | E4/E6 | جزئی |
| ۲۴ | Interactive Map | نقشه‌ی نمایشگاه/فروشنده/موقعیت تقریبی؛ نیازمند منبع نقشه/مجوز، clustering، نمایش تقریبی برای حریم مکانی و جایگزین لیست/لینک مسیر. کتابخانه‌ی نقشه فقط با ADR، lazy و بودجه؛ بدون ارسال موقعیت کاربر به شخص ثالث تا تصمیم Legal. | P2 | زیاد | E4 | نیست |
| ۲۵ | Before/After Slider | اسلایدر مقایسه‌ی تصویر (قبل/بعد بازرسی/مرمت)؛ با کیبورد (Arrow/Home/End) و ورودی عددی، RTL-aware، `clip-path`، تصاویر هم‌ابعاد، lazy جز تصویر اصلی و fallback بدون JS. مفید برای گزارش بازرسی/مدیا، نه تزئین صرف. | P2 | کم | E2 | نیست |
| ۲۶ | Smart Toast/Notification | Toast/اعلان هوشمند + Undo امن؛ صندوق اعلان سرور و `aria-live`های موضعی موجود است اما Toast سراسری یافت نشد. طراحی: صف پیام، نقش status/alert، توقف تایمر در hover/focus، مدت کافی (WCAG 2.2.2)، دکمه‌ی بستن و بدون موفقیت ساختگی؛ اقدام‌های مالی/سفارش Undo ندارند. | P1 | کم | E2 | جزئی |
| ۲۷ | Tooltip & Onboarding | Tooltip دسترس‌پذیر و آنبوردینگ ساخت‌یافته؛ راهنمای متنی برند پراکنده است اما تور تعاملی نیست. ادغام با ۴۴/۹۵: trigger/focus، Escape/کلیک بیرون، تور ۳–۵ گام قابل skip/replay، ذخیره در کوکی/سرور و بدون مودال اجباری در هر ورود. | P2 | متوسط | E3 | نیست |
| ۲۸ | Advanced Forms | فرم پیشرفته: چندمرحله‌ای، اعتبارسنجی هم‌راستا با FluentValidation، خلاصه‌ی خطا و انتقال focus به اولین خطا، ذخیره‌ی پیش‌نویس (سرور/حافظه/کوکی غیرحساس)، جلوگیری از ارسال دوباره و آپلود امن. `StepProgress`/`StepUpDialog` موجود است؛ RHF/Zod نصب نیست و لازم هم نیست. | P1 | متوسط | E2 | جزئی |
| ۲۹ | AI Assistant | دستیار AI؛ تعویق ADR-010/C6: فقط سرور، RAG با ارجاع منبع، «نمی‌دانم»، عدم اقدام خودکار، سقف هزینه/نرخ، دفاع در برابر Prompt Injection/IDOR و ممنوعیت ورود VIN/PII/داده‌ی مشتری؛ fallback جست‌وجوی واژگانی. بدون گیت آغاز نشود. | P3 | زیاد | E8 | تعویق |
| ۳۰ | Performance-Aware Adaptive UI | UI تطبیقی/آگاه از عملکرد؛ `prefers-reduced-motion`/کنتراست و کنترل نور/تم موجود است اما سطح کیفیت پویا (static/low/medium/high) و هیسترزیس نیست. تشخیص Save-Data/WebGL/DPR/باطری، حداکثر یک افکت سنگین در viewport، توقف در تب پنهان و مقدم‌بودن انتخاب کاربر؛ تست با CPU/Network throttling. | P1 | متوسط | E1 | جزئی |
| ۳۱ | 3D Globe | کره‌ی سه‌بعدی؛ برای مارکت‌پلیس خودرو ارزش پایین و هزینه‌ی WebGL بالا دارد. فقط اگر نقشه‌ی نمایشگاه جهانی/برند واقعاً لازم شد، با Canvas/SVG سبک یا poster، fallback لیست و lazy. | P3 | زیاد | E8 | نامنطبق |
| ۳۲ | Sound-Reactive Effects | واکنش بصری به صدا؛ برای خرید خودرو ضروری نیست و میکروفون/حریم خصوصی/باتری/حرکت و WCAG را درگیر می‌کند. اگر جایی (مثلاً ویدئوی موتور) استفاده شد فقط پس از کلیک صریح، بدون ضبط/ارسال صدا، با متن/زیرنویس، خاموش در calm و بدون پخش خودکار. | P3 | متوسط | E5 | نامنطبق |
| ۳۳ | Live Theme Customization | شخصی‌سازی زنده‌ی تم؛ `ThemeStudio`/`ColorStudio`/`BrandPlayground` و ۳۵ تم با کنتراست AA و cookie/pre-paint موجود است. تکمیل: پیش‌تنظیم‌های قابل اشتراک، اعتبارسنجی کنتراست، پیش‌نمایش بدون flash و بازنشانی آسان؛ رنگ خارج از توکن بدون گارد پذیرفته نشود. | P1 | کم | E1 | موجود |
| ۳۴ | Product Configurator | پیکربندی خودرو (تریم/رنگ/آپشن/قیمت)؛ نیازمند مدل داده/قواعد قیمت/موجودی و مجوز رسانه است و 3D پیش‌نیاز نیست. فاز C5/E8: ابتدا انتخاب‌گر آپشن مبتنی بر داده‌ی واقعی با خلاصه‌ی قیمت و ذخیره/اشتراک سبد، سپس 3D اختیاری. | P3 | زیاد | E8 | تعویق |
| ۳۵ | Interactive Network Graph | گراف شبکه‌ی تعاملی (خودروهای مرتبط/برند/مالکیت)؛ به‌جای کتابخانه‌ی سنگین، SVG/Canvas با حداکثر حدود ۳۰ گره، zoom/pan بدون گرفتن اسکرول، کیبورد و جدول جایگزین. فعلاً «مقایسه‌ی منظومه‌ای» (I-04) اولویت بیشتری دارد. | P2 | متوسط | E4 | نیست |
| ۳۶ | Drag & Drop Workspace | فضای کاری Drag&Drop (ترتیب کالکشن/مقایسه/ویجت‌ها)؛ هرگز تنها راه تعامل نباشد (WCAG 2.5.7): دکمه‌ی بالا/پایین و کیبورد، اعلام تغییر با `aria-live`، ذخیره‌ی ترتیب در سرور/کوکی. ابتدا در admin/کالکشن اگر نیاز واقعی بود. | P2 | متوسط | E3 | نیست |
| ۳۷ | Personalized Dashboard | داشبورد شخصی‌سازی‌شده؛ `GaragePage` (علاقه‌مندی/اخیر/جست‌وجوی ذخیره/کالکشن) و KPIهای admin/فروش موجود است، اما ویجت‌های قابل‌چینش شخصی نیست. ویجت‌های نقش‌محور (مقایسه‌های در جریان، قیمت‌های تحت نظر، کارهای admin) با ترتیب ذخیره‌شده و حداقل داده‌ی شخصی. | P2 | متوسط | E4 | جزئی |
| ۳۸ | Split View / Multi-Pane | نمای تقسیم/چندپنلی؛ مقایسه‌ی جدولی و چیدمان admin موجود است اما split-pane قابل تغییر نیست. برای مقایسه‌ی دو خودرو یا admin (صف/جزئیات) با divider قابل‌تنظیم با کیبورد، جمع‌شدن در موبایل، حفظ در URL/کوکی و مدیریت focus. | P2 | متوسط | E4 | جزئی |
| ۳۹ | Spotlight Navigation | Spotlight Navigation؛ با ۸ ادغام شود: Command Palette فعلی مسیرمحور است؛ افزودن جست‌وجوی محتوای مجاز، میان‌برهای زمینه‌ای، اخیرها در کوکی و برچسب دسته، بدون لود داده‌ی حساس و با بررسی نقش در سرور. `role=dialog` + combobox/listbox استاندارد. | P1 | متوسط | E3 | جزئی |
| ۴۰ | Immersive Media Viewer | نمایشگر رسانه‌ی غوطه‌ور (گالری/ویدئو/۳۶۰)؛ `VehicleGalleryPro`/لایت‌باکس فعلی موجود است. تکمیل: ویدئوی کنترل‌شده بدون پخش خودکار، ۳۶۰، focus trap/بازگشت، کیبورد، زیرنویس/متن، پیش‌بارگذاری محدود، reduced-motion و خروج به تمام‌صفحه. | P2 | متوسط | E2/E5 | جزئی |
| ۴۱ | Activity Feed | Activity Feed؛ صندوق اعلان و audit موجود است اما فید زمانی عمومی/شخصی نیست. فید شخصی (تغییر قیمت/وضعیت آگهی/پاسخ) از Outbox/رویدادها با صفحه‌بندی، مجوز مالک، خواندن/علامت‌گذاری و ایمیل اختیاری؛ فید عمومی بازار بدون PII. | P2 | متوسط | E4 | جزئی |
| ۴۲ | Gamification | گیمیفیکیشن (امتیاز/نشان/مأموریت) با سفر خرید خودروی گران‌قیمت هم‌خوانی کلی ندارد و خطر dark pattern دارد. جایگزین ارزش‌محور: نشان‌های واقعی و قابل‌توضیح (کامل‌بودن آگهی، بازرسی تأییدشده) فقط در admin/فروشنده و بدون رقابت‌بازی‌سازی. | P3 | متوسط | E8 | نامنطبق |
| ۴۳ | Real-Time Collaboration | همکاری بلادرنگ (ویرایش هم‌زمان/حضور)؛ برای CMS/CRM آینده و تنها با احراز هویت، مجوز، concurrency، audit و presence بدون PII؛ زیرساخت SSE/WebSocket فعلاً نیست. ابتدا SSE اعلان (۱۱۲) و قفل خوش‌بینانه (۱۲۱). | P3 | زیاد | E8 | نیست |
| ۴۴ | Adaptive Onboarding | آنبوردینگ تطبیقی بر اساس نقش/رفتار (خریدار/فروشنده/admin) با گام‌های کوتاه، skip/replay، ذخیره در کوکی/سرور و تطبیق با قابلیت‌های واقعی؛ ادغام با ۲۷/۹۵. فعلاً نیست. | P2 | متوسط | E3 | نیست |
| ۴۵ | Scroll-Driven 3D Storytelling | روایت ۳D اسکرول‌محور (برند/مقاله/خودرو)؛ نیازمند مدل/ویدئوی مجوزدار، بودجه‌ی سنگین GPU و fallback. فعلاً معادل ۲D/تصویری با `scroll-snap` و پوستر در E6؛ ۳D فقط C5/E8 با کنترل حرکت/توقف. | P3 | زیاد | E8 | تعویق |

### ۵.۳ قابلیت‌های ۴۶ تا ۹۹ — لایه‌ی تجربه، هویت بصری و قابلیت‌های تعاملی

| # | قابلیت | مفهوم و ارتقای سازگار با VELORA | اولویت | هزینه | فاز | وضعیت فعلی |
|---|---|---|---|---|---|---|
| ۴۶ | Live Stretch Typography | کشیده‌ی زنده‌ی تایپوگرافی (variable font)؛ وابسته به فونت متغیر فارسی مجوزدار و پرهیز از بازچینش/لرزش. فقط تیتر تزئینی، حداکثر یک‌بار و خاموش در calm؛ ادغام با ۲/۴۷/۸۹. | P3 | کم | E5 | نیست |
| ۴۷ | Breathing Weight | نوسان وزن فونت/نفس تایپوگرافی؛ حرکت مداوم جسمی (WCAG 2.2.2) و خطر CLS دارد. فقط عنصر تزئینی محدود/کوتاه با توقف و reduced-motion؛ پیشنهاد skip و ادغام با ۲/۴۶. | P3 | کم | E5 | نیست |
| ۴۸ | Orosi Light | نور ارسی/نقوش شیشه‌ای ایرانی به‌عنوان پس‌زمینه یا جزئیات برند؛ SVG/CSS کم‌وزن، `aria-hidden`، کنتراست‌محافظ و بدون blur سنگین؛ در calm ساده. با هویت بصری VELORA هم‌راستاست. | P2 | کم | E1/E5 | نیست |
| ۴۹ | Content Tiling | کاشی‌چینی محتوا (bento/masonry) برای مقاله/راهنما/کارت‌های بازار؛ CSS Grid/subgrid یا masonry با fallback، ترتیب DOM معنادار، CLS صفر و تصاویر ابعاددار؛ همراه CMS/E6 یا صفحات کشف E4. | P2 | متوسط | E4/E6 | نیست |
| ۵۰ | Seasonal Themes | تم فصل‌ها؛ ۳۵ تم موجود است اما تغییر خودکار/فصلی نیست. افزودن accent فصلی opt-in (نه تغییر اجباری)، پشتیبانی تاریخ شمسی/میلادی، تست کنتراست هر تم، ذخیره در کوکی و قابل خاموش‌کردن. | P3 | کم | E1 | جزئی |
| ۵۱ | Ornamental Divider Knot | گره/جداکننده‌ی هندسی الهام‌گرفته از معماری ایرانی؛ SVG inline سبک و `aria-hidden`، بدون تغییر ترتیب خواندن و رنگ از توکن؛ جایگزین تصاویر تزئینی سنگین. | P3 | کم | E1 | نیست |
| ۵۲ | Time Lens | لنز زمان/کاوش تاریخچه (نسل‌های برند/مدل)؛ نیازمند محتوای ساخت‌یافته و CMS؛ فاز E6/C2 با روایت متنی/لیست قابل‌دسترس و بدون اتکای صرف به انیمیشن. | P3 | متوسط | E6 | تعویق |
| ۵۳ | Layered Cut / Exploded View | برش لایه‌ای/نمای انفجاری قطعات خودرو؛ نیازمند مدل ۳D مجوزدار و تعامل دقیق؛ C5/E8 با برچسب‌های متنی/جدول قطعات و fallback پوستر؛ فعلاً خارج از دامنه. | P3 | زیاد | E8 | تعویق |
| ۵۴ | Multi-Path Story | داستان چندمسیره/شاخه‌ای؛ مناسب محتوای برند/آموزش، نه MVP؛ در E6 با مدل محتوا/نسخه‌ها و مسیر خطی جایگزین برای screen reader و کاهش حرکت. | P3 | متوسط | E6 | تعویق |
| ۵۵ | Reading Depth | عمق مطالعه/سطح دشواری/زمان مطالعه؛ همراه CMS/E6، محاسبه‌ی تقریبی از متن و برچسب‌گذاری دستی، نمایش شفاف و i18n. | P3 | کم | E6 | نیست |
| ۵۶ | Smart Margin / Annotations | حاشیه‌ی هوشمند/یادداشت کنار متن؛ نیازمند CMS و مدل annotation؛ E6 با ذخیره‌ی سرور برای کاربر یا کوکی غیرحساس؛ فعلاً اولویت پایین. | P3 | متوسط | E6 | نیست |
| ۵۷ | Audio-Synced Text | متن همگام با صدا؛ زیرساخت پادکست/صوت و مجوز وجود ندارد. اگر اضافه شد: transcript کامل، کنترل پخش، زیرنویس/متن و بدون autoplay؛ E6/E8. | P3 | متوسط | E6 | نیست |
| ۵۸ | Parallel Timeline | خط زمان موازی (مقایسه‌ی نسل‌ها/تاریخچه‌ی دو خودرو)؛ روی داده‌ی ساخت‌یافته/محتوای E6 با نمایش ستونی RTL/LTR و جدول جایگزین؛ فعلاً نیست. | P3 | متوسط | E6 | نیست |
| ۵۹ | Share Card | کارت اشتراک/تصویر اشتراک‌گذاری؛ Brochure/QR/چاپ موجود است اما کارت تصویری/OG اختصاصی خودرو نه. سرور: endpoint تولید تصویر با فونت فارسی RTL، چند خودرو/خلاصه، کش، بدون PII و URL کوتاه؛ HTML جایگزین و کپی لینک. | P2 | متوسط | E4 | جزئی |
| ۶۰ | Floating Compare Tray | سبد مقایسه‌ی شناور؛ `CompareDock`/`CompareTray` با کاور واقعی، شمارنده‌ی ظرفیت و حذف/پاک‌سازی کیبوردی موجود است. تکمیل: mobile safe-area، عدم پوشاندن CTA، مدیریت focus، URL اشتراک‌پذیر (۹۳) و محدودیت ۲–۴. | P1 | کم | E2 | موجود |
| ۶۱ | Global Undo | Undo سراسری؛ فعلاً Toast/Undo سراسری نیست (فقط toast محلی بروشور). فقط برای اقدام‌های برگشت‌پذیر و کم‌خطر: مقایسه/علاقه‌مندی/جست‌وجوی ذخیره/بستن اعلان/پیش‌نویس؛ برای سفارش/پرداخت/رزرو نه. صف در حافظه، دکمه/`Ctrl+Z`، اعلام `aria-live` و انقضای مشخص. | P1 | متوسط | E2 | نیست |
| ۶۲ | Smart Paste | چسباندن هوشمند (VIN/لینک/متن جست‌وجو/مشخصات)؛ فقط با paste صریح کاربر، نرمال‌سازی/اعتبارسنجی VIN و تشخیص نوع، بدون خواندن پس‌زمینه‌ی clipboard. نتیجه‌ی نامعتبر با پیام روشن؛ در فرم‌های admin/فروشنده. | P2 | کم | E3 | نیست |
| ۶۳ | Focus Mode | حالت تمرکز (پنهان‌کردن ناوبری/عناصر مزاحم در مطالعه/مقایسه)؛ دکمه‌ی واضح، Escape برای خروج، حفظ URL/فوکوس/اسکرول، ذخیره در کوکی و سازگار با چاپ/reduced-motion. | P2 | کم | E2 | نیست |
| ۶۴ | Density/Size Preference | اندازه/تراکم دلخواه (compact/comfortable/spacious)؛ توکن‌های CSS، کوکی، اعمال روی جدول/کارت/فرم، بدون دستکاری zoom مرورگر و با حفظ ۲۰۰٪ زوم؛ تست RTL و کنتراست. | P2 | کم | E1 | نیست |
| ۶۵ | Discoverable Shortcuts | میان‌برهای آموزنده؛ `Ctrl/Cmd+K` موجود است؛ افزودن راهنمای `?`، نمایش کلیدها کنار اقدام‌ها، نادیده‌گرفتن input/contenteditable و سازگاری Mac/Windows و اعلام به screen reader. | P2 | کم | E3 | جزئی |
| ۶۶ | Helpful No-Results | حالت بدون نتیجه‌ی مفید؛ پیام خالی موجود است اما پیشنهاد اصلاح/شل‌کردن فیلتر/نزدیک‌ها یافت نشد. API: پیشنهاد املا از واژگان/aliases، حذف تدریجی فیلترها، بدنه/سوخت مشابه و «جست‌وجوی ذخیره»؛ هرگز آگهی جعلی؛ ثبت تجمیعی بی‌نتیجه بدون متن پرس‌وجو. | P0 | متوسط | E3 | جزئی |
| ۶۷ | Haptic Feedback | بازخورد لمسی (Vibration API)؛ پشتیبانی ناهمگون، نیازمند کلید opt-in و عدم اتکای صرف؛ فقط تأییدیه‌های کوتاه PWA/موبایل، پیش‌فرض خاموش و بی‌اثر در دسکتاپ. | P3 | کم | E5 | نیست |
| ۶۸ | AR See in Room | AR «دیدن در اتاق»؛ C5/E8، نیازمند مدل مجوزدار، WebXR/Quick Look/Scene Viewer، تست iOS/Android، fallback ۳۶۰/گالری و عدم ارسال تصویر دوربین؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |
| ۶۹ | 360 Tour | تور ۳۶۰ درجه؛ `Viewer360` فعلی چرخش تقریبی از عکس است نه تور کالیبره‌شده. ارتقا: تصاویر equirectangular یا multi-angle با کنترل کیبورد/درگ، gyroscope اختیاری و fallback تصویری؛ نیازمند مدیا/مجوز و بودجه. | P2 | زیاد | E5 | جزئی |
| ۷۰ | Depth from Photo | عمق از عکس/۲.۵D؛ نیازمند مدل برآورد عمق/پردازش سرور و ریسک مصنوعی/هزینه؛ C5/E8، ابتدا فقط به‌عنوان پوستر/پارالاکس سبک و اختیاری. | P3 | زیاد | E8 | تعویق |
| ۷۱ | Relocatable Light | نور قابل جابه‌جایی روی مدل/تصویر؛ بدون ۳D واقعی ممکن نیست؛ C5/E8 با کنترل کیبورد/اسلایدر و fallback ثابت؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |
| ۷۲ | Personal Museum | موزه‌ی شخصی/کالکشن خصوصی؛ `GaragePage` کالکشن خودرو دارد اما نمایشگاه/موزه‌ی شخصی با کنترل حریم/اشتراک نیست. افزودن نمای کالکشن، یادداشت خصوصی و اشتراک خواندنی اختیاری با توکن/انقضا؛ E4. | P2 | متوسط | E4 | جزئی |
| ۷۳ | Device Tilt | کج‌کردن گوشی (gyroscope)؛ نیازمند اجازه‌ی صریح (iOS)، مصرف باتری و ایجاد حرکت؛ فقط در ۳۶۰/نمایشگر با دکمه‌ی فعال‌سازی، fallback لمسی/کیبورد و خاموش در calm/کم‌مصرف؛ ارزش پایین. | P3 | کم | E5 | نیست |
| ۷۴ | Ask This Page | پرسش از همین صفحه (Q&A صفحه)؛ C6/ADR-010: سرور با RAG روی محتوای مجاز، ارجاع به پاراگراف/منبع، «نمی‌دانم»، بدون PII/داده‌ی خصوصی و با سقف هزینه/نرخ؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |
| ۷۵ | Guided Path | مسیر پیشنهادی (گام بعدی خرید/فروش: مقایسه ← بازرسی ← استعلام ← رزرو)؛ بر اساس وضعیت واقعی کاربر، غیرمسدودکننده و قابل‌بستن؛ ذخیره در کوکی/سرور و بدون فشار فروش. | P2 | متوسط | E4 | نیست |
| ۷۶ | Plain-Language Compare | خلاصه‌ی مقایسه به زبان ساده؛ `ComparePage` جدولی موجود است اما روایت نیست. افزودن روایت قالب‌محور و قابل‌تست از تفاوت‌های واقعی (قیمت/کارکرد/سال/امکانات/هزینه مالکیت) با i18n فارسی/انگلیسی، اعلام «داده موجود نیست» و بدون ادعای علّی/تبلیغاتی؛ AI لازم نیست. | P1 | کم | E4 | جزئی |
| ۷۷ | Chart Explanation | توضیح نمودار/بینش؛ `Sparkline`/`KpiCard` موجود است اما روایت خودکار نیست. افزودن alt متنی/جدول داده، توضیح روند/بازه/منبع/تازگی و پرهیز از علیت نادرست؛ نمودار تعاملی اختیاری. | P2 | کم | E4 | جزئی |
| ۷۸ | Visual Similarity | مشابه‌های بصری؛ فعلاً نیست. ابتدا مشابه‌یابی ویژگی‌محور (بدنه/رنگ/قیمت/ابعاد) در E4؛ سپس embedding تصویری فقط C6/E8 با مجوز داده، ارزیابی کیفیت، هزینه و حریم. | P3 | زیاد | E8 | تعویق |
| ۷۹ | Scene Builder | سازنده‌ی صحنه (چیدمان/نور/دوربین ۳D)؛ فقط با ۳D مجوزدار در C5/E8؛ ذخیره‌ی صحنه به‌صورت JSON نسخه‌دار، پیش‌نمایش سبک و جدول/متن جایگزین؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |
| ۸۰ | Motion Editor | ویرایشگر حرکت (Lottie/CSS/rAF)؛ برای تیم/استودیو برند/کمپین؛ نسخه‌ی سبک: Storybook Motion Lab با پیش‌نمایش presetها، ذخیره‌ی JSON محدود و validate؛ خروجی باید بدون JS هم معنا داشته باشد و در calm متوقف شود. | P3 | متوسط | E5 | نیست |
| ۸۱ | Contrast Guardian | نگهبان کنتراست؛ ۳۵ تم دارای تست WCAG AA/کنتراست هستند اما نگهبان زنده برای هر رنگ/تصویر سفارشی/پس‌زمینه نیست. افزودن گارد در Theme Studio/سرور برای پالت‌های ذخیره‌شده، محاسبه‌ی رنگ مؤثر با شفافیت/blur، هشدار و fallback؛ تست خودکار روی همه‌ی presetها. | P0 | کم | E1 | جزئی |
| ۸۲ | Low-End Device Simulator | شبیه‌ساز دستگاه ضعیف؛ ابزار QA/dev نه قابلیت کاربر: حالت `?experience=low` یا پنل debug، CPU/Network throttling در Playwright/Lighthouse، بررسی حداکثر یک افکت سنگین و خاموشی خودکار در FPS پایین؛ در production به کاربر عادی تحمیل نشود. | P2 | کم | E1 | نیست |
| ۸۳ | Privacy-Preserving Attention Map | نقشه‌ی توجه حریم‌محور؛ رویدادهای ناشناس engagement (نوع/خودرو/تعداد نتیجه) موجود است اما heatmap/attention map نیست. فقط تجمیع با حداقل k، بدون ضبط نشست/کلیک شخصی، حذف متن جست‌وجو/PII و هم‌راستا با سیاست حفظ حریم/رضایت. | P3 | زیاد | E7 | نیست |
| ۸۴ | Feature Flags | پرچم قابلیت؛ سیستم runtime یافت نشد (فقط config استاتیک). افزودن جدول/سرویس پرچم با کلید، محیط، نقش/درصد، پیش‌فرض خاموش، kill-switch، audit تغییر و endpoint عمومی فقط برای پرچم‌های مجاز؛ پیش‌نیاز انتشار ۳D/AI/CMS؛ تست ۰/۱۰۰٪ و نقش‌ها. | P1 | متوسط | E0/E7 | نیست |
| ۸۵ | Quality Report | گزارش کیفیت؛ مستندات/gates/CI موجود است ولی گزارش قابل رصد درون‌برنامه/تاریخچه‌ی کیفیت نیست. گزارش تولیدی از build/size-budget/axe/visual/contrast/Lighthouse (وقتی اجرا شد) با تاریخ commit/محیط/محدودیت‌ها و لینک artifact؛ ادعا فقط برای اجرای واقعی. | P2 | متوسط | E7 | جزئی |
| ۸۶ | Calm Mode Toggle | کلید حالت آرام؛ CSS reduced-motion موجود است اما کلید صریح/ماندگار سراسری نیست. یک کنترل در Header/PreferencePanel با کوکی، `data-experience=calm`، توقف انیمیشن‌های بی‌پایان/ویدئو/پارالاکس/ذرات، احترام به `prefers-reduced-motion` و تست کیبورد/اعلام وضعیت؛ نیاز WCAG 2.2.2. | P0 | کم | E1 | نیست |
| ۸۷ | Motion Director | کارگردان حرکت؛ registry مرکزی وجود ندارد. ثبت افکت‌ها با اولویت/هزینه/شرط فعال‌شدن، حداکثر یک افکت سنگین در viewport، توقف offscreen/hidden، ترتیب reveal و ثبت رخداد debug؛ CSS-first و بدون JS در هر اسکرول. | P1 | متوسط | E2 | نیست |
| ۸۸ | Effect Inspector | بازرس افکت؛ فقط dev/Storybook/QA: نمای افکت‌های فعال، FPS/زمان فریم، بودجه‌ی canvas، علت فعال/غیرفعال‌شدن و بررسی reduced-motion/Save-Data؛ بدون overhead production و بدون داده‌ی شخصی. | P2 | کم | E7 | نیست |
| ۸۹ | Live Calligraphy | خوشنویسی زنده؛ تیترهای تزئینی با SVG path/فونت مجوزدار فارسی، ترسیم یک‌باره، متن جایگزین/خوانا برای screen reader، عدم استفاده در اطلاعات ضروری و توقف در calm؛ ادغام با ۲/۴۶. | P2 | متوسط | E5 | نیست |
| ۹۰ | Generative Girih | گره‌چینی مولد؛ الگوهای هندسی SVG با seed ثابت (بدون تغییر hydration)، `aria-hidden`، opacity/کنتراست کنترل‌شده، حداکثر یک ناحیه و قابل خاموش‌شدن؛ مناسب برند/پس‌زمینه‌ی Hero. | P2 | متوسط | E5 | نیست |
| ۹۱ | Time-of-Day Light | نور وابسته به زمان؛ `ThemeStore` تنظیم خودکار بر اساس زمان/سیستم دارد. تکمیل: گذار نرم بین تم‌ها با View Transitions، کنترل دستی override، احترام به reduced-motion و جلوگیری از flash اولیه؛ بدون وابستگی به موقعیت مکانی دقیق. | P1 | کم | E1 | موجود |
| ۹۲ | Restoration Time Machine | ماشین زمان مرمت (قبل/بعد پروژه‌ی بازسازی خودرو)؛ نیازمند رسانه/محتوای واقعی و مجوز در E6؛ از اسلایدر ۲۵ و روایت متنی/ویدئوی اختیاری استفاده کند؛ فعلاً تعویق. | P3 | متوسط | E6 | تعویق |
| ۹۳ | Link from This View | لینک از همین نما؛ URL فیلتر/صفحه موجود است اما نمای مقایسه/گالری/نقشه به‌طور کامل نیست. serialize امن state به URL (فقط شناسه‌های عمومی/فیلترها)، اعتبارسنجی پارامترها، دکمه‌ی کپی با بازخورد، canonical و عدم قرار دادن PII/توکن در URL؛ برای Search/Compare/Map/Gallery. | P1 | کم | E3 | جزئی |
| ۹۴ | Resume Journey | ادامه مسیر؛ recent/compare/favorites در کوکی موجود است اما همگام‌سازی/بازگشت دقیق بین دستگاه‌ها نیست. برای کاربر واردشده: ذخیره‌ی اختیاری وضعیت جست‌وجو/مقایسه/کالکشن در سرور با TTL و کنترل پاک‌سازی/حریم؛ برای مهمان: کوکی؛ تعارض دستگاه‌ها با زمان/نسخه. | P1 | متوسط | E4 | جزئی |
| ۹۵ | Narrative Tour | تور روایی محصول/راهنما؛ تور ساخت‌یافته نیست. گام‌های کوتاه با محتوای واقعی، skip/replay، ذخیره در کوکی، focus trap صحیح، بدون قفل‌کردن UI و در دسترس کیبورد/صفحه‌خوان؛ ادغام با ۲۷/۴۴. | P2 | متوسط | E3 | نیست |
| ۹۶ | Peek Preview | پیش‌نمایش Peek؛ `QuickView` موجود است اما hover-peek سبک/بدون fetch اضافه نیست. نمایش خلاصه‌ی سریع در hover پس از تأخیر و در focus/click برای موبایل، فقط داده‌ی موجود کارت، بدون LCP regression، بستن با Escape و بدون تله‌ی hover. | P2 | کم | E2 | جزئی |
| ۹۷ | Answer Annotation | نشان‌گذاری پاسخ/ارجاع؛ نیازمند محتوای ساخت‌یافته یا AI مجاز و citation UI در C6/E6؛ هر پاسخ باید منبع قابل کلیک، تاریخ، عدم قطعیت و «نمی‌دانم» داشته باشد؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |
| ۹۸ | Offline Reading | خواندن آفلاین؛ PWA فعلی فقط پوسته/fallback امن دارد و هرگز `/api/*`/داده‌ی کاربر را کش نمی‌کند. فقط پس از CMS/محتوا: بسته‌ی محتوای عمومی انتخاب‌شده با نسخه/انقضا/پاک‌سازی، بدون صفحه‌ی خصوصی؛ نیازمند ADR و تست امنیتی Service Worker. | P2 | متوسط | E6/E7 | جزئی |
| ۹۹ | 3D with Poster | ۳D با پوستر؛ الگوی درست برای C5: ابتدا پوستر/تصویر با ابعاد ثابت، دکمه‌ی «مشاهده ۳D»، dynamic import و دانلود مدل سبک، fallback بدون WebGL و پیام خطا، کاهش حرکت/باتری و alt متنی؛ فعلاً تعویق. | P3 | زیاد | E8 | تعویق |

### ۵.۴ قابلیت‌های ۱۰۰ تا ۱۲۷ — تجربه‌های تکمیلی و مهندسی بک‌اند

| # | قابلیت | مفهوم و ارتقای سازگار با VELORA | اولویت | هزینه | فاز | وضعیت فعلی |
|---|---|---|---|---|---|---|
| ۱۰۰ | From Map to Building | از نقشه تا بنا/نمای داخلی نمایشگاه؛ فقط در صورت داشتن نمایشگاه فیزیکی معنا دارد و نیازمند داده/مجوز/نقشه و ۳۶۰ است. ابتدا نقشه‌ی فروشنده (۲۴) پاسخ کافی است؛ فعلاً نامنطبق. | P3 | زیاد | E8 | نامنطبق |
| ۱۰۱ | Mirror Pool | حوض آینه/بازتاب آب؛ افکت تزئینی GPU-heavy با ارزش محصولی پایین. در صورت استفاده فقط CSS/SVG سبک در Hero خاص، `aria-hidden` و خاموش در calm/موبایل؛ پیشنهاد skip. | P3 | متوسط | E5 | نامنطبق |
| ۱۰۲ | Live Mirroring | آینه‌کاری زنده/انعکاس محیطی؛ `PrismSheen` و افکت‌های سطح فعلی موجود است، اما انعکاس زنده‌ی محیطی/وب‌کم نه و به دوربین/حریم نیاز دارد. فقط افکت CSS ساده و اختیاری، بدون دوربین. | P3 | متوسط | E5 | نامنطبق |
| ۱۰۳ | Theme Sunrise | طلوع تم (گذار تم با View Transition/overlay)؛ تغییر تم فعلی موجود است اما sunrise اختصاصی نه. اجرای کوتاه ۲۰۰–۴۰۰ms، fallback فوری، احترام به reduced-motion، عدم مسدودکردن تعامل، حفظ کنتراست در طول گذار و تست flash/pre-paint. | P2 | کم | E1/E5 | نیست |
| ۱۰۴ | Infinite Zoom | زوم بی‌انتها؛ برای محتوای خودرو کاربرد روشن ندارد و خطر سرگیجه/عملکرد/محتوای بی‌پایان دارد. جایگزین: زوم محدود و دقیق گالری (تا حدود ۳×) با کنترل کیبورد و reset؛ از پیاده‌سازی زوم بی‌نهایت صرف‌نظر شود. | P3 | متوسط | E5 | نامنطبق |
| ۱۰۵ | Journey Footprint | ردپای سفر؛ اخیر/مقایسه/علاقه‌مندی در کوکی موجود است اما نمای «سفر من»/خط زمانی تصمیم با کنترل حریم نیست. افزودن خلاصه‌ی قابل‌پاک‌سازی از اقدام‌های خود کاربر، تاریخ/مرحله و حذف با یک کلیک؛ بدون ردیابی cross-site؛ E4. | P2 | متوسط | E4 | جزئی |
| ۱۰۶ | Precise Memory | حافظه‌ی دقیق (بازگشت به فیلتر/اسکرول/نمای مقایسه)؛ URL و recent searches موجود است اما بازیابی دقیق بین نشست‌ها/دستگاه‌ها ناقص است. ذخیره‌ی حداقلی (query/filter/sort/compare IDs/تاریخ) در کوکی یا سرور برای کاربر، TTL، نسخه‌بندی و اعتبارسنجی هنگام بازیابی؛ بدون Web Storage/PII. | P1 | کم | E3/E4 | جزئی |
| ۱۰۷ | Unforgettable Form | فرم فراموش‌نشدنی؛ ذخیره‌ی خودکار پیش‌نویس در فرم‌های طولانی (آگهی/بازرسی/نقل‌قول) فعلاً نیست. برای مهمان: حافظه/کوکی غیرحساس محدود؛ برای کاربر: پیش‌نویس سرور با مالکیت/مجوز/نسخه و بازیابی؛ هرگز رمز/کارت/توکن در پیش‌نویس؛ پاک‌سازی پس از ارسال/انصراف و تست قطع شبکه. | P1 | متوسط | E2 | نیست |
| ۱۰۸ | Outbox Pattern | الگوی Outbox؛ پیاده‌سازی مرکزی موجود است (`infra.outbox_messages`، lease، `FOR UPDATE SKIP LOCKED`، inbox، DLQ، Hangfire `outbox-dispatcher` با cron UTC `* * * * *`، queue `outbox`، `WorkerCount=1`، `MaxBatchesPerPass=100`، retry 3، بدون dashboard و storage روی PostgreSQL). شکاف‌ها: retention/purge، عملیات DLQ/replay، تفکیک worker، مانیتورینگ تأخیر و تست idempotency مصرف‌کننده‌ها؛ هشدار/گیج `VeloraCartRedisFallback` حفظ شود. | P0 | متوسط | E7 | موجود |
| ۱۰۹ | Media Pipeline | خط پردازش رسانه؛ بخش قابل‌توجه موجود: quarantine/ClamAV، Local `/media/processed/...` و S3 با fail-fast/guard، SkiaSharp WebP حداکثر عرض 1920 کیفیت 82 و وضعیت‌ها. شکاف‌ها: presigned upload، پردازش پس‌زمینه با Outbox/Hangfire، حذف EXIF، واریانت‌های thumb/card/hero، blurhash/رنگ غالب، AVIF تنها با سنجش و tiles/360/مجوز. هر فایل تا تأیید اسکن/اعتبارسنجی عمومی نشود. | P1 | زیاد | E7 | جزئی |
| ۱۱۰ | Defense in Depth | امنیت لایه‌ای؛ Auth/Authz، CSP/هدرهای امنیتی، rate limit، idempotency، antiforgery، audit hash-chain، `StartupConfigurationGuard` و fail-fast S3 موجود است. ادامه: ماتریس مجوز/IDOR، DAST/تست نفوذ، بررسی وابستگی/SBOM، تست آپلود مخرب، مدیریت راز/چرخش کلید و پایش تلاش‌های ناموفق؛ بدون کاهش گاردها. | P0 | متوسط | E7 | موجود |
| ۱۱۱ | Observability | پایش؛ Serilog JSON/همبستگی، OTel، `/health/live`/`ready`، متریک‌های outbox/email و هشدارهای SLO موجود است. شکاف‌ها: تأیید scrape/firing Prometheus/Alertmanager در staging (Docker/WSL فعلاً نیست)، RUM بدون PII (web-vitals)، داشبوردهای SLO، retention/purge Hangfire و هشدار خرابی media/queue؛ ادعا فقط پس از اجرای واقعی. | P0 | متوسط | E7 | موجود |
| ۱۱۲ | Realtime Link | ارتباط زنده؛ SSE/SignalR/WebSocket در repo یافت نشد و صندوق اعلان فعلی از بازیابی/درخواست استفاده می‌کند. افزودن SSE احراز‌هویت‌شده‌ی per-user برای اعلان/وضعیت سفارش با heartbeat، `Last-Event-ID`، reconnect/backoff، بازخوانی وضعیت، جداسازی کاربران و تست نشتی؛ fallback polling. WebSocket/Yjs فعلاً لازم نیست. | P2 | متوسط | E7 | نیست |
| ۱۱۳ | Shape-Forming Particles | ذرات شکل‌ساز (تشکیل لوگو/خودرو)؛ نیازمند Canvas/WebGL و دارایی/کمپین؛ هزینه‌ی بالا و ارزش محدود. فقط کمپین برند با fallback استاتیک، حداکثر یک اجرا و skip/calm؛ با ۱/۱۹ ادغام و فعلاً تعویق. | P3 | زیاد | E5/E8 | تعویق |
| ۱۱۴ | Entry Portal | درگاه ورود/تونل ورود سینمایی؛ افکت تزئینی که می‌تواند LCP/دسترسی را خراب کند. اجرا فقط پس از تعامل یا در کمپین، حداکثر حدود ۳۰۰ms، skip با کلید و reduced-motion؛ اولویت پایین. | P3 | متوسط | E5 | نیست |
| ۱۱۵ | Scroll Video | ویدئوی اسکرولی؛ پهنای باند/CPU بالا، محدودیت iOS و نیازمند ویدئوی مجوزدار و pipeline؛ فعلاً اولویت پایین/تعویق C5. اگر استفاده شد: poster، muted، بدون autoplay با صدا، کلیک برای پخش، fallback استاتیک برای reduced-motion/Save-Data و زیرنویس. | P3 | زیاد | E8 | تعویق |
| ۱۱۶ | Image Accent Color | رنگ برگرفته از تصویر؛ فعلاً نیست. استخراج سمت سرور در pipeline مدیا با SkiaSharp (رنگ غالب/پالت امن) و ذخیره در متادیتا؛ نگهبان کنتراست برای متن/CTA، fallback توکن تم، کش و عدم وابستگی به canvas کلاینت/CORS؛ مفید برای placeholder/blur هم. | P2 | کم | E7 | نیست |
| ۱۱۷ | Anticipatory Navigation | ناوبری پیش‌دستانه؛ `preloadRoute` موجود است (chunk مسیر) اما prefetch هوشمند hover/focus/viewport با سیاست داده نیست. افزودن prefetch محدود فقط مسیرهای عمومی/سبک، dedupe، احترام Save-Data/reduced-data/کم‌مصرف، عدم prefetch admin/auth/private/اقدام خرید و سنجش hit-rate/بودجه. | P1 | کم | E2/E3 | جزئی |
| ۱۱۸ | Version History | تاریخچه نسخه‌ها؛ audit hash-chain دامنه موجود است اما revision/version history محتوا نیست. در ماژول Content (C2/E6): جدول revision، diff، restore با مجوز، قفل خوش‌بینانه، audit و retention؛ برای خودرو/آگهی فقط اگر نیاز محصول تأیید شد. | P2 | متوسط | E6/E7 | جزئی |
| ۱۱۹ | Passkey | ورود بدون رمز (Passkey/WebAuthn)؛ فقط enum/یادداشت انتزاعی موجود است و پیاده‌سازی نیست. نیازمند RP ID/HTTPS، ثبت/ورود/حذف device، بازیابی حساب، fallback رمز/OTP، rate limit/ضد replay، تست virtual authenticator و مستندسازی حریم؛ پس از تثبیت auth در E7. | P2 | متوسط | E7 | نیست |
| ۱۲۰ | Hybrid Search | جست‌وجوی ترکیبی؛ هسته‌ی واژگانی FTS+pg_trgm+نرمال‌ساز فارسی+aliases/suggestions موجود است؛ semantic/vector/visual/voice نیست و به C6/ADR-010 وابسته است. در صورت شروع: RRF، مجموعه‌ی ارزیابی فارسی، fallback واژگانی، سقف هزینه/تأخیر، عدم PII/VIN و شفافیت منبع؛ فعلاً تعویق. | P2 | زیاد | E8 | جزئی |
| ۱۲۱ | Optimistic Concurrency | قفل خوش‌بینانه؛ برای بخشی از موجودیت‌ها (مثل BrandConfiguration و Inventory) `xmin`/کنترل هم‌روندی هست، اما پوشش یکدست برای خودرو/آگهی/محتوا/تنظیمات نیست. استاندارد: ETag/If-Match یا version، پاسخ 412/409 با Problem Details، تست دو نوشتن هم‌زمان و UI حل تعارض/بارگذاری مجدد؛ پایان last-write-wins بی‌صدا. | P1 | متوسط | E7 | جزئی |
| ۱۲۲ | Publication Workflow | گردش انتشار؛ State Machine Draft/InReview/Published/Rejected/Archived، چک‌لیست staff-only با `Catalog:read`، صف انتشار admin و audit موجود است. تکمیل: انتشار زمان‌بندی‌شده با Outbox/Hangfire، تفکیک نقش بازبین/تأییدکننده در صورت نیاز، UI کامل گذارها/دلیل رد و تست‌های مجوز/هم‌روندی/ریدایرکت؛ زمان‌بندی فعلاً نیست. | P1 | متوسط | E7 | موجود |
| ۱۲۳ | Smart Caching | کش هوشمند؛ کش پوسته‌ی PWA/HTTP و ETag پایه هست، اما کش لایه‌ای/برچسب‌دار سرور برای کاتالوگ/جست‌وجو/رسانه نیست. کش فقط داده‌ی عمومی با TTL کوتاه/نسخه، invalidation از رویدادهای انتشار/Outbox، Vary درست و عدم کش داده‌ی کاربر/قیمت لحظه‌ای به‌صورت مشترک؛ Redis فقط اگر موجود/با ADR. | P1 | متوسط | E7 | جزئی |
| ۱۲۴ | Zero-Downtime Migration | مهاجرت بدون قطعی؛ migrations نسخه‌دار موجود است اما فرآیند expand/contract، backfill دسته‌ای، سازگاری API/کلاینت و تست rollback روی داده‌ی واقعی‌نما مستند/تأیید نشده. افزودن runbook، feature flag، سنجش خطا/تأخیر و backup/PITR (وابسته به ابر/بودجه)؛ بدون قطعی واقعی ادعا نشود. | P1 | متوسط | E7 | جزئی |
| ۱۲۵ | CI Guardian | نگهبان CI؛ workflowهای build/test، web size، web-quality (a11y/keyboard/print/view-transition/contrast)، job e2e، link-check، Lighthouse preview و k6 دستی موجود است. واقعیت: آخرین CI سبز روی `c5f12d2` (run `48981884915`)؛ HEAD فعلی اجرا نشده و `e2e` هرگز روی GitHub اجرا نشده. شکاف‌ها: required checks/branch protection، سرویس‌های e2e در CI، artifact/گزارش، nightly/flaky و secret scanning/SBOM؛ آستانه‌ها کاهش نیابند. | P0 | متوسط | E7 | موجود |
| ۱۲۶ | Load Test | آزمون بار؛ k6 smoke در CI/CD (دستی/محدود) موجود است اما baseline/threshold کالیبره‌شده روی داده و محیط واقعی‌نما وجود ندارد و در این دور اجرا نشده. سناریو: کاتالوگ/جست‌وجو/جزئیات/آگهی/auth، seed واقعی‌نما، محیط staging، p95/خطا/اشباع، artifact و بدون فشار به production/بدون PII. | P1 | متوسط | E7 | جزئی |
| ۱۲۷ | Architecture Decision Record | تصمیم‌نامه معماری؛ ADR-001..032 و قواعد مستندسازی موجود است. تکمیل: تعیین تکلیف ADRهای proposed/Deferred (از جمله AI/3D/UX)، افزودن ADR برای Experience/Feature Flags/Privacy Analytics/Realtime/Content/Offline، اتصال ADR به PR/چک‌لیست و بازبینی دوره‌ای انحراف معماری؛ بدون ADR هیچ تصمیم برگشت‌ناپذیری گرفته نشود. | P0 | کم | E0 | موجود |

### ۵.۵ جمع‌بندی آماری کاتالوگ

- **جمع کل:** ۱۲۷ قابلیت (شماره‌های ۱ تا ۱۲۷ کامل پوشش داده شده‌اند).
- **وضعیت در `5af7cbd`:** موجود ۱۱ | جزئی ۴۱ | نیست ۵۰ | تعویق ۱۸ | نامنطبق ۷.
- **اولویت پیشنهادی VELORA:** P0 ده مورد | P1 بیست‌ونه مورد | P2 چهل‌وچهار مورد | P3 چهل‌وچهار مورد.
- **تفسیر:** بیشترین اهرم کوتاه‌مدت در «جزئی»هاست؛ چون زیرساخت یا بخشی از تجربه از قبل وجود دارد و تکمیل آن‌ها ریسک/هزینه‌ی کمتری از ساخت قابلیت‌های نمایشی جدید دارد. ۵۰ مورد «نیست» عمدتاً یا به داده/محتوا/مجوز وابسته‌اند یا ارزش محصولی پایین دارند؛ ۲۵ مورد «تعویق/نامنطبق» نباید وارد MVP شوند.
- **ده مورد P0:** ۱۰ (جست‌وجوی هوشمند)، ۱۲ (بومی‌سازی پویا)، ۶۶ (حالت بدون نتیجه‌ی مفید)، ۸۱ (نگهبان کنتراست)، ۸۶ (کلید حالت آرام)، ۱۰۸ (Outbox)، ۱۱۰ (امنیت لایه‌ای)، ۱۱۱ (پایش)، ۱۲۵ (نگهبان CI)، ۱۲۷ (تصمیم‌نامه معماری). این‌ها پیش‌نیاز اعتماد، دسترس‌پذیری، یکپارچگی داده و انتشار کنترل‌شده‌اند، نه لزوماً جذاب‌ترین موارد نمایشی.
- **نکته‌ی صداقت:** برچسب «موجود» یعنی در repo شواهد کد/تست/مستند دارد؛ در این دور محصول اجرا یا تست نشده و «موجود» به‌معنای تأیید production نیست. «تعویق» تصمیم محصولی/معماری این تحلیل است، نه ادعای پیاده‌سازی.

---

## ۶. ایده‌های تکمیلی و متمایز (پیشنهادی، خارج از سند مبدأ)

> این ایده‌ها در سند ورودی نیستند و در این دور **پیاده‌سازی نشده‌اند**؛ برای پر کردن شکاف «چندبعدی/تعاملی» و تمرکز بر سفر واقعی خرید و فروش خودرو پیشنهاد می‌شوند. هر ایده باید از گیت‌های دسترس‌پذیری، حریم خصوصی، منبع داده و بودجه‌ی عملکرد عبور کند.

| ID | ایده | تجربه و تعامل | داده/پیاده‌سازی | گیت‌ها (دسترس‌پذیری/حریم/عملکرد) | اولویت/فاز |
|---|---|---|---|---|---|
| I-01 | کاوشگر هزینه‌ی مالکیت ۵ ساله (TCO) | کاربر سالانه کیلومتر، قیمت سوخت، مصرف، بیمه، نگهداری و فرض استهلاک را با اسلایدر/ورودی عددی تغییر می‌دهد و مقایسه‌ی ۲–۴ خودرو را به‌صورت بازه‌ی هزینه (نه یک عدد قطعی) می‌بیند؛ سناریوی «ارزان‌تر در خرید، گران‌تر در نگهداری» با نمودار انباشته و جدول. | محاسبه‌ی قطعی سمت سرور از مشخصات واقعی + فرض‌های برچسب‌دار و تاریخ‌دار؛ endpoint محاسبه/مقایسه با کش کوتاه؛ ذخیره‌ی سناریو در URL/کوکی؛ بدون ادعای نرخ تسهیلات یا قیمت آینده. | هر فرض قابل مشاهده/ویرایش؛ جدول جایگزین نمودار؛ i18n اعداد/واحد؛ RTL؛ محاسبه‌ی سنگین سمت سرور؛ سقف ۴ خودرو؛ هشدار «تخمین، نه تضمین». | P1 / E4 |
| I-02 | گذرنامه‌ی قابل‌راستی‌آزمایی خودرو | خط زمانی شواهد تأییدشده (بازرسی، سرویس/گارانتی در صورت مجوز، تعداد مالک به‌صورت تجمیعی، تصاویر شاهد) با منبع و تاریخ هر رویداد و لینک اشتراک محدود؛ حس «سند قابل اعتماد» به‌جای جدول خام. | مدل داده‌ی رویداد/شاهد در Catalog/E4، audit hash-chain، کنترل دسترسی مالک/کاربر مجاز؛ توکن اشتراک کوتاه‌عمر/قابل ابطال؛ داده‌ی شخصی مالکان هرگز نمایش داده نشود؛ قرارداد OpenAPI. | خط زمانی کیبوردی + لیست/متن جایگزین؛ عدم ادعای سند رسمی/قانونی؛ تاریخ/منبع/تاریخ اعتبار هر شاهد؛ حریم و رضایت؛ lazy media. | P1 / E4/E7 |
| I-03 | DNA نسبی سگمنت | به‌جای امتیاز مبهم، موقعیت خودرو در چند بُعد نسبت به هم‌سگمنت‌ها (قیمت، کارکرد، سن، قدرت، هزینه‌ی سوخت) با نمودار میله‌ای/راداری خوانا و توضیح «نسبت به میانه‌ی این بدنه/بازه»؛ نشان‌دادن اندازه‌ی نمونه و تازگی داده. | API تجمیع آماری با حداقل نمونه؛ نرمال‌سازی قطعی و نسخه‌دار؛ کش؛ بدون رتبه‌بندی کلی «بهترین خودرو»؛ داده‌ی گمشده به‌صورت صریح. | جدول داده‌ی جایگزین؛ رنگ غیرتنها؛ توضیح محورها و نمونه؛ عدم سوگیری با نمونه‌های کوچک؛ SVG سبک. | P1 / E4 |
| I-04 | منظومه‌ی مقایسه‌ی پیوسته | خودروهای انتخابی روی نمودار پراکندگی بازار (قیمت×کارکرد×سن) هایلایت می‌شوند؛ با focus/کلیک روی هر کارت، همان نقطه و ردیف جدول برجسته می‌شود و فیلترهای هم‌بسته (brushing) بازار را محدود می‌کنند. | داده‌ی نقاط عمومی/تجمیعی از API جست‌وجو؛ نمونه‌ی محدود؛ SVG/Canvas سبک با سقف گره؛ همگام‌سازی state در URL. | تعامل فقط hover نباشد؛ کیبورد + جدول کامل؛ RTL؛ متن جایگزین؛ بدون drag-only؛ بودجه‌ی canvas. | P1 / E4 |
| I-05 | نبض بازار حریم‌محور | کارت‌های روند بازار برای هر سگمنت/بدنه/سوخت: میانه‌ی قیمت، تعداد آگهی، میانه‌ی مدت حضور و تغییر هفتگی، با نمودار کوچک و توضیح «چرا این عدد»؛ نمای عمومی و staff. | تجمیع دوره‌ای از داده‌ی موجود با حداقل k و حذف داده‌ی قابل‌شناسایی؛ job/SQL تجمیعی یا کش؛ منبع/تاریخچه/تأخیر داده؛ بدون نمایش آگهی‌های کم‌تعداد. | نمونه‌ی کوچک پنهان/برچسب‌دار؛ توضیح‌پذیری؛ عدم سوءبرداشت قیمت‌گذاری؛ جدول/alt؛ دسترسی staff برای جزئیات. | P1 / E4/E7 |
| I-06 | کارت تصمیم قابل اشتراک | از مقایسه/کوتاه‌لیست، یک کارت خوانا با ۳ تفاوت کلیدی، فرض‌ها و QR ساخته می‌شود؛ قابل چاپ، اشتراک‌گذاری در پیام‌رسان و بازکردن نسخه‌ی HTML تعاملی؛ بدون داده‌ی شخصی. | endpoint سمت سرور تولید HTML/تصویر با فونت فارسی RTL (نه ImageResponse/Next)؛ کش بر اساس state عمومی؛ URL کوتاه؛ برای حالت خصوصی توکن انقضا/ابطال. | نسخه‌ی HTML/متن جایگزین تصویر؛ کنتراست؛ طول متن؛ عدم PII؛ چاپ A4/QR؛ محدودیت نرخ تولید تصویر. | P2 / E4 |
| I-07 | کاوشگر بودجه‌ی معکوس | کاربر بودجه‌ی نقدی یا سقف پرداخت ماهانه‌ی فرضی را تعیین می‌کند و توزیع گزینه‌های ممکن (سن/کارکرد/سوخت) و معاوضه‌ها را می‌بیند؛ برچسب شفاف «فرض آموزشی، نه پیشنهاد اعتباری». | محاسبه‌ی قطعی از قیمت‌های موجود و فرمول شفاف؛ فیلتر API؛ کش کوتاه؛ بدون ذخیره‌ی اطلاعات مالی حساس؛ نمایش بازه/عدم قطعیت. | اسلایدر با ورودی عددی و کیبورد؛ RTL؛ جدول؛ سلب مسئولیت واضح؛ عدم تبعیض/فشار فروش. | P2 / E4 |
| I-08 | مقایسه‌ی فقط تفاوت‌ها | کلید «فقط تفاوت‌ها» ردیف‌های یکسان را جمع می‌کند، تفاوت‌های معنادار و داده‌های گمشده را برجسته می‌کند و خلاصه‌ی متنی قابل‌خواندن برای screen reader می‌سازد؛ ستون‌ها چسبان و در موبایل قابل‌پیمایش. | منطق مقایسه‌ی سمت کلاینت روی داده‌ی موجود + استخراج تفاوت سمت سرور در صورت نیاز؛ بدون API جدید در گام اول؛ تست واحد برای برابری/گمشده. | `summary` متنی؛ کنتراست؛ عدم اتکا به رنگ؛ موبایل بدون اسکرول افقی اجباری؛ سرعت بالا. | P1 / E4 |
| I-09 | نمای ابعاد به مقیاس | برای خودروهای مقایسه‌شده، سیلوئت/طرح‌واره‌ی SVG با مقیاس واقعی طول/عرض/ارتفاع و خطوط اندازه، تفاوت ابعاد و فاصله‌ی محور را نشان می‌دهد؛ جایگزین سبک 3D برای درک ابعاد. | داده‌ی ابعاد ساخت‌یافته از مشخصات خودرو؛ SVG تولیدی/دستی با مجوز؛ بدون مدل ۳D؛ مقیاس و واحدها i18n. | برچسب‌های متنی/جدول؛ کنتراست؛ عدم اتکای صرف به شکل؛ RTL؛ lightweight. | P2 / E4 |
| I-10 | تریم‌یار مبتنی بر قید | کاربر «بایدها» (بودجه، سوخت، گیربکس، بدنه، امکانات) را انتخاب می‌کند و سیستم گزینه‌های منطبق و دلیل عدم تطابق هر قید را نشان می‌دهد؛ بدون امتیاز جعبه‌سیاه. | موتور تطبیق قطعی روی API فیلتر/مشخصات؛ خروجی توضیح‌پذیر؛ کش؛ بدون AI؛ اعتبارسنجی قیدهای ناممکن. | قابل‌ویرایش/حذف قید؛ اعلام تغییرات؛ RTL؛ موبایل؛ عدم نمایش گزینه‌ی ناموجود. | P1 / E4 |
| I-11 | «این یا آن» تصمیم‌ساز | از کوتاه‌لیست، جفت‌های خودرو به‌صورت مقایسه‌ی دوتایی با دکمه‌های «این یا آن» و قابل تنظیم وزن‌ها (قیمت/کارکرد/امکانات) نمایش داده می‌شود؛ نتیجه با توضیح وزن‌ها و حالت تساوی، بدون swipe اجباری. | الگوریتم رتبه‌بندی شفاف سمت کلاینت/سرور؛ وزن‌ها در حافظه/کوکی؛ بدون داده‌ی جمع‌آوری‌شده‌ی اضافه؛ بازنشانی. | دکمه‌ها به‌جای swipe-only؛ screen reader؛ توضیح دلیل رتبه؛ بدون فشار روانی/dark pattern. | P2 / E4 |
| I-12 | قیمت‌نگهبان توضیح‌پذیر | کاربر یک آگهی/سگمنت را تحت نظر می‌گیرد و اعلان با دلیل روشن می‌گیرد («۵٪ کاهش نسبت به قیمت ثبت‌شده در تاریخ…» یا «ورود مشابه ارزان‌تر»)؛ خلاصه‌ی روزانه/ساعت سکوت، لغو آسان. | ذخیره‌ی اشتراک در سرور با مالکیت/مجوز؛ ارسال از Outbox به ایمیل/اعلان؛ محدودیت نرخ و dedupe؛ بدون scraping غیرمجاز؛ رویداد قیمت قابل audit. | رضایت/لغو یک‌کلیکی؛ حریم؛ عدم ارسال ایمیل زیاد؛ متن روشن؛ دسترس‌پذیری ایمیل/اعلان. | P1 / E4/E7 |
| I-13 | جست‌وجوی ساخت‌یافته‌ی فارسی | تایپ کاربر به «چیپ‌های فیلتر» تبدیل می‌شود: مدل/برند/سال/قیمت/بدنه/سوخت/گیربکس، با نرمال‌سازی ی/ک/اعراب/ارقام؛ هر چیپ قابل حذف/ویرایش است و فیلتر ناشناخته پیشنهاد می‌شود؛ نه LLM. | تجزیه‌گر واژگانی/قاعده‌محور سمت سرور یا کلاینت با lexicon موجود و aliasها؛ خروجی ساخت‌یافته؛ fallback جست‌وجوی موجود؛ URL sync. | ناشناخته‌ها با پیشنهاد؛ a11y combobox/listbox؛ RTL؛ بدون PII؛ تست نرمال‌سازی؛ اعلام نتیجه. | P1 / E3 |
| I-14 | اتاق وضعیت عملیات (Staff Cockpit) | یک صفحه‌ی staff-only برای صف انتشار، رسانه‌های قرنطینه، خطاهای Outbox/DLQ و کارهای تأخیردار با فیلتر، جزئیات، اقدام‌های تأییدشده و audit؛ به‌روزرسانی زنده (SSE در آینده) و fallback refresh. | APIهای موجود + endpointهای جدید فقط برای staff؛ ترکیب چک‌لیست انتشار/صف؛ اجازه‌ی اقدام‌های محدود و audit؛ بدون عملیات مالی انبوه؛ تست نقش‌ها/IDOR. | نقش‌محور و server-side؛ کیبورد/جدول؛ پیام خطای روشن؛ عدم نمایش داده‌ی حساس؛ rate limit؛ audit. | P1 / E7 |
| I-15 | مرکز شفافیت حریم محلی | کاربر می‌بیند چه چیزی در مرورگر ذخیره شده (تم، حالت آرام، مقایسه، علاقه‌مندی، جست‌وجوهای اخیر) و می‌تواند هر دسته یا همه را پاک کند؛ توضیح ساده که ردیابی تبلیغاتی/Web Storage استفاده نمی‌شود و داده‌ی حساب کجاست. | خواندن/پاک‌کردن کوکی‌های مجاز از طریق APIهای امن؛ لینک به تنظیمات حساب؛ بدون استفاده از localStorage؛ ثبت رخداد پاک‌سازی به‌صورت تجمیعی/بدون PII. | دیالوگ دسترس‌پذیر؛ توضیح قبل از پاک‌کردن؛ عدم dark pattern؛ تست کوکی‌ها؛ RTL. | P1 / E1 |
| I-16 | نشانک تصمیم | کاربر یک وضعیت عمومی (جست‌وجو + فیلترها + خودروهای مقایسه) را با نام ذخیره می‌کند و بعداً/در دستگاه دیگر بازمی‌گردد یا لینک می‌کند؛ برای حالت خصوصی، نام فقط سمت سرور کاربر. | state عمومی در URL؛ نام/ترتیب برای کاربر واردشده در سرور با TTL؛ برای مهمان در کوکی؛ اعتبارسنجی و نسخه‌بندی schema. | بدون PII در URL؛ حذف/انقضا؛ کنترل دسترسی؛ بازیابی امن؛ a11y. | P2 / E4 |
| I-17 | تور شواهد بازرسی | روی تصاویر گزارش بازرسی، نقاط تعاملی (hotspot) هر ایراد/وضعیت را به آیتم گزارش و شدت آن وصل می‌کند؛ فهرست کنار تصویر همان انتخاب را نشان می‌دهد و در موبایل به لیست اسکرولی تبدیل می‌شود. | داده‌ی ساخت‌یافته‌ی بازرسی/مختصات از گزارش موجود یاseed؛ فقط داده‌ی مجاز؛ تصاویر رسانه‌ی پردازش‌شده. | hotspot فقط hover نباشد؛ لیست/متن جایگزین؛ کیبورد؛ alt معنادار؛ lazy؛ عدم بزرگ‌نمایی اجباری. | P1 / E4 |
| I-18 | نشان اعتماد توضیح‌پذیر | روی کارت/صفحه‌ی آگهی نشان‌های «کامل‌بودن»، «بازرسی تأییدشده»، «منبع تصویر» با پاپ‌اور «چرا این نشان؟» شامل تاریخ/منبع/معیار؛ بدون امتیاز مرموز یا گیمیفیکیشن. | قواعد قطعی از داده‌ی واقعی؛ audit برای اعطا/لغو؛ API عمومی فقط سیگنال‌های مجاز؛ عدم نمایش داده‌ی محرمانه. | توضیح‌پذیری؛ دسترس‌پذیری popover؛ عدم اتکا به رنگ؛ منبع/تاریخ؛ بدون فشار فروش. | P1 / E4 |
| I-19 | آزمایشگاه تجربه در Storybook | پیش‌نمایش کنار هم presetهای calm/balanced/showcase زیر CPU/Network throttling، تست کنتراست/axe/visual snapshot، بازرس افکت و مقایسه‌ی بودجه‌ی حجم؛ ابزار توسعه/QA، نه قابلیت کاربر. | Storybook 11 + Playwright موجود؛ افزودن story برای هر کامپوننت تجربه؛ CI job اختیاری/مستند؛ خروجی گزارش با commit/محیط. | فقط dev/CI؛ بدون overhead production؛ بدون داده‌ی واقعی؛ تأیید واقعی بودن اجرا در گزارش. | P1 / E0/E1 |
| I-20 | دستیار آگهی فروشنده (بدون AI) | فرم گام‌به‌گام آگهی با paste هوشمند VIN/مشخصات، چک‌لیست عکس و ترتیب پیشنهادی، پیشنهاد کامل‌بودن فیلدها، پیش‌نمایش کارت و ارسال به صف بازبینی staff؛ پیش‌نویس خودکار و بازیابی. | فرم موجود + قرارداد FluentValidation؛ پیش‌نویس سمت سرور برای کاربر مجاز؛ آپلود امن مدیا؛ اتصال به گردش انتشار؛ بدون AI. | ذخیره‌ی پیش‌نویس امن (بدون رمز/کارت)؛ خطاهای قابل‌فهم؛ کیبورد؛ RTL؛ نقش/مجوز؛ تست از دست رفتن شبکه. | P1 / E2/E7 |

---

## ۷. نقشه راه تفصیلی فازبندی‌شده (E0–E9)

> **نحوه‌ی خواندن:** E0 تا E9 مکمل [`development-plan.md`](development-plan.md) هستند و جای فازهای ۰–۷، گیت‌های G0–G5 یا C1–C8 را نمی‌گیرند. تخمین‌ها نسبی (S/M/L/XL) و بدون تاریخ تقویمی قطعی‌اند؛ به ظرفیت تیم، داده، مجوز و بودجه وابسته‌اند. «پذیرش» یعنی گیت خروج فاز و **هیچ فاز سنگین‌تری پیش از سبزشدن گیت فاز قبل شروع نمی‌شود**. در این دور فقط طراحی/مستندسازی انجام شده و هیچ‌یک از این فازها اجرا نشده است.

| فاز | هدف | اقلام کلیدی کاتالوگ/ایده | پیش‌نیاز | تخمین نسبی | گیت خروج (خلاصه) |
|---|---|---|---|---|---|
| E0 | حاکمیت، تصمیم‌نامه و خط پایه | ۸۴ (طراحی)، ۱۲۵ (وضعیت/شکاف)، ۱۲۷، I-19 | تصمیم مالک محصول/فنی | M | ADRها و طرح feature flag؛ ثبت وضعیت واقعی/شکاف‌ها؛ بودجه‌ها و آستانه‌ها بدون کاهش؛ قالب گزارش کیفیت |
| E1 | پایه‌های تجربه، ترجیحات و دسترس‌پذیری | ۳۰، ۳۳، ۴۸، ۵۰–۵۱، ۶۴، ۸۱، ۸۶، ۹۱، ۱۰۳، I-15 | E0 | M | calm/کنتراست/تراکم/سطح کیفیت با تست؛ Theme/Contrast gating؛ عدم flash؛ AA؛ صفر serious/critical در axe |
| E2 | میکروتعامل، بازخورد، فرم و حرکت پایه | ۲، ۶، ۹، ۱۴، ۱۷، ۲۰، ۲۵–۲۶، ۲۸، ۶۰–۶۱، ۶۳، ۸۷، ۹۶، ۱۰۷، ۱۱۷، I-20 | E1 | L | Toast/Undo امن، Button state machine، فرم/پیش‌نویس، Skeleton/Reveal، View Transition بهبودیافته؛ Motion Director؛ کیبورد/فوکوس/RTL/CLS |
| E3 | کشف، جست‌وجو، ناوبری و حافظه | ۸/۳۹، ۱۰، ۲۷، ۴۴، ۶۲، ۶۵–۶۶، ۹۳، ۹۵، ۱۰۶، I-13 | E1/E2 (بخش جزئی) | L | Command Palette یکپارچه و نقش‌محور؛ no-results مفید؛ URL state کامل؛ smart paste؛ تست فارسی/مجوز/کیبورد |
| E4 | پشتیبانی تصمیم و داده‌ی بازار | ۱۱، ۱۳، ۲۳، ۳۵، ۳۷–۳۸، ۴۱، ۵۹، ۷۲، ۷۵–۷۷، ۹۴، ۱۰۵–۱۰۶، I-01..I-12، I-16..I-18 | E3 + APIهای داده/مجوز | L | TCO/مقایسه‌ی روایی/DNA/نبض بازار با منبع/تاریخ/فرض؛ جدول جایگزین؛ k-حریم؛ حداقل داده‌ی شخصی |
| E5 | هویت بصری و لذت کنترل‌شده | ۱، ۳–۵، ۱۵–۱۶، ۱۹، ۴۰، ۶۷، ۶۹، ۷۳، ۸۰، ۸۹–۹۰، ۱۰۱–۱۰۲ (فقط با توجیه)، ۱۱۳–۱۱۴ (فقط کمپین) | E1/E2؛ بخشی از E4/E7 برای مدیا | M/L | همه‌ی افکت‌ها opt-in؛ خاموش در calm/reduced-motion/Save-Data؛ حداکثر یک افکت سنگین؛ عدم افزایش بودجه؛ visual regression |
| E6 | محتوا/CMS، مطالعه و آفلاین عمومی | ۲۲، ۴۹، ۵۲، ۵۴–۵۸، ۹۲، ۹۸، ۱۱۸، ۹۵/۴۴/۲۷ (تکمیل) | ADR Content/C2 + E7 پایه | L | ماژول Content مستقل؛ پیش‌نویس/بازبینی/زمان‌بندی/نسخه/audit؛ آفلاین فقط بسته‌ی عمومی با توکن/انقضا؛ تست امنیتی SW |
| E7 | پلتفرم، امنیت، رسانه، هم‌روندی و عملیات | ۸۴، ۱۰۸–۱۱۲، ۱۱۶، ۱۱۸–۱۲۶ (منتخب)، I-14/I-15 | E0/E4؛ داده و محیط staging | L | Feature flags؛ Outbox/DLQ/retention؛ مدیای واریانتی/EXIF/پس‌زمینه؛ optimistic concurrency؛ SSE امن؛ migration runbook/rollback؛ CI/load/observability با شواهد |
| E8 | گزینه‌های پیشرفته‌ی گیت‌دار (C5/C6) | ۲۱، ۲۹، ۳۴، ۴۳، ۴۵، ۵۳، ۶۸، ۷۰–۷۱، ۷۴، ۷۸–۷۹، ۹۷، ۹۹، ۱۱۵، ۱۲۰ | ADR-010/011/018؛ مدل/داده مجوزدار؛ بودجه/تیم؛ E4/E5/E7 | XL | مصوبه‌ی گیت؛ ارزیابی کیفیت/هزینه/تأخیر؛ kill switch؛ poster/fallback؛ عدم PII/VIN؛ تصمیم صریح برو/نرو |
| E9 | انتشار مرحله‌ای، سخت‌سازی و تحویل | همه‌ی اقلام MVP+ منتخب | E0–E7 (زیرمجموعه) | M | Feature flag rollout؛ RUM بدون PII؛ SLO/هشدار؛ بازبینی دستی صفحه‌خوان/Firefox/Safari؛ ۲۰۰٪ زوم؛ گزارش نهایی با تاریخ/محیط/محدودیت |

### فاز E0 — حاکمیت، تصمیم‌نامه و خط پایه (بدون تغییر محسوس کاربر)

**کارها**
1. افزودن/به‌روزرسانی ADRها: Presets و Motion Director، Feature Flags، Privacy Analytics/Consent/Retention، Content/CMS، Realtime/SSE، Offline Public Pack، Passkey، و بازبینی وضعیت ADRهای AI/3D/AR (از جمله ADR-010 و ADR-011).
2. ثبت «ماتریس واقعیت»: برای هر قابلیت ادعاشده، شواهد کد/تست/مستند + سطح تأیید (فقط کد، تست محلی، CI، staging) و شکاف‌ها؛ همین جدول مبنای به‌روزرسانی بخش ۵ است.
3. تثبیت بودجه‌ها و آستانه‌ها به‌عنوان قرارداد: JS/CSS/asset فعلی، Lighthouse، coverage، axe، دسترس‌پذیری، بودجه‌ی افکت (حداکثر یک افکت سنگین در viewport) و قواعد حریم/PII.
4. طراحی schema/قرارداد Feature Flag (کلید، محیط، نقش/درصد، پیش‌فرض خاموش، kill-switch، audit) بدون افزودن وابستگی سنگین؛ تصمیم اینکه خواندن پرچم عمومی از کدام endpoint/کش انجام شود.
5. تعریف قالب Quality Report (ورودی‌های واقعی: commit، محیط، دستور، خروجی، محدودیت‌ها) و محل ذخیره‌ی artifact؛ تفکیک صریح «اجرا شد» از «طراحی شد».
6. ساخت Storybook Experiment Lab (I-19) به‌عنوان ابزار توسعه؛ افزودن storyهای پایه برای calm/contrast و سپس هر کامپوننت جدید.

**پذیرش/تست:** ADRها وضعیت مشخص (accepted/proposed) دارند؛ هیچ آستانه‌ای کاهش نیافته؛ نقشه‌ی feature flag با تست واحد قرارداد دارد؛ Quality Report قالب و نمونه‌ی واقعی از یک اجرای محلی موجود دارد؛ `link-check` و `git diff --check` تمیز؛ در صورت ادعای CI، اجرای واقعی همان commit ذکر شود (نه اجرای قدیمی).

### فاز E1 — پایه‌های تجربه، ترجیحات و دسترس‌پذیری

**کارها**
1. ایجاد ماژول `src/Clients/web/src/experience/` با `experienceConfig.ts` (presetهای `calm/balanced/showcase` و پیش‌فرض امن)، `experienceStore.ts` (کوکی + `useSyncExternalStore`، بدون Web Storage)، `usePerformanceTier.ts` (static/low/medium/high با هیسترزیس و ورودی‌های reduced-motion/Save-Data/DPR/WebGL/باطری) و `effectRegistry.ts` (ثبت/اولویت/توقف).
2. پیاده‌سازی «کلید حالت آرام» سراسری (۸۶) در Header/PreferencePanel: توقف انیمیشن‌های بی‌پایان، ویدئوها، پارالاکس، ذرات و shimmer؛ هم‌گام با `prefers-reduced-motion`؛ وضعیت در کوکی و اعمال پیش از رندر برای جلوگیری از flash.
3. تکمیل «تراکم/اندازه‌ی دلخواه» (۶۴) با توکن‌های CSS، اعمال روی جدول/کارت/فرم و حفظ zoom مرورگر؛ تست ۲۰۰٪.
4. «نگهبان کنتراست» (۸۱): اعتبارسنجی پالت‌های Theme Studio/سرور، محاسبه‌ی رنگ مؤثر با شفافیت/بلور، هشدار و fallback؛ خودکارسازی روی ۳۵ تم موجود و هر preset جدید.
5. بهبود تنظیم زمان/نور (۹۱) با گذار امن و override دستی؛ افزودن «طلوع تم» (۱۰۳) با View Transition کوتاه و fallback فوری؛ گزینه‌های opt-in فصلی (۵۰) و عناصر تزئینی سبک ایرانی (۴۸، ۵۱) بدون اثر بر ترتیب خواندن.
6. محدودسازی Glassmorphism (۱۸) به سطح/کاربردهای منتخب با fallback مات، احترام به `prefers-reduced-transparency` و عدم مصرف بودجه‌ی blur بی‌رویه.
7. مرکز شفافیت حریم محلی (I-15) به‌عنوان دیالوگ دسترس‌پذیر برای مشاهده/پاک‌کردن دسته‌های کوکی مجاز.

**پذیرش/تست:** unit test برای store/کوکی/هیسترزیس؛ Playwright برای calm (توقف واقعی انیمیشن‌ها)، reduced-motion، تراکم، کنتراست، RTL/LTR، ۲۰۰٪ زوم و عدم flash؛ axe صفر serious/critical؛ visual regression پایه؛ بودجه‌ی حجم بدون افزایش غیرمصوب؛ بررسی عدم استفاده از Web Storage.

### فاز E2 — میکروتعامل، بازخورد، فرم‌ها و حرکت پایه

**کارها**
1. `ToastHost` واحد + صف پیام + Undo امن (۲۶، ۶۱): نقش `status`/`alert`، توقف تایمر در hover/focus، مدت کافی، دکمه‌ی بستن؛ allowlist اقدام‌های برگشت‌پذیر (compare/favorite/saved search/dismiss/draft)؛ ممنوعیت Undo برای سفارش/پرداخت/رزرو.
2. Button state machine مشترک (۱۴): `idle/loading/success/error`، جلوگیری از ارسال دوباره، موفقیت فقط بر اساس پاسخ سرور، اعلام وضعیت با متن/`aria-live`، حالت focus واضح.
3. تکمیل Skeleton/Shimmer (۹) برای جدول/نمودار/فرم/گالری + تأخیر کوتاه + خاموشی shimmer در calm/reduced-motion؛ حفظ `aria-busy`.
4. `Reveal`/`Stagger` و تایپوگرافی فارسی‌ایمن (۲، ۶): word/line/mask (نه حرف‌به‌حرف/Scramble برای فارسی)، متن کامل در DOM، تأخیر ۴۰–۸۰ms، اجرای یک‌باره در دید، CLS صفر؛ در reduced-motion فوری. تعریف tokens حرکت در `styles.css` (بدون رنگ خام).
5. بهبود View Transitions موجود (۲۰) برای shared-element کارت→جزئیات، مدیریت فوکوس/عنوان/اسکرول/Back و عدم اجرا برای دانلود/لینک خارجی/کلیدهای اصلاح‌کننده؛ fallback موجود حفظ شود.
6. Interactive Image Reveal (۱۷) و Before/After Slider (۲۵) با کیبورد/`clip-path`/RTL/بدون JS؛ تکمیل Focus Mode (۶۳)، Peek Preview (۹۶)، و سیاست prefetch (۱۱۷) با احترام Save-Data.
7. فرم پیشرفته (۲۸) و «فرم فراموش‌نشدنی» (۱۰۷): اعتبارسنجی هم‌راستا با FluentValidation، خلاصه‌ی خطا و focus، پیش‌نویس امن (حافظه/کوکی غیرحساس برای مهمان، سرور برای کاربر مجاز)، پاک‌سازی پس از ارسال/انصراف، عدم ذخیره‌ی رمز/کارت/توکن.
8. پیاده‌سازی `MotionDirector`/Effect Registry (۸۷): ثبت افکت‌ها، سقف یک افکت سنگین در viewport، توقف در تب پنهان/خارج از دید، ترتیب reveal، و API debug برای Effect Inspector (۸۸ در حد توسعه).

**پذیرش/تست:** تست‌های کیبورد/فوکوس/بازگشت فوکوس/`aria-live`؛ تست Undo فقط برای اقدام‌های مجاز؛ تست ارسال دوباره/شبکه‌ی کند/خطای سرور در فرم؛ تست بازیابی پیش‌نویس؛ تست CLS و عدم پرش؛ visual و axe؛ تأیید خاموشی همه‌ی حرکت‌ها در calm؛ بودجه‌ی حجم بدون نقض.

### فاز E3 — کشف، جست‌وجو، ناوبری و حافظه

**کارها**
1. یکپارچه‌سازی Command Palette/Spotlight (۸/۳۹): مسیرها + جست‌وجوی محصول/محتوا از API سرور (نه Fuse محلی) + فرمان‌های مجاز (تم/زبان/تنظیمات) + اخیرها در کوکی + بررسی نقش سمت سرور؛ جلوگیری از نمایش admin به کاربر عادی.
2. «حالت بدون نتیجه‌ی مفید» (۶۶): اصلاح املا از واژگان/aliasها، شل‌کردن تدریجی فیلترها، پیشنهاد بدنه/سوخت/بازه‌ی قیمت، CTA ذخیره‌ی جست‌وجو، بدون آگهی جعلی؛ ثبت تجمیعی رویداد بی‌نتیجه بدون متن پرس‌وجو.
3. تکمیل state در URL (۹۳) برای Search/Compare/Map/Gallery و «حافظه‌ی دقیق» (۱۰۶) در کوکی/سرور با TTL و نسخه‌بندی؛ اعتبارسنجی پارامترها و عدم ورود PII/توکن به URL.
4. جست‌وجوی ساخت‌یافته‌ی فارسی (I-13): چیپ‌های فیلتر از متن/lexicon/نرمال‌ساز موجود با ویرایش/حذف و fallback؛ تست ی/ک عربی، نیم‌فاصله، ارقام و ZWNJ.
5. Smart Paste (۶۲): paste صریح VIN/لینک/متن، نرمال‌سازی و اعتبارسنجی، خطای روشن؛ بدون دسترسی پس‌زمینه به clipboard.
6. میان‌برهای آموزنده (۶۵) با راهنمای `?` و سازگاری پلتفرم؛ آنبوردینگ/تور سبک (۲۷/۴۴/۹۵) با skip/replay و ذخیره‌ی کوکی/سرور.
7. Mega Menu (۷) فقط در صورت وجود نیاز واقعی ناوبری/داده‌ی برند؛ در غیر این صورت به تعویق بماند؛ در صورت اجرا: دکمه‌ی `aria-expanded`، Escape/کلیک بیرون، آکاردئون موبایل و پرهیز از `role=menu` برای ناوبری سایت.

**پذیرش/تست:** تست E2E کیبورد برای Command Palette و بازگشت فوکوس؛ تست مجوز/عدم نشتی admin؛ تست URL نامعتبر/طولانی/کاراکترهای فارسی؛ تست no-results؛ تست abort/debounce و بار سرور؛ axe/visual/RTL؛ تست بدون Web Storage.

### فاز E4 — پشتیبانی تصمیم و داده‌ی بازار

**زیربرش E4.1 — مقایسه و تصمیم:** ۷۶ (خلاصه‌ی ساده)، I-08 (فقط تفاوت‌ها)، I-03 (DNA نسبی)، I-09 (ابعاد به مقیاس)، I-10 (تریم‌یار قیدمحور)، I-11 (این یا آن)، I-04 (مقایسه‌ی پیوسته)، I-01 (TCO)، ۱۳ (شمارنده‌ی واقعی)، ۳۵ (گراف سبک در صورت نیاز).
**زیربرش E4.2 — بازار و شواهد:** I-05 (نبض بازار)، I-12 (قیمت‌نگهبان)، I-02 (گذرنامه)، I-17 (تور شواهد بازرسی)، I-18 (نشان اعتماد توضیح‌پذیر)، ۱۱/۷۷ (نمودار و توضیح)، ۲۳/۴۱ (خط زمان/فعالیت)، ۷۵ (مسیر پیشنهادی).
**زیربرش E4.3 — شخصی‌سازی و اشتراک:** ۳۷/۳۸ (داشبورد/چندپنلی)، ۵۹/I-06 (کارت تصمیم)، ۷۲ (موزه‌ی شخصی)، ۹۴/۱۰۵/۱۰۶ (ادامه‌ی مسیر/ردپا/حافظه)، I-07 (بودجه‌ی معکوس)، I-16 (نشانک تصمیم).

**اصول داده:** هر عدد باید منبع، تاریخ، بازه‌ی زمانی، اندازه‌ی نمونه و فرض‌ها را نشان دهد؛ داده‌ی گمشده صریح باشد؛ محاسبات قطعی و تست‌شده باشند؛ تجمیع‌ها حداقل k و حذف PII داشته باشند؛ قیمت/داده‌ی لحظه‌ای بدون برچسب تازگی نمایش داده نشود؛ هیچ ادعای «ارزش‌گذاری رسمی» یا «تضمین سرمایه‌گذاری» نشود. برای داده‌ی مجوزدار (بازرسی/سرویس/مالکیت) تا روشن‌شدن Legal Gate فقط placeholder/داده‌ی seed با برچسب روشن.

**پذیرش/تست:** تست واحد محاسبات TCO/نسبت‌ها/رتبه‌بندی و حالت داده‌ی گمشده؛ تست جدول جایگزین/ALT/screen reader؛ تست RTL/LTR نمودارها و ابعاد؛ تست عدم نمایش نمونه‌ی کوچک؛ visual snapshot؛ تست API (authz/کش/نرخ)؛ بررسی عملکرد و حجم چانک؛ هیچ feature پرچم‌دار بدون fallback.

### فاز E5 — هویت بصری و لذت کنترل‌شده

**کارها**
1. موتور ذرات/پس‌زمینه‌ی تعاملی (۱، ۱۹) با presetهای محدود (golden dust/aurora/minimal glow)، Canvas سبک، سقف DPR، توقف در تب پنهان/خارج از دید، آزادسازی منابع و خاموشی کامل در calm/reduced-motion/Save-Data.
2. عناصر هویت ایرانی (۴۸، ۵۱، ۸۹، ۹۰): SVG/CSS سبک برای نور ارسی، گره‌ی جداکننده، گره‌چینی مولد با seed ثابت و خوشنویسی تزئینی با متن جایگزین؛ همه `aria-hidden`/غیرضروری برای اطلاعات.
3. ارتقای رسانه (۴۰، ۶۹): نمایشگر ویدئو با کنترل/زیرنویس/بدون پخش خودکار؛ تور ۳۶۰ واقعی‌تر با کنترل کیبورد/درگ و fallback؛ استفاده از رنگ غالب/blurhash پس از تکمیل pipeline در E7 (۱۱۶).
4. افکت‌های اختیاری دسکتاپ/موبایل (۳، ۴، ۵، ۱۵، ۱۶، ۶۷، ۷۳): Tilt/parallax/مغناطیسی/haptic فقط opt-in، با `hover:hover`/`pointer:fine` یا اجازه‌ی صریح، فوکوس کیبورد هم‌ارز و بدون حذف نشانگر سیستم؛ در موبایل/کم‌مصرف پیش‌فرض خاموش.
5. Motion Lab در Storybook (۸۰) برای پیش‌نمایش/اعتبارسنجی presetها و خروجی JSON محدود؛ طلوع تم (۱۰۳) در صورت آماده‌بودن E1.
6. موارد کم‌ارزش/پرریسک (۳۱، ۴۵، ۵۳، ۶۸، ۷۰–۷۱، ۷۹، ۹۹، ۱۰۱–۱۰۲، ۱۰۴، ۱۱۳–۱۱۵) در E5 ساخته نمی‌شوند و به E8 یا سبد «نامنطبق/تعویق» می‌مانند؛ در صورت کمپین برند، فقط با مصوبه‌ی جدا.

**پذیرش/تست:** تست خودکار «calm همه‌ی افکت‌ها را متوقف می‌کند»؛ تست visibilitychange/IntersectionObserver؛ سنجش FPS/زمان فریم روی دستگاه ضعیف و throttle؛ بودجه‌ی حجم و largest asset بدون نقض؛ visual regression و axe؛ تست کنتراست روی پس‌زمینه‌های متحرک؛ تأیید عدم تداخل با LCP/SCROLL.

### فاز E6 — محتوا/CMS، مطالعه و آفلاین عمومی (وابسته به C2)

**پیش‌نیاز:** ADR ماژول Content، مدل نقش/انتشار، مالکیت محتوا و تصمیم درباره‌ی مجوز رسانه/نقل‌قول.

**کارها**
1. ماژول مستقل Content در بک‌اند (نه جدول مقاله در Catalog): مقاله/راهنما/نسخه‌ها، وضعیت‌های انتشار، زمان‌بندی با Outbox/Hangfire، diff/restore، audit، مجوز و قفل خوش‌بینانه (۱۱۸).
2. API نسخه‌دار + OpenAPI + تست‌های قرارداد؛ صفحه‌ی مقاله/راهنما با i18n و RTL/LTR، SEO/prerender، تصاویر مجوزدار و واریانت‌ها.
3. خواندن (۲۲، ۴۹، ۵۲، ۵۴–۵۸، ۹۲): Reading Progress، کاشی‌چینی محتوا، خط زمان/لنز زمان/عمق مطالعه/حاشیه‌ی هوشمند/مسیر چندگانه/متن همگام با صدا فقط با داده‌ی واقعی و جایگزین خطی؛ موارد صوت/چندمسیره در صورت نبود محتوا به تعویق.
4. تور روایی (۹۵) و تکمیل onboarding (۲۷/۴۴) با محتوای واقعی؛ کارت‌های اشتراک محتوا در صورت نیاز.
5. «خواندن آفلاین» (۹۸) فقط برای بسته‌ی محتوای عمومی انتخاب‌شده: مدل نسخه/انقضا/حذف، فعال‌سازی با اقدام صریح، عدم کش `/api/*` یا صفحه‌ی خصوصی/سبد/اعلان/احراز هویت؛ ADR امنیتی + تست Service Worker (E7).

**پذیرش/تست:** تست مجوز/نقش و IDOR برای draft/preview؛ تست زمان‌بندی با Hangfire/Outbox؛ تست diff/restore و concurrency؛ تست آفلاین شامل عدم نشتی داده‌ی خصوصی و حذف بسته؛ تست SEO/prerender/ساختار داده؛ screen reader/کیبورد/چاپ؛ عدم افت بودجه.

### فاز E7 — پلتفرم، امنیت، رسانه، هم‌روندی و عملیات

**زیربرش E7.1 — داده، رسانه و هم‌روندی**
1. Feature Flags کامل (۸۴) و اتصال آن به قابلیت‌های جدید/آزمایشی؛ پیش‌فرض خاموش، audit، kill-switch.
2. Outbox/Hangfire (۱۰۸): سیاست retention/purge، عملیات DLQ/replay، تفکیک worker در صورت نیاز، متریک تأخیر/عمر پیام، تست idempotency و failure injection؛ جزئیات فعلی (schema/queue/UTC/retry/WorkerCount) و هشدار `VeloraCartRedisFallback` حفظ شوند.
3. Media Pipeline (۱۰۹، ۱۱۶): presigned upload اختیاری، پردازش پس‌زمینه از طریق Outbox/Hangfire، حذف EXIF با تست، واریانت‌های thumb/card/hero، blurhash/رنگ غالب امن، AVIF تنها پس از سنجش، حفظ quarantine/ClamAV/fail-fast/local/S3 guards.
4. قفل خوش‌بینانه (۱۲۱): پوشش یکدست خودرو/آگهی/محتوا/تنظیمات با ETag/If-Match/version، پاسخ 409/412 با Problem Details و UI حل تعارض؛ تست دو نوشتن هم‌زمان.
5. انتشار زمان‌بندی‌شده (۱۲۲) با Outbox/Hangfire؛ UI کامل گذارها/دلیل رد در صورت نیاز؛ کش هوشمند (۱۲۳) فقط داده‌ی عمومی با invalidation رویدادمحور؛ migration بدون قطعی (۱۲۴) با expand/contract، backfill دسته‌ای، feature flag و runbook/rollback.

**زیربرش E7.2 — امنیت، هویت و بلادرنگ**
6. ادامه‌ی Defense in Depth (۱۱۰): ماتریس مجوز/IDOR، DAST، بررسی وابستگی/SBOM، تست آپلود مخربی، مدیریت/چرخش راز، پایش تلاش‌های ناموفق؛ بدون کاهش CSP/هدرها/rate limit/audit.
7. Observability (۱۱۱): تأیید واقعی scrape/firing Prometheus/Alertmanager در staging، RUM بدون PII (web-vitals)، داشبورد SLO، هشدار queue/media و retention/purge Hangfire؛ هر ادعا فقط با شواهد اجرا.
8. SSE احراز‌هویت‌شده (۱۱۲) برای اعلان/وضعیت با heartbeat، `Last-Event-ID`، reconnect/backoff، جداسازی کاربران و fallback polling؛ بدون WebSocket سنگین در MVP.
9. Passkey (۱۱۹) پس از تثبیت auth/بازیابی حساب: WebAuthn، مدیریت دستگاه، fallback، rate limit، تست virtual authenticator؛ در صورت نبود منبع/زمان به فاز بعد منتقل شود.

**زیربرش E7.3 — کیفیت، CI و بار**
10. CI Guardian (۱۲۵): required checks/branch protection، سرویس‌های e2e در CI، artifact/گزارش، nightly/flaky، secret scanning/SBOM؛ بدون کاهش آستانه و با ذکر صادقانه‌ی اینکه e2e روی GitHub هنوز اجرا نشده است.
11. Load Test (۱۲۶): سناریوی k6 با seed واقعی‌نما، endpoints کاتالوگ/جست‌وجو/جزئیات/آگهی/auth، محیط staging، threshold کالیبره‌شده و artifact؛ بدون فشار production/PII.
12. Quality Report (۸۵)، Effect Inspector (۸۸)، Staff Cockpit (I-14) و مرکز شفافیت (I-15 در صورت باقی‌ماندن): خروجی‌های قابل رصد با commit/محیط/محدودیت.

**پذیرش/تست:** تست‌های هم‌روندی/IDOR/آپلود مخرب/EXIF؛ تست SSE (نشتی بین کاربران، reconnect)؛ تست Outbox failure/retry/DLQ؛ تست migration روی داده‌ی seed و rollback؛ اجرای واقعی staging برای scrape/firing و k6 و ثبت artifact؛ تست Media pipeline با S3/local و guard تولیدی؛ عدم ذخیره‌ی راز در لاگ/تجمیع؛ صفر serious/critical axe؛ بودجه‌ی حجم.

### فاز E8 — گزینه‌های پیشرفته‌ی گیت‌دار (C5/C6)

**فقط پس از تصویب صریح:** ADR-010 (AI)، ADR-011 (3D/AR/محتوای مجوزدار)، ADR-018 و گیت‌های C5/C6؛ وجود مدل/ویدئوی مجوزدار و بودجه؛ تیم/زمان؛ ارزیابی کیفیت و هزینه.

**اقلام:** ۲۱/۹۹ (3D با پوستر)، ۲۹/۷۴/۹۷ (AI با RAG/ارجاع)، ۳۴ (Configurator)، ۴۳ (همکاری بلادرنگ)، ۴۵ (روایت ۳D)، ۵۳ (برش لایه‌ای)، ۶۸ (AR)، ۷۰–۷۱ (عمق/نور)، ۷۸ (مشابه‌یابی بصری)، ۷۹ (Scene Builder)، ۱۲۰ (جست‌وجوی ترکیبی)، ۱۱۵ (ویدئوی اسکرولی). موارد ۳۱، ۱۰۱، ۱۰۲، ۱۰۴، ۱۱۳، ۱۱۴ در صورت عدم توجیه محصولی حذف/تعویق می‌مانند.

**الزامات هر قابلیت:** poster/fallback قبل از بارگذاری سنگین؛ dynamic import و lazy؛ سقف هزینه/نرخ/حجم؛ عدم PII/VIN/داده‌ی مشتری در AI؛ ارزیابی مجموعه‌ی فارسی/زبان؛ kill-switch و پرچم؛ تست دستگاه واقعی/مرورگر؛ حریم و رضایت؛ ثبت مصوبه‌ی گیت. **خروجی:** تصمیم مکتوب برو/نرو با شواهد؛ در نبود شواهد، قابلیت در حالت تعویق می‌ماند.

### فاز E9 — انتشار مرحله‌ای، سخت‌سازی و تحویل

**کارها**
1. انتشار با Feature Flag (داخلی ← staff ← درصد محدود ← عمومی) و داشبورد SLO/خطا/بازخورد؛ kill-switch و runbook بازگشت.
2. بازبینی دستی نهایی: screen reader، Firefox/Safari، RTL/LTR، ۲۰۰٪ زوم، کنتراست، کاهش حرکت، چاپ اسناد/بروشور، PWA آفلاین امن.
3. اجرای واقعی Quality Report روی commit نهایی (build/test/size/axe/visual/contrast/Lighthouse/e2e در CI در صورت دسترسی) و ثبت محدودیت‌ها؛ به‌روزرسانی `development-plan.md`، `g1-readiness.md` و ADRها.
4. بررسی بازخورد کاربران/پشتیبانی و حذف/خاموش‌کردن افکت‌های کم‌ارزش؛ عدم افزودن قابلیت جدید در این فاز بدون گیت.

**پذیرش:** همه‌ی گیت‌های فازهای MVP+ سبز با شواهد؛ هیچ ادعای CI سبز/تولید/ابر/PSP/حقوقی بدون اجرای واقعی؛ نقشه‌ی بازگشت و مالک مشخص؛ مستندات و لینک‌ها/فرمت تمیز.

---

## ۸. برش پیشنهادی MVP+، سنجش و صداقت اجرایی

### ۸.۱ برش حداقلی ارزش‌محور (پیشنهادی، نه تعهد)

اگر بخواهیم از این ۱۲۷ مورد یک برش کوچک و کم‌ریسک بسازیم که تجربه را محسوس بهتر کند و وارد تله‌ی «همه‌ی افکت‌ها» نشود:

1. **E0 حداقلی:** ADRهای Experience/Feature Flag/Privacy + قالب Quality Report + Storybook Experiment Lab.
2. **E1:** کلید حالت آرام (۸۶)، نگهبان کنتراست (۸۱)، تراکم دلخواه (۶۴)، سطح کیفیت پویا (۳۰) و ساماندهی تم/نور موجود (۹۱) + شفافیت کوکی‌ها (I-15).
3. **E2:** Toast/Undo امن (۲۶/۶۱)، Button state machine (۱۴)، فرم پیشرفته/پیش‌نویس (۲۸/۱۰۷)، Skeleton کامل‌تر (۹)، Reveal فارسی‌ایمن (۲/۶) و Motion Director (۸۷)؛ بهبود View Transition (۲۰).
4. **E3:** Command Palette یکپارچه (۸/۳۹)، حالت بدون نتیجه‌ی مفید (۶۶)، لینک‌پذیر کردن نماها (۹۳)، حافظه‌ی دقیق (۱۰۶) و جست‌وجوی چیپ‌محور فارسی (I-13).
5. **E4 سبک:** مقایسه‌ی فقط تفاوت‌ها (I-08)، خلاصه‌ی مقایسه‌ی ساده (۷۶)، توضیح نمودار/داده (۷۷)؛ I-03/I-05/I-01 فقط اگر داده‌ی واقعی/فرض‌های تأییدشده آماده باشد.
6. **E7 حیاتی:** عملیات Outbox/DLQ (۱۰۸)، حداقل بهبود Media pipeline (۱۰۹: EXIF/واریانت/رنگ غالب)، قفل خوش‌بینانه‌ی یکدست (۱۲۱)، انتشار زمان‌بندی‌شده (۱۲۲)، و گیت‌های CI/بار/پایش با شواهد واقعی (۱۲۵/۱۲۶/۱۱۱).

**خارج از برش MVP+:** ۳D/AR/Configurator/Globe، AI/چت/RAG/جست‌وجوی معنایی، CMS/مقاله/آفلاین محتوا، همکاری بلادرنگ، Passkey (تا تثبیت auth)، افکت‌های صوتی/وب‌کم/چرخش گوشی، گیمیفیکیشن، زوم بی‌نهایت، حوض آینه و ویدئوی اسکرولی. این‌ها یا به گیت C5/C6/C2 وابسته‌اند یا ارزش محصولی/هزینه‌ی توجیه‌پذیری ندارند.

### ۸.۲ معیارهای سنجش و پذیرش (برای هر فاز)

| حوزه | معیار پذیرش | روش تأیید | ادعای مجاز |
|---|---|---|---|
| دسترس‌پذیری | axe بدون serious/critical در مسیرهای هدف؛ پیمایش کامل کیبورد؛ بازگشت/تله‌ی فوکوس درست؛ `aria-live` برای تغییرات پویا؛ کنتراست AA؛ پشتیبانی ۲۰۰٪ زوم؛ توقف حرکت (WCAG 2.2.2) و جایگزین کشیدن (WCAG 2.5.7) | تست‌های automated موجود + بازبینی دستی صفحه‌خوان/Firefox/Safari (تا زمانی که انجام نشده، «تأییدنشده») | فقط برای همان commit/محیط/سناریوی اجراشده |
| عملکرد و حجم | عدم کاهش بودجه‌های فعلی (JS گزیپ ۳۸۰KiB، CSS گزیپ ۶۰KiB، largestAsset ۲۲۰KiB)؛ حداکثر یک افکت سنگین در viewport؛ توقف خارج از دید/تب پنهان؛ CLS ناشی از تجربه‌های جدید صفر | `size-budget`، Lighthouse/تست‌های محلی، throttle در Playwright/دستگاه واقعی؛ RUM فقط پس از E7 | عدد محلی/آزمایشگاه vs میدانی تفکیک شود؛ هدف ۶۰fps ادعای تضمینی نیست |
| حریم خصوصی | بدون Web Storage/raw HTML؛ بدون PII/VIN/متن جست‌وجو/ایمیل در URL/لاگ/engagement/تحلیل؛ حداقل k برای تجمیع؛ رضایت/retention برای تحلیل‌ها؛ حذف/خروج آسان | `lint:forbidden`، بازبینی کد، تست‌های امنیتی، بازبینی Legal در صورت نیاز | بدون ادعای انطباق حقوقی تا تأیید مشاور |
| امنیت | مجوز سمت سرور/use case؛ تست IDOR/نشتی نقش؛ rate limit/idempotency/audit؛ آپلود امن؛ عدم راز در repo/log/state؛ حفظ Startup Guard/fail-fast | تست‌های integration/architecture، DAST/IDOR در staging، بازبینی | فقط نتیجه‌ی تست واقعی؛ Docker/WSL فعلی محدودیت است |
| داده و صداقت | هر عدد منبع/تاریخ/نمونه/فرض دارد؛ داده‌ی گمشده صریح؛ بدون آگهی/نظر/قیمت جعلی؛ تفکیک seed از داده‌ی واقعی | تست واحد محاسبات/قرارداد + بازبینی محتوا | «تخمین/نمونه» نه «ارزش‌گذاری/تضمین» |
| کیفیت و CI | تست‌های واحد/یکپارچگی/معماری/فرانت/ویژوال/کیبورد/چاپ/PWA؛ لینک‌ها و فرمت؛ گزارش با commit/محیط | اجرای واقعی دستورها؛ CI فقط روی commit اجراشده | آخرین CI سبز روی `c5f12d2` (run `48981884915`)؛ HEAD فعلی تأییدنشده؛ `e2e` هرگز روی GitHub اجرا نشده |

### ۸.۳ وضعیت تأیید این دور

- **نوع کار:** تحلیل سند ورودی + تطبیق با مخزن + نگارش این سند؛ **هیچ کد محصولی تغییر نکرده و هیچ تست محصول/مرورگر/CI/ابر/PSP اجرا نشده است**.
- **گیت مستندات:** `git diff --check` و `link-check` باید پس از نهایی‌شدن سند اجرا و نتیجه‌ی آن در گزارش تحویل ثبت شود؛ تا آن زمان ادعای «تمیز» نکنیم.
- **مبنای مخزن:** `main` در `5af7cbd` (بدون push)؛ آخرین CI سبز روی `c5f12d2`؛ `e2e` روی GitHub اجرا نشده است.
- **محدودیت‌های محیطی که ادعا را محدود می‌کنند:** Docker daemon/WSL در دسترس نیست (Compose/nginx/Prometheus scrape/firing Alertmanager و تأیید نام خروجی متریک‌های هم‌خانواده تأییدنشده)؛ Git Bash نیست؛ SMTP واقعی/SPF/DKIM/DMARC، بازبینی دستی صفحه‌خوان/Firefox/Safari، پوشش کامل Storybook، اجرای محلی action مربوط به SBOM، k6/perf-smoke، retention/purge/dashboard/تفکیک worker در Hangfire، آماده‌سازی schema محیط واقعی، مهاجرت رسانه‌ی قدیمی و storage اثبات مالی همچنان باز هستند.
- **مسدود/نیازمند تصمیم بیرونی:** cloud apply/PITR، PSP، Legal، داده/رسانه‌ی مجوزدار، KPI و بودجه؛ هیچ‌کدام در این سند «انجام‌شده» فرض نشده‌اند.

---

## ۹. ریسک‌ها، وابستگی‌ها و خارج از دامنه

### ۹.۱ ریسک‌های اصلی و پاسخ

| ریسک | احتمال/اثر | پاسخ پیشنهادی | مالک/گیت |
|---|---|---|---|
| تورم دامنه از ۱۲۷ ایده و تبدیل شدن به بازنویسی | بالا/بالا | برش MVP+، اولویت P0/P1، فازهای گیت‌دار؛ هیچ migration به Next/Nest/Prisma/BullMQ/Meilisearch | مالک محصول + ADR |
| افت عملکرد/باتری با ذرات/3D/ویدئو | متوسط/بالا | Effect Registry، حداکثر یک افکت سنگین، opt-in، توقف خارج از دید، بودجه‌ی حجم، fallback استاتیک | E1/E2/E5 + CI size/Lighthouse |
| شکستن دسترس‌پذیری با تایپوگرافی فارسی/حرکت/Drag | بالا/بالا | Word/Line Reveal نه حرف‌به‌حرف، calm سراسری، جایگزین کیبورد برای Drag/کشیدن، تست axe/کیبورد/صفحه‌خوان | هر فاز؛ گیت E1/E2 |
| نشت حریم در تحلیل/AI/آفلاین/SEO | متوسط/بالا | عدم PII/VIN/متن جست‌وجو، k-حریم، ADR حریم/آفلاین، بسته‌ی عمومی فقط با اقدام صریح، تست SW | E0/E6/E7 + Legal |
| داده‌ی ناکافی/غیرمجوزدار برای TCO/گذرنامه/نبض بازار | بالا/بالا | برچسب seed/تخمین/تاریخ، داده‌ی گمشده صریح، عدم ادعای رسمی؛ توقف تا مجوز/داده | E4 + Legal/Data |
| ناهم‌روندی/از دست رفتن نوشتن در admin | متوسط/بالا | standardization `xmin`/ETag/If-Match، تست هم‌روندی، UI حل تعارض، audit | E7 |
| صف Outbox/Hangfire و عملیات DLQ | متوسط/متوسط | حفظ تنظیمات فعلی، retention/purge، replay کنترل‌شده، متریک/هشدار، failure injection | E7 |
| CI تأییدنشده روی HEAD و محیط محدود | بالا/متوسط | اجرای صادقانه‌ی دستورها/CI در دسترس، ثبت commit/محیط، عدم ادعای سبز برای اجرای قدیمی، staging جدا | E0/E9 |
| وابستگی به کتابخانه/مدل/فونت گران یا غیرمجاز | متوسط/بالا | CSS-first، فونت/مدل/ویدئوی مجوزدار، lazy import، ADR و بودجه؛ بدون نصب انبوه | E5/E6/E8 |

### ۹.۲ تصمیم‌های باز و وابستگی‌های بیرونی

- **مالک محصول:** کدام P1ها وارد MVP+ شوند؛ آیا CMS/مقاله در C2 فعال است؛ آیا 3D/AR/AI اصلاً در افق محصول هستند؛ نقش‌ها/تفکیک بازبین انتشار.
- **Legal/Data:** مجوز رسانه، داده‌ی بازرسی/سرویس/تاریخچه، حریم تحلیل‌ها/آفلاین/AI، شرایط نمایش قیمت/TCO.
- **زیرساخت/امنیت:** دسترسی staging برای Docker/Prometheus/Alertmanager، S3 واقعی، SMTP واقعی/دومین، backup/PITR، PSP.
- **تیم/بودجه:** ظرفیت اجرای E0–E7 و هزینه‌ی مدل/رسانه/AI در E8.

### ۹.۳ خارج از دامنه یا رد‌شده در این مرحله

- **مهاجرت پشته:** Next.js/RSC، NestJS/Prisma/BullMQ/Pino، Meilisearch، Tailwind/shadcn/Radix، Motion/GSAP/R3F/ECharts به‌صورت پیش‌فرض رد می‌شوند؛ فقط با ADR و اثبات بودجه/نیاز.
- **ذخیره‌سازی مرورگر:** localStorage/sessionStorage/IndexedDB ممنوع؛ جایگزین‌ها کوکی SameSite، URL، حافظه‌ی SPA و سرور با مجوز/TTL هستند.
- **پیش‌فرض «همه‌ی افکت‌ها روشن»:** رد؛ پیش‌فرض calm/secure، افکت‌های سنگین opt-in.
- **موارد نامنطبق/کم‌ارزش:** کره‌ی ۳D، حوض آینه، زوم بی‌نهایت، گیمیفیکیشن، واکنش به صدا، درگاه ورود سینمایی، 3D Globe و مشابه‌ها در MVP+ نیستند؛ در صورت کمپین برند فقط با مصوبه/بودجه/fallback.
- **گیت‌دار:** AI (۲۹/۷۴/۷۸/۱۲۰)، 3D/AR/Configurator/Scroll-3D (۲۱/۳۴/۴۵/۶۸/۶۹/۷۰/۷۱/۷۹/۹۹/۱۱۵)، CMS/آفلاین محتوا (۲۲/۴۹/۵۲–۵۸/۹۲/۹۸)، همکاری بلادرنگ (۴۳)، Passkey (۱۱۹) تا تحقق پیش‌نیازها و ADRها اجرا نمی‌شوند.

---

## ۱۰. جمع‌بندی و پیشنهاد اجرایی

1. **سند مبدأ را نباید مستقیماً اجرا کرد:** فرض‌های پشته‌ای، دامنه‌ی عمومی، Web Storage، Next/Prisma/Meilisearch/BullMQ و «همه‌چیز روشن» با VELORA ناسازگارند؛ اما هسته‌ی آن (کشف، مقایسه، دسترس‌پذیری، حرکت کنترل‌شده، Outbox/رسانه/انتشار/پایش) ارزشمند و قابل تطبیق است.
2. **VELORA از قبل بخش زیادی را دارد:** ۱۱ مورد «موجود» و ۴۱ مورد «جزئی» یعنی مسیر درست «تکمیل و یکپارچه‌سازی» است، نه بازسازی. تمرکز اولیه روی P0ها (جست‌وجوی بدون نتیجه‌ی مفید، حالت آرام، نگهبان کنتراست، Outbox/امنیت/پایش/CI/ADR) و سپس P1های کم‌ریسک (Toast/Undo، فرم‌ها، Command Palette، لینک‌پذیری نما، Media/Concurrency) بیشترین بازده را دارد.
3. **ترتیب پیشنهادی:** E0 (حاکمیت/ADR/Feature Flag) ← E1 (calm/کنتراست/تراکم/تم) ← E2 (بازخورد/فرم/حرکت پایه) ← E3 (کشف/جست‌وجو/URL) ← E7 حیاتی (Outbox/Media/Concurrency/CI) ← E4 (داده/تصمیم) ← E5 (هویت بصری اختیاری) ← E6/E8 فقط با گیت.
4. **پنج اقدام بعدی اگر فقط یک اسپرینت وقت داریم:** (الف) ثبت ADR/طرح Feature Flag و قالب Quality Report؛ (ب) کلید حالت آرام + نگهبان کنتراست + تراکم؛ (ج) Toast/Undo امن + Button state machine + فرم پیش‌نویس؛ (د) حالت بدون نتیجه‌ی مفید + Command Palette یکپارچه + URL state؛ (ه) تست‌های هم‌روندی/Outbox/Media و اجرای واقعی Quality/CI.
5. **محدودیت صداقت:** این سند یک تحلیل/نقشه راه است؛ هیچ قابلیت جدیدی در این دور پیاده و هیچ تست محصول/CI/ابر/PSP/حقوقی اجرا نشده است. هر گام اجرایی بعدی باید با شواهد همان commit/محیط و بدون کاهش گیت‌های کیفیت گزارش شود.
