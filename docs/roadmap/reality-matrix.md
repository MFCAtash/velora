# ماتریس واقعیت VELORA — ۱۲۷ قابلیت و ۲۰ ایده

> **مبنا:** `HEAD` (`06d0c90`) شامل دستیار آگهی فروشنده و صف بازبینی staff (I-20: بک‌اند Commerce، SDK/فرم گام‌به‌گام، پیش‌نویس سرور، صف `#admin-seller-queue` و تست `seller`) و پیش از آن `73d5d62` (دلیل رد ساخت‌یافته و جست‌وجوی مقاله)، `5fed6d5` (کاوشگر عملیات staff)، `0b2f1da` (اتصال UI به endpointهای تصمیم F6A)، `3b53f71` (پنل مدیریت محتوای تحریریهٔ کارکنان و تست `admin-content`)، `2a4428c` (بک‌اند F6A)، `7a1775f`، `7b13695`؛ پیش‌تر `0868322`، ADRهای ۰۳۳ تا ۰۳۹، `5ecb60d`، بستهٔ D1/D2/D3/P1/P2/C1/C3، فاز Lighthouse محلی/اصلاح پوسته و هیدریشن، و تکمیل Quality Suite/آماده‌سازی CI — تاریخ به‌روزرسانی: ۲۰۲۶-۱۲-۲۹. commit مستندات پس از `06d0c90` فقط مستندات را تغییر داده است.
> **دامنه:** ۱۲۷ قابلیت کاتالوگ [`premium-web-experience-upgrade.md`](premium-web-experience-upgrade.md) و ۲۰ ایده‌ی `I-01` تا `I-20`، با تخصیص فاز [`premium-web-experience-master-roadmap.md`](premium-web-experience-master-roadmap.md) §۵.۲ تا §۵.۶.
> **صداقت گزارش:** این ماتریس شواهد **کد، تست محلی و مستند** را از هم جدا می‌کند. هیچ ردیفی «تأیید CI» یا «تأیید staging/production» را ادعا نمی‌کند مگر همان‌جا صریحاً گفته شود که تأییدنشده است. «موجود» یعنی شواهد کد/تست/مستند در repo هست، نه تأیید runtime واقعی.

## ۱. خلاصه‌ی مدیریتی

- **حاکمیت F0 (ADRها):** ADRهای ۰۳۳ تا ۰۳۹ نوشته و در `0868322` ثبت شدند: Feature Flags، ماژول Content/نسخه‌دهی، Offline Public Pack، واریانت مدیا/رنگ غالب/BlurHash/EXIF، سیاست داده‌ی صادق و k-حریم، Realtime/SSE (معوق) و Passkey/WebAuthn (معوق). ADRهای ۰۳۳–۰۳۶ «پذیرفته‌شده با یادداشت وضعیت پیاده‌سازی» و ۰۳۷ «سیاست داده/حریم F6A» و ۰۳۸/۰۳۹ «پیشنهادی/معوق تا F6C، پیش‌فرض خاموش» هستند.
- **پیشرفت واقعی نسبت به `5af7cbd`:** در frontend، F1/F2/F3/F4-سبک و F5A (کنترل‌های مشترک، Toast/Undo، Button FSM، Skeleton، فرم‌ها/پیش‌نویس، Dialog، Reveal/Motion Director/Experiment Lab، Focus/Calm/Density، Privacy Center، Command Palette/URL state، نقوش هویت بصری) و در backend، Platform (Feature Flags و Outbox ops)، Content (مقاله/نسخه/انتشار/زمان‌بندی/بسته‌ی آفلاین) و Catalog F5B (واریانت مدیا/EXIF/رنگ غالب/BlurHash/انتشار زمان‌بندی‌شده) اضافه شده‌اند.
- **پیشرفت آماری:** ۳۱ مورد «موجود» (۳۰ پیش از `3b53f71`؛ ۳۰ در `dccbff0`؛ قبلاً ۲۵)، ۳۹ مورد «جزئی» (۴۰ پیش از `3b53f71`؛ ۴۰ در `dccbff0`؛ قبلاً ۴۳)، ۳۲ مورد «نیست» (قبلاً ۳۴)؛ «تعویق» ۱۸ و «نامنطبق» ۷ بدون تغییر. ارتقای این دور: ردیف ۱۱۸ (Version History) با UI تاریخچه/تفاوت/بازگردانی و ردیف‌های ۱۲۲/I-14 (به‌روزرسانی شواهد صف تحریریه و بازیابی تعارض)؛ پیش‌تر F5 (D1/D2، پرچم‌های عمومی/ادمین) و F6 (C1/C3/D3). در `566075f` تنها وضعیت ردیف ۱۲۵ (CI Guardian) از «موجود» به «جزئی» تصحیح شد چون اجرای واقعی CI برای `HEAD` هنوز تأییدنشده است.
- **شکاف‌های مهم باقی‌مانده:**
  1. **پیش‌فرض امن تجربه:** `defaultPreset` در `experienceConfig.ts` هنوز `showcase` است (نه `calm`)؛ `densityIds` فقط `comfortable` و `compact` دارد (بدون `spacious`).
  2. **Feature Flags:** backend کامل و تست‌شده است؛ P1 (store حافظه‌ای TTL ۱۵ثانیه‌ای، fail-closed، بدون Web Storage، `FeatureGate`) و P2 (پنل ادمین فقط allowlist عمومی با ETag/If-Match و مدیریت ۴۰۹/۴۱۲/۴۲۸) اضافه شدند. `content.articles`/`content.offline-pack` با مصوبهٔ محصول در `5ecb60d` seed روشن‌اند و `decision.compare`/`decision.tco`/پرچم‌های خصوصی 6C پیش‌فرض خاموش‌اند. گیت پرچم‌های Content در UI است و endpointهای عمومی Content خودشان آن را enforce نمی‌کنند.
  3. **Content/Offline:** C1 (فهرست مقالات، خوانندهٔ بلوک‌های ساخت‌یافته، SEO/JSON-LD، progressbar مطالعه) و C3 (بستهٔ opt-in با کش اختصاصی `velora-offline-pack-*`، ذخیره/حذف/fallback مقالهٔ ذخیره‌شده، حفظ کش در activate و بدون کش `/api/*`) پیاده و تست محلی شده‌اند؛ UI مدیریت محتوای کارکنان در `#admin-content` (صف فیلترشونده، ساخت/ویرایش بلوک ساخت‌یافته با اعتبارسنجی هم‌قاعدهٔ سرور، ارسال برای بررسی/انتشار/بازگرداندن/زمان‌بندی/لغو زمان‌بندی/بایگانی، پیش‌نمایش کارکنان، تاریخچه/تفاوت/بازگردانی، نقش‌محوری و بازیابی تعارض ETag) اضافه و در `admin-content.spec.ts` تست محلی شد؛ `content.reading` تکمیلی (Time Lens/حاشیه‌نویسی)، Content Tiling و دلیل رد ساخت‌یافته باقی است.
  4. **رسانه:** واریانت‌ها، حذف EXIF/GPS، رنگ غالب و BlurHash در backend پیاده و با S3 جعلی تست شده‌اند؛ مصرف UI آن‌ها (srcSet واریانت‌ها، رنگ غالب امن `#RRGGBB`، placeholder کلاینتی BlurHash در کارت/QuickView/گالری) در `media-metadata.spec.ts` تست محلی شده است؛ runtime واقعی S3 و نگهبان کنتراست خودکار رنگ غالب تأییدنشده است.
  5. **موارد گیت‌دار 6C:** SSE، Passkey، Hybrid Search، AI Assistant، 3D/AR/Configurator و Analytics حریم‌محور همچنان پیش‌فرض خاموش/معوق‌اند؛ ADR-038/039 فقط پیشنهادی‌اند.
  6. **F4 سنگین عمداً پیاده نشده:** Tilt/Magnetic/Parallax/Horizontal Scroll، Haptic/Device Tilt، Motion Editor، Live Calligraphy، Generative Girih و تور ۳۶۰ کالیبره؛ `Viewer360` فقط چرخش تقریبی از عکس است.
  7. **F6 داده/تصمیم:** F6A اضافه شد: بک‌اند قطعی `DecisionCalculator` + endpointهای پرچم‌دار (`decision.tco`/`decision.compare`/`decision.evidence` با `404 decision.feature_disabled` و کش ۳۰ثانیه‌ای) و فرانت‌اند شامل کاوشگر TCO، دستیار مقایسه (امتیاز وزنی با پوشش، پراکندگی قیمت/قدرت با جدول جایگزین، تریم‌یار قیدمحور با دلیل رد، بودجهٔ معکوس با بازهٔ ±۲ واحد درصد، کارت تصمیم با QR) و گذرنامهٔ شواهد («چرا این نشان؟»). D3 (مقایسهٔ فقط تفاوت‌ها، خلاصه/بهترین مقدار/دادهٔ نامشخص، URL `ids`/`diff`، کپی لینک و QR) از قبل موجود است. شکاف‌ها: دادهٔ مصرف انرژی/قیمت واقعی در کاتالوگ نیست (TCO و پراکندگی دادهٔ ناموجود را صادقانه گزارش می‌کنند)، UI فعلاً محاسبهٔ محلی هم‌فرمول انجام می‌دهد و endpointها را مصرف نمی‌کند، وزن‌ها/قیدها در URL ذخیره نمی‌شوند، DNA نسبی سگمنت، نبض بازار، «این یا آن» مستقل، مسیر راهنما، گراف شبکه، مدل رویداد/hash-chain گذرنامه و کارت سمت‌سرور «نیست»؛ هشدارها/اعلان‌ها «جزئی» است. سیاست k-حریم در ADR-037 پذیرفته شده اما تجمیع نبض بازار پیاده نشده است.
  8. **F7 و شواهد بیرونی:** قالب و گزارش‌های واقعی Quality Report در `docs/quality/` موجود است، فاز Lighthouse محلی روی `0216e69` با **۲۸/۲۸ PASS** (۷ مسیر × fa/en × mobile/desktop؛ آستانه‌های چهارگانه و LCP/CLS/TBT بدون کاهش) ثبت شده و در `566075f` جاب `web-quality` همهٔ ۱۶ spec مستقل از پلتفرم، reporterهای شرطی CI (HTML/JUnit با پوشه‌های جدا) و آپلود آرتیفکت `web-quality-artifacts` آماده شد؛ اما اجرای واقعی CI (web-quality/e2e/lighthouse/backend) برای `HEAD` تأییدنشده است (آخرین CI سبز مستندشده `c5f12d2`، run `48981884915`)، آزمون بار کالیبره (`k6`)، تاریخچهٔ درون‌برنامه‌ای/گزارش نهایی F7 و e2e روی GitHub نیست و e2e هرگز روی GitHub اجرا نشده است.
- **تأییدهای محلی F3 مدیریت محتوای کارکنان (روی `3b53f71`):** `admin-content.spec.ts` **۷/۷** (صف/فیلتر، ساخت/ویرایش/اعتبارسنجی، گردش بررسی/انتشار/زمان‌بندی/لغو/بایگانی، پیش‌نمایش، diff/restore، نقش `ContentEditor`، بازیابی تعارض ETag و axe صفر serious/critical در fa/en)؛ `web:quality` **۵۰۲/۵۰۲** (۲٫۸m شامل ۳۴ visual)، `quality:test` ۷۰/۷۰، `typecheck`/`lint`/`lint:css`/`lint:i18n`/`lint:forbidden` سبز، `web:build` + `sw.js`، `web:size` (JS ۲۹۴٫۹/۳۸۰، CSS ۳۸٫۶/۶۰، بزرگ‌ترین asset ۱۷۴٫۷/۲۲۰ KiB gzip) و `link-check`. جزئیات در [`reports/2026-12-29-3b53f71-local.md`](../quality/reports/2026-12-29-3b53f71-local.md). این‌ها تأیید محلی‌اند، نه CI/staging؛ تست با MSW و قرارداد آینه‌ای endpointهای واقعی است.
- **تأییدهای محلی F6A (روی `2a4428c` + commit فرانت‌اند F6A):** بک‌اند: `dotnet build Velora.slnx --no-restore` صفر هشدار/خطا، `dotnet format --verify-no-changes` تمیز، `DecisionCalculatorTests` ۲۰/۲۰، `CatalogDecisionApiTests` ۵/۵ (PostgreSQL محلی ۱۷.۱۲)، `Velora.ArchitectureTests` ۱۵/۱۵؛ فرانت‌اند: `decision-tools.spec.ts` ۷/۷ (شامل axe صفر serious/critical در fa/en، پرچم‌های خاموش پیش‌فرض، کیبورد وزن‌ها/قیدها/بودجه)، `typecheck`، `lint:i18n`، `lint:forbidden`، `lint:css` و `git diff --check` سبز؛ `web:quality` **۴۹۵/۴۹۵** (۲٫۷m شامل ۳۴ visual)، `quality:test` ۷۰/۷۰، `web:build`، `web:size` (JS ۲۸۳٫۶/۳۸۰، CSS ۳۸٫۱/۶۰، بزرگ‌ترین asset ۱۷۰٫۸/۲۲۰ KiB gzip) و `link-check` (۱۲۲ سند). جزئیات در [`reports/2026-12-29-f6a-local.md`](../quality/reports/2026-12-29-f6a-local.md). این‌ها تأیید محلی‌اند، نه CI/staging.
- **تأییدهای محلی I-20 (روی `06d0c90`):** بک‌اند: `dotnet build src/Host/Velora.Api/Velora.Api.csproj --no-restore` صفر خطا؛ `dotnet test tests/Velora.UnitTests/Velora.UnitTests.csproj --no-restore` **۶۴۱/۶۴۱** (شامل `SellerSubmissionTests` و `SellerSubmissionHandlerTests` و `ResourceAuthorizationTests` تازه)؛ `Velora.ArchitectureTests` **۱۵/۱۵** (مرز ماژول‌ها حفظ شد؛ Commerce به Catalog ارجاع نمی‌دهد). مایگریشن `20261229094022_AddSellerSubmissions` تولید شد اما **روی PostgreSQL واقعی اعمال/تست یکپارچگی نشد** (PostgreSQL محلی با اعتبارنامهٔ در دسترس `28P01` رد کرد). فرانت‌اند: `seller.spec.ts` **۶/۶** (مسیر مهمان + smart paste صریح + پیش‌نمایش، مسیر مشتری با پیش‌نویس سرور/بازیابی/آپلود/ترتیب/ارسال idempotent، قطع شبکه و replay با همان کلید + withdraw با `If-Match`، صف staff با فیلتر/شروع بازبینی/تأیید/رد با دلیل الزامی/درخواست تغییر/تعارض ETag، RBAC/ضد IDOR/۴۰۱، RTL فارسی + axe صفر serious/critical)؛ `route-a11y` مسیر `/sell` در fa/en و ۵ پالت روشن **۱۲/۱۲** (شروع اجرای کامل `route-a11y` در این دور انجام نشد)؛ `quality:test` **۷۰/۷۰** (شامل ثبت `seller` و `admin-cockpit` در CI و پوشش مسیر `/sell`)؛ `typecheck`، `eslint` هدفمند فایل‌های تغییریافته، `lint:css`، `lint:i18n`، `lint:forbidden`، `web:build` + `sw.js`، `web:size` (JS ۳۲۰٫۹/۳۸۰، CSS ۳۹٫۸/۶۰، بزرگ‌ترین asset ۱۸۵٫۴/۲۲۰ KiB gzip) و `link-check` سبز. UI با MSW و قرارداد آینه‌ای endpointها تست شد؛ اتصال UI به API واقعی و اجرای CI/staging تأییدنشده است. جزئیات در [`reports/2026-12-29-06d0c90-local.md`](../quality/reports/2026-12-29-06d0c90-local.md).
- **تأییدهای محلی مبنا (روی `566075f` برای فرانت‌اند/کیفیت و `dccbff0` برای بک‌اند):** تأیید وب/کیفیت: مجموعهٔ CI-مانند ۱۶ spec **۴۵۱/۴۵۱** (۱۴٫۷m با `CI=true`/`workers=1`)؛ `web:quality` **۴۸۵/۴۸۵** (۲٫۴m؛ شامل ۳۴ visual)، `web:quality:visual` **۳۴/۳۴** (۱۱٫۱s)، `web:quality:storybook` **۳۵/۳۵** (۱٫۳m)، `web:quality:pwa` **۳/۳** (۱۵٫۷s)، `quality:test` **۶۵/۶۵**، تأیید محلی reporter/آرتیفکت CI روی `button-state` **۱۵/۱۵** (۵۲٫۶s)؛ typecheck/lint/lint:css/lint:i18n/lint:forbidden سبز؛ گزارش Lighthouse محلی `0216e69` همچنان **۲۸/۲۸ PASS** (Performance ۹۹–۱۰۰، A11y ۱۰۰، BP ۹۶، SEO ۱۰۰؛ LCP ۲۴۲–۲۱۰۴ms، CLS ۰٫۰۰۰–۰٫۰۳۵، TBT ۰–۱۱۱ms) است و `build:ssg`/`ssr:check` (۱۳۴ مسیر، ۲۵۸ JSON-LD) روی `0216e69` سبز بود؛ `web:size` (JS 267.3/380، CSS 36.8/60، بزرگ‌ترین asset 165.1/220 KiB gzip)؛ `link-check` و `git diff --check`. تأیید بک‌اند (بدون تغییر کد بک‌اند در این دور؛ شواهد روی درخت `dccbff0` شامل `5ecb60d`): Release build با ۰ هشدار/۰ خطا، unit 532/532، architecture 15/15، integration هدفمند PlatformFeatureFlagApiTests 5/5 و ContentArticleWorkflowApiTests 8/8 روی PostgreSQL محلی ۱۷.۱۲؛ اجرای کامل مجموعهٔ integration در پنجرهٔ ۱۵ دقیقه‌ای تایم‌اوت شد و آخرین اجرای کامل تأییدشده 145/145 روی `d03fbd6` است. جزئیات و محدودیت‌ها در [`reports/2026-12-27-566075f-local.md`](../quality/reports/2026-12-27-566075f-local.md)، [`reports/2026-12-27-0216e69-local.md`](../quality/reports/2026-12-27-0216e69-local.md) و [`reports/2026-12-27-dccbff0-local.md`](../quality/reports/2026-12-27-dccbff0-local.md). این‌ها تأیید محلی‌اند، نه CI/staging.

## ۲. روش و راهنمای خواندن

### ۲.۱ ستون‌ها

| ستون | معنا |
|---|---|
| `#` | شماره‌ی کاتالوگ (۱ تا ۱۲۷) یا شناسه‌ی ایده (`I-01` تا `I-20`) |
| `قابلیت` | نام کوتاه قابلیت (عنوان کامل در کاتالوگ) |
| `اولویت` | P0 تا P3 مطابق تخصیص مرجع |
| `فاز هدف` | فاز اصلی F0 تا F7 مطابق ماتریس تخصیص مرجع (§۵.۲–§۵.۶) |
| `وضعیت فعلی` | یکی از «موجود»، «جزئی»، «نیست»، «تعویق»، «نامنطبق» |
| `شواهد کد` | فایل‌ها/ماژول‌های اصلی در repo (مسیر نسبی به ریشه) |
| `شواهد تست/سند` | تست‌های خودکار/Storybook یا سند مرتبط |
| `سطح تأیید` | `تست محلی`، `کد`، `مستند`، یا `—`؛ محدودیت‌های CI/staging در همان خانه یا ستون شکاف ذکر می‌شود |
| `شکاف اصلی` | مهم‌ترین کار باقی‌مانده یا محدودیت اثبات‌شده |
| `پرچم` | کلید کاتالوگ Feature Flags (ADR-033) که برای rollout/kill-switch مرتبط است؛ `—` یعنی پرچم اختصاصی ندارد. `content.articles`/`content.offline-pack` با مصوبهٔ محصول seed روشن‌اند؛ `decision.*` و ۶ پرچم خصوصی 6C پیش‌فرض خاموش‌اند |

### ۲.۲ تعریف وضعیت‌ها

- **موجود:** شواهد کد و تست محلی/مستند برای هسته‌ی قابلیت وجود دارد؛ شکاف‌های تکمیلی در ستون شکاف آمده است.
- **جزئی:** بخشی از قابلیت پیاده شده (مثلاً backend یا کامپوننت پایه) اما بخش اصلی تجربه/مصرف‌کننده/اعمال کامل نیست.
- **نیست:** شواهد پیاده‌سازی یافت نشد.
- **تعویق:** تصمیم محصولی/معماری برای تعویق تا تحقق گیت (C2/C5/C6/ADR)؛ ادعای پیاده‌سازی نیست.
- **نامنطبق:** خارج از MVP+ یا کم‌ارزش برای مارکت‌پلیس خودرو؛ فقط با مصوبه/بودجه/fallback.

### ۲.۳ تعریف سطح تأیید

- **تست محلی:** تست خودکار مربوطه در repo وجود دارد و در جمع‌بندی تأیید محلی (بخش ۱) اجرا شده است؛ این تأیید CI یا staging نیست.
- **کد:** کد وجود دارد اما تست اختصاصی اجراشده در این جمع‌بندی برای آن ثبت نشده است.
- **مستند:** فقط ADR/سند/ابزار مستندسازی وجود دارد.
- **—:** شاهدی برای پیاده‌سازی ثبت نشده است.
- **CI/staging:** هیچ ردیفی به‌صورت پیش‌فرض تأیید CI/staging ندارد؛ جاهایی که ادعای تاریخی CI هست (۱۲۵) یا تأیید staging لازم است (۱۱۱، ۱۲۴، ۱۲۶) صریحاً «تأییدنشده» علامت خورده‌اند.

### ۲.۴ اسناد مرجع و پیوندها

- کاتالوگ کامل: [`premium-web-experience-upgrade.md`](premium-web-experience-upgrade.md)
- نقشه راه و تخصیص فازها: [`premium-web-experience-master-roadmap.md`](premium-web-experience-master-roadmap.md)
- راهنمای اجرایی: [`premium-web-experience-implementation-guide.md`](premium-web-experience-implementation-guide.md)
- فهرست ADRها: [`docs/adr/README.md`](../adr/README.md) — به‌ویژه [`ADR-033`](../adr/ADR-033-feature-flags.md)، [`ADR-034`](../adr/ADR-034-content-module-versioning.md)، [`ADR-035`](../adr/ADR-035-offline-public-pack.md)، [`ADR-036`](../adr/ADR-036-media-variants-accent-blurhash-exif.md)، [`ADR-037`](../adr/ADR-037-data-honesty-privacy-k-anonymity.md)، [`ADR-038`](../adr/ADR-038-realtime-sse.md)، [`ADR-039`](../adr/ADR-039-passkey-webauthn.md)
- کیفیت فرانت‌اند: [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md)
- ماتریس مجوز: [`docs/security/permission-matrix.md`](../security/permission-matrix.md)
- آمادگی G1: [`docs/dod/g1-readiness.md`](../dod/g1-readiness.md)
- بدهی فنی: [`docs/engineering/tech-debt.md`](../engineering/tech-debt.md)
- Runbookهای مرتبط: [`outbox-relay.md`](../operations/runbooks/outbox-relay.md)، [`migration-job.md`](../operations/runbooks/migration-job.md)
- مجوز رسانه: [`docs/data/media-licensing.md`](../data/media-licensing.md)
- تصمیم‌های باز: [`docs/governance/open-decisions.md`](../governance/open-decisions.md) (رجیستر باز) و [`docs/discovery/decisions.md`](../discovery/decisions.md) (تصمیم‌های ثبت‌شده)

### ۲.۵ محدودیت‌های اثبات

- Docker/WSL در محیط محلی در دسترس نبود؛ اجرای compose (MinIO/Redis/Hangfire/observability) تأیید نشده است.
- PostgreSQL محلی قابل حمل برای تست‌های integration استفاده شد؛ S3 واقعی نه (تست‌ها با S3 جعلی‌اند).
- Lighthouse محلی روی `0216e69` (۲۸/۲۸ PASS)، مجموعهٔ CI-مانند Quality Suite روی `566075f` (۴۵۱/۴۵۱) و `web:quality` محلی (۴۸۵/۴۸۵ شامل axe/کیبورد/چاپ/visual/contrast/PWA/Storybook) اجرا شده‌اند، اما Lighthouse/axe/e2e در CI HEAD و روی هاست واقعی اجرا نشده‌اند؛ Visual فقط Windows/Chromium و محلی است.
- صفحه‌خوان واقعی، دستگاه واقعی موبایل، PSP/حقوقی/بودجه/KPI/staging/production تأیید نشده‌اند.

## ۳. جمع‌بندی آماری

### ۳.۱ وضعیت ۱۲۷ قابلیت (مقایسه با `0868322`)

| وضعیت | `0868322` | `dccbff0` | `566075f` | اکنون (`3b53f71`) | تغییر نسبت به `0868322` |
|---|---:|---:|---:|---:|---:|
| موجود | ۲۵ | ۳۰ | ۲۹ | ۳۱ | +۶ |
| جزئی | ۴۳ | ۴۰ | ۴۱ | ۳۹ | −۴ |
| نیست | ۳۴ | ۳۲ | ۳۲ | ۳۲ | −۲ |
| تعویق | ۱۸ | ۱۸ | ۱۸ | ۱۸ | ۰ |
| نامنطبق | ۷ | ۷ | ۷ | ۷ | ۰ |
| **جمع** | **۱۲۷** | **۱۲۷** | **۱۲۷** | **۱۲۷** | — |

### ۳.۲ توزیع فاز هدف (۱۲۷ قابلیت)

| فاز | تعداد قابلیت | دامنه‌ی کلیدی (شماره‌ها) |
|---|---:|---|
| F0 | ۱ | ۱۲۷ |
| F1 | ۱۰ | ۱۲، ۱۸، ۳۳، ۴۸، ۵۰، ۵۱، ۶۴، ۸۱، ۸۶، ۹۱ |
| F2 | ۱۱ | ۹، ۱۴، ۱۷، ۲۵، ۲۶، ۲۸، ۶۰، ۶۱، ۶۳، ۹۶، ۱۰۷ |
| F3 | ۸ | ۲، ۶، ۲۰، ۳۰، ۸۲، ۸۷، ۸۸، ۱۰۳ |
| F4 | ۱۷ | ۱، ۳–۵، ۱۵، ۱۶، ۱۹، ۴۰، ۴۶، ۴۷، ۶۷، ۶۹، ۷۳، ۸۰، ۸۹، ۹۰، ۱۱۶ |
| F5 | ۲۲ | ۷، ۸، ۱۰، ۲۷، ۳۶، ۳۹، ۴۴، ۶۲، ۶۵، ۶۶، ۸۴، ۹۳، ۱۰۶–۱۱۱، ۱۱۷، ۱۱۸، ۱۲۱، ۱۲۲، ۱۲۴ |
| F6 | ۵۵ | ۱۱، ۱۳، ۲۱–۲۴، ۲۹، ۳۱، ۳۲، ۳۴، ۳۵، ۳۷، ۳۸، ۴۱–۴۳، ۴۵، ۴۹، ۵۲–۵۹، ۶۸، ۷۰–۷۲، ۷۴–۷۹، ۸۳، ۹۲، ۹۴، ۹۵، ۹۷–۱۰۲، ۱۰۴، ۱۰۵، ۱۱۲–۱۱۵، ۱۱۹، ۱۲۰، ۱۲۳ |
| F7 | ۳ | ۸۵، ۱۲۵، ۱۲۶ |
| **جمع** | **۱۲۷** | — |

### ۳.۳ سطح تأیید ۱۲۷ قابلیت

| سطح تأیید | تعداد | توضیح |
|---|---:|---|
| تست محلی (شامل Storybook/backend/S3 جعلی/ابزار با یادداشت محدودیت) | ۶۶ | تست‌های unit/integration/Playwright/Storybook/PWA محلی در `dccbff0` اجرا شده‌اند؛ ردیف‌های دارای یادداشت «staging تأییدنشده» فقط تأیید محلی دارند |
| — | ۵۷ | عمدتاً «نیست/تعویق/نامنطبق» |
| مستند + ابزار | ۱ | ۸۵ (Quality Report — ابزار، قالب، گزارش‌های محلی `a468200` تا `566075f` و اتصال آماده‌ی آرتیفکت CI در `docs/quality/`؛ اجرای واقعی CI و تاریخچهٔ درون‌برنامه‌ای/گزارش نهایی F7 نیست) |
| مستند + CI تاریخی | ۱ | ۱۲۵ (آخرین CI سبز مستندشده `c5f12d2`؛ `HEAD` تأییدنشده؛ پوشش ۱۶ spec و آرتیفکت‌های `web-quality` در `566075f` محلی تأیید شده‌اند) |
| کد/اسکریپت — اجرای کالیبره تأییدنشده | ۱ | ۱۲۶ (k6) |
| مستند | ۱ | ۱۲۷ (ADRها) |
| **جمع** | **۱۲۷** | — |

### ۳.۴ جمع‌بندی ۲۰ ایده

| وضعیت | تعداد |
|---|---:|
| موجود | ۷ (I-01، I-07، I-08، I-10، I-11، I-15، I-20) |
| جزئی | ۹ (I-02، I-04، I-06، I-12، I-13، I-14، I-16، I-18، I-19) |
| نیست | ۴ (I-03، I-05، I-09، I-17) |
| **جمع** | **۲۰** |

## ۴. قابلیت‌های ۱ تا ۲۰ — بصری، حرکت و تعامل پایه

| # | قابلیت | اولویت | فاز هدف | وضعیت فعلی | شواهد کد | شواهد تست/سند | سطح تأیید | شکاف اصلی | پرچم |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Floating Particles & Golden Dust | P2 | F4 | جزئی | `src/Clients/web/src/components/identity/ParticleField.tsx` (preset goldenDust، DPR≤1.5، aria-hidden، ثبت در Motion Director)؛ `Home.tsx` | `quality-tests/identity.spec.ts`؛ `IdentityOrnaments.stories.tsx` | تست محلی | فقط preset goldenDust؛ lights/connected و کنترل opt-in کاربر در صفحات دیگر نیست؛ سقف «یک افکت سنگین» در همه صفحات audit نشده | — |
| 2 | Kinetic Typography | P1 | F3 | جزئی | `components/experience/Reveal.tsx` (word/line/mask، Stagger 40–80ms، متن کامل در DOM) | `storybook-experience-primitives.spec.ts`؛ `Reveal.stories.tsx` | تست محلی Storybook | در صفحات واقعی محصول مصرف نشده؛ فقط Storybook/آزمایشگاه | — |
| 3 | 3D Tilt Cards | P3 | F4 | نیست | — | — | — | عمداً پیاده نشده (F4 سبک)؛ نیازمند opt-in و خاموشی calm/Save-Data | — |
| 4 | Parallax Scrolling | P3 | F4 | نیست | — | — | — | عمداً پیاده نشده؛ فقط Hero/بنر با جایگزین ثابت مجاز است | — |
| 5 | Horizontal Scroll | P3 | F4 | نیست | — | — | — | عمداً پیاده نشده؛ کاروسل بومی scroll-snap با RTL/LTR | — |
| 6 | Smooth Section Transitions | P1 | F3 | جزئی | `Reveal.tsx` (Stagger)؛ توکن‌های motion در `styles.css` | `storybook-experience-primitives.spec.ts` | تست محلی Storybook | انتقال بخش‌ها در صفحات واقعی سیم‌کشی نشده؛ توکن‌های motion پراکنده‌اند | — |
| 7 | Mega Menu | P2 | F5 | نیست | — | — | — | ناوبری ساده Header کافی است؛ داده API/config، aria-expanded و آکاردئون موبایل نیست | — |
| 8 | Command Palette | P1 | F5 | موجود | `components/SiteCommandPalette.tsx` (Smart Paste صریح، کپی VIN، اعمال مشخصات، مسیرهای مقالات/آفلاین وابسته به پرچم)؛ `components/ui/CommandPalette.tsx` (Ctrl/Cmd+K، دیالوگ، تلهٔ فوکوس کامل) | `quality-tests/search-command.spec.ts`؛ `e2e/command-palette.spec.ts` | تست محلی | جست‌وجوی محصول/محتوا از API سرور، فرمان‌های تم/زبان/تنظیمات، اخیرها در کوکی و برچسب دسته کامل نیست؛ Smart Paste فقط با paste صریح در همین پالت است | — |
| 9 | Skeleton & Shimmer Loading | P1 | F2 | موجود | `components/ui/Skeleton.tsx` (۷ preset، تأخیر 180ms، aria-busy/status)؛ `media/blurhash.ts` + `useBlurhashPlaceholder.ts` (placeholder کلاینتی ۳۲×۳۲ با کش، fail-closed) در کارت/QuickView/گالری | `quality-tests/skeleton.spec.ts`؛ `storybook-skeleton.spec.ts`؛ `media-metadata.spec.ts`؛ `Skeleton.stories.tsx` | تست محلی | — | — |
| 10 | Smart Search | P0 | F5 | جزئی | `Catalog` FTS+pg_trgm+`SearchTextNormalizer.cs`+`VehicleSuggestions.cs`؛ `Home.tsx` URL sync؛ `FilterBar.tsx` (چیپ‌های قابل‌حذف)؛ `search/searchAssist.ts`؛ `components/SearchAssist.tsx` | تست‌های unit/integration جست‌وجو؛ `quality-tests/search-command.spec.ts`؛ `e2e/marketplace.spec.ts` | تست محلی | D1 پیشنهاد املا/alias/حذف توکن/ساده‌سازی فیلتر را اضافه کرد؛ semantic/voice، مجموعهٔ ارزیابی فارسی، پیشنهاد بدنه/سوخت مشابه و ثبت تجمیعی بی‌نتیجه باقی است | — |
| 11 | Animated Data Visualization | P2 | F6 | جزئی | `components/ui/KpiCard.tsx`؛ `Sparkline.tsx`؛ `DataGrid.tsx` | `Primitives.stories.tsx`؛ تست‌های Storybook | تست محلی Storybook | نمودار SVG/CSS تعاملی با جدول جایگزین و انیمیشن داده‌ی واقعی نیست؛ کتابخانه‌ی نمودار lazy+ADR نشده | — |
| 12 | Dynamic Localization | P0 | F1 | موجود | `src/Clients/web/src/i18n/*`؛ مسیر `/en`؛ `messages.ts` fa/en؛ Intl | `lint:i18n`؛ `route-a11y.spec.ts`؛ `e2e/i18n.spec.ts` | تست محلی | بازبینی دستی تقویم/ارقام/منطقه‌ی زمانی در همه‌ی نمایش‌ها و رشته‌های باقی‌مانده | — |
| 13 | Animated Counters | P2 | F6 | نیست | — | — | — | شمارنده‌ی rAF با داده‌ی واقعی/Intl/tabular-nums نیست | — |
| 14 | Button Micro-interactions | P1 | F2 | موجود | `components/ui/Button.tsx`؛ `GlowButton.tsx`؛ `useActionButton.ts`؛ `controlState.ts` | `quality-tests/button-state.spec.ts`؛ `storybook-button.spec.ts` | تست محلی | — | — |
| 15 | Magnetic Cursor | P3 | F4 | نیست | — | — | — | عمداً Skip؛ نشانگر سیستم حذف نمی‌شود | — |
| 16 | Magnetic Buttons | P3 | F4 | نیست | — | — | — | عمداً پیاده نشده؛ نیازمند هوک مشترک با ۳/۱۵ | — |
| 17 | Interactive Image Reveal | P1 | F2 | جزئی | `components/ui/ImageReveal.tsx` (clip-path، کیبورد) | `storybook-experience-primitives.spec.ts`؛ `ExperiencePrimitives.stories.tsx` | تست محلی Storybook | در گالری/صفحه‌ی محصول/رسانه‌ی واقعی مصرف نشده | — |
| 18 | Glassmorphism & Liquid Glass | P2 | F1 | جزئی | `ui/GlassPanel.tsx`؛ `finish` در `themeStore.ts`؛ `styles.css` (`prefers-reduced-transparency`) | `theme.spec.ts`؛ `contrast.spec.ts` | تست محلی (theme/contrast) | audit سطح شیشه، fallback مات `@supports` و سقف blur روی همه‌ی سطوح | — |
| 19 | Interactive Background Engine | P2 | F4 | نیست | — | — | — | موتور presetمحور (Aurora/Golden Luxury/Minimal Glow) با lazy import و آزادسازی canvas نیست؛ فقط نقوش/ذرات ساده | — |
| 20 | Page Transitions & Shared Element Motion | P1 | F3 | موجود | `navigation/viewTransition.ts`؛ `navigation/preloadRoute.ts`؛ shared names در `VehicleCard.tsx` و `VehicleDetailPage.tsx` | `quality-tests/view-transition.spec.ts` | تست محلی | بازبینی دستی Back/فوکوس/عنوان و مسیرهای غیرکاتالوگ | — |

## ۵. قابلیت‌های ۲۱ تا ۴۵ — 3D/AR، محتوای تعاملی و پایه‌ی تجربه

| # | قابلیت | اولویت | فاز هدف | وضعیت فعلی | شواهد کد | شواهد تست/سند | سطح تأیید | شکاف اصلی | پرچم |
|---|---|---|---|---|---|---|---|---|---|
| 21 | 3D Product Viewer | P3 | F6 | تعویق | — | `ADR-036` (سیاست رسانه)؛ `ADR-011` | — | نیازمند مدل مجوزدار، GLB سبک، پوستر/fallback و بودجه؛ تا گیت C5/مجوز معوق | `experience.3d` |
| 22 | Reading Progress | P2 | F6 | موجود | `components/content/ArticleReaderPage.tsx`؛ `ArticleBlocks.tsx`؛ `flags/FeatureGate.tsx`؛ `Content` API | `quality-tests/content-flags.spec.ts`؛ `ContentArticleApiTests.cs` | تست محلی | پیشرفت مطالعه برای مقالات عمومی تحت `content.articles` پیاده شد؛ Time Lens/حاشیه‌نویسی/`content.reading` تکمیلی و UI مدیریت محتوا نیست | `content.articles` / `content.reading` |
| 23 | Interactive Timeline | P2 | F6 | جزئی | `components/OrderTimeline.tsx` (۵ مرحله) | `e2e/order-tracking.spec.ts`؛ `OrderTimeline.stories.tsx` | تست محلی | خط زمان خودرو/بازرسی/نسخه‌ها و جایگزین لیست برای screen reader نیست | — |
| 24 | Interactive Map | P2 | F6 | نیست | — | — | — | منبع نقشه/مجوز، clustering، حریم مکانی و جایگزین لیست/لینک مسیر نیست | — |
| 25 | Before/After Slider | P2 | F2 | جزئی | `components/ui/BeforeAfter.tsx` (Arrow/Home/End، ورودی عددی، RTL، clip-path) | `storybook-experience-primitives.spec.ts`؛ `ExperiencePrimitives.stories.tsx` | تست محلی Storybook | در گزارش بازرسی/مدیا/صفحه‌ی خودرو مصرف نشده | — |
| 26 | Smart Toast/Notification | P1 | F2 | موجود | `experience/ToastHost.tsx`؛ `toastPolicy.ts`؛ `toastStore.ts`؛ `discoveryToasts.ts` (صف، status/alert، توقف hover/focus، Undo امن، aria-live) | `quality-tests/toast.spec.ts`؛ `ToastHost.stories.tsx` | تست محلی | صندوق اعلان سرور جداست؛ اقدام‌های مالی/سفارش طبق سیاست Undo ندارند | — |
| 27 | Tooltip & Onboarding | P2 | F5 | نیست | — | — | — | Tooltip دسترس‌پذیر و تور ۳–۵ گامی قابل skip/replay وجود ندارد | — |
| 28 | Advanced Forms | P1 | F2 | جزئی | `src/Clients/web/src/forms/*` (`useFormDraft`، `FormErrorSummary`، `FormDraftBar`، `formSubmission`)؛ `StepProgress`؛ `UploadDropzone`؛ پایلوت `SalesPage.tsx` و `AlertsPage.tsx` | `quality-tests/forms.spec.ts`؛ `storybook-forms.spec.ts`؛ `Forms.stories.tsx` | تست محلی | پیش‌نویس سمت سرور برای کاربر واردشده نیست (`ServerDraftTransport` unwired)؛ اعتبارسنجی نهایی سرور FluentValidation است | — |
| 29 | AI Assistant | P3 | F6 | تعویق | — | `ADR-010`؛ `ADR-037` | — | گیت C6/ADR-010؛ RAG، ارجاع منبع، سقف هزینه و دفاع Prompt Injection تا تحقق گیت معوق | `ai.assistant` |
| 30 | Performance-Aware Adaptive UI | P1 | F3 | جزئی | `experience/deviceTier.ts` (`TierHysteresis`، تشخیص reducedMotion/Save-Data/deviceMemory/hardwareConcurrency/DPR)؛ `usePerformanceTier.ts`؛ `experienceStore.ts` | `quality-tests/experience.spec.ts` | تست محلی | حلقه‌ی FPS/هیسترزیس runtime سیم‌کشی نشده؛ `defaultPreset='showcase'` نه calm؛ `?experience=low` نیست | — |
| 31 | 3D Globe | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (بسته‌ی P-8)؛ فقط کمپین با مصوبه/بودجه/fallback | — |
| 32 | Sound-Reactive Effects | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (P-8)؛ میکروفون/حریم/باتری | — |
| 33 | Live Theme Customization | P1 | F1 | موجود | `ThemeStudio.tsx` (measureContrast/validateContrast/share link/اعمال اتمیک دستور)؛ `ThemeSwitcher.tsx` (۷ Light Recipe + ۴۲ پالت)؛ `theme/lightRecipes.ts`؛ `ColorStudio.tsx`؛ `BrandPlayground.tsx`؛ ۴۲ تم؛ گارد allowlist سمت سرور و کلاینت در `scripts/lib/palette-guard.mjs`، `serve-ssg.mjs`، `prerender.mjs`، `paletteShare.ts` | `theme.spec.ts` (شامل کانونیکال‌سازی لینک جعلی)؛ `contrast.spec.ts`؛ `route-a11y.spec.ts`؛ `tools/quality/lib/palette-guard.test.mjs` | تست محلی | گارد پالت در سرور پیش‌نمایش/CI و کلاینت اعمال شد؛ آینه‌کردن آن در CDN/nginx تولیدی باز است | — |
| 34 | Product Configurator | P3 | F6 | تعویق | — | — | — | نیازمند مدل داده/قواعد قیمت/موجودی/مجوز؛ تا گیت C5 معوق | `experience.3d` |
| 35 | Interactive Network Graph | P2 | F6 | نیست | — | — | — | گراف SVG/Canvas با سقف ~۳۰ گره، zoom/pan، کیبورد و جدول جایگزین نیست | — |
| 36 | Drag & Drop Workspace | P2 | F5 | نیست | — | — | — | فضای کاری DnD با جایگزین کیبورد/دکمه‌ی بالا-پایین و aria-live نیست | — |
| 37 | Personalized Dashboard | P2 | F6 | جزئی | `GaragePage.tsx` (کالکشن/جست‌وجوی ذخیره/هشدار)؛ KPI در `AdminConsolePage.tsx` | `e2e/phase4-garage.spec.ts`؛ `admin-console.spec.ts` | تست محلی | ویجت‌های شخصی قابل‌چینش با ترتیب ذخیره‌شده نیست | — |
| 38 | Split View / Multi-Pane | P2 | F6 | جزئی | جدول مقایسه در `ComparePage.tsx`؛ چیدمان admin در `AdminConsolePage.tsx` | `e2e/phase4-discovery.spec.ts`؛ `admin-console.spec.ts` | تست محلی | split-pane قابل تنظیم با divider کیبوردی/حفظ در URL-کوکی نیست | — |
| 39 | Spotlight Navigation | P1 | F5 | جزئی | `SiteCommandPalette.tsx` (Smart Paste و مسیرهای مقالات/آفلاین وابسته به پرچم)؛ `ui/CommandPalette.tsx` | `search-command.spec.ts` | تست محلی | جست‌وجوی محتوای مجاز API، میان‌برهای زمینه‌ای، اخیرها در کوکی و برچسب دسته کامل نیست | — |
| 40 | Immersive Media Viewer | P2 | F4 | جزئی | `VehicleGalleryPro.tsx` (کیبورد/لایت‌باکس/زوم)؛ `Viewer360.tsx` تقریبی | `e2e/gallery-pro.spec.ts`؛ `e2e/viewer-360.spec.ts` | تست محلی | ویدئوی کنترل‌شده، ۳۶۰ کالیبره، زیرنویس/متن و تمام‌صفحه کامل نیست | — |
| 41 | Activity Feed | P2 | F6 | جزئی | `AlertsPage.tsx`؛ `NotificationCenter.tsx`؛ `NotificationBell.tsx` | `e2e/phase4-alerts.spec.ts`؛ `e2e/notifications.spec.ts` | تست محلی | فید فعالیت یکپارچه‌ی شخصی/عمومی با صفحه‌بندی، مجوز مالک و ایمیل اختیاری نیست | — |
| 42 | Gamification | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (P-8)؛ جایگزین ارزش‌محور: نشان‌های واقعی و قابل‌توضیح | — |
| 43 | Real-Time Collaboration | P3 | F6 | نیست | — | `ADR-038` (پیشنهادی) | — | SSE/WebSocket و presence/قفل خوش‌بینانه نیست؛ تا F6C معوق | `realtime.sse` |
| 44 | Adaptive Onboarding | P2 | F5 | نیست | — | — | — | آنبوردینگ تطبیقی نقش/رفتار با skip/replay و ذخیره در کوکی/سرور نیست | — |
| 45 | Scroll-Driven 3D Storytelling | P3 | F6 | تعویق | — | — | — | نیازمند مدل/ویدئوی مجوزدار و بودجه‌ی GPU؛ تا گیت C5 معوق | `experience.3d` |

## ۶. قابلیت‌های ۴۶ تا ۹۹ — هویت بصری و تجربه‌ی تعاملی

| # | قابلیت | اولویت | فاز هدف | وضعیت فعلی | شواهد کد | شواهد تست/سند | سطح تأیید | شکاف اصلی | پرچم |
|---|---|---|---|---|---|---|---|---|---|
| 46 | Live Stretch Typography | P3 | F4 | نیست | — | — | — | نیازمند فونت متغیر فارسی مجوزدار و ادغام با ۲/۴۷/۸۹ | — |
| 47 | Breathing Weight | P3 | F4 | نیست | — | — | — | حرکت مداوم وزن فونت؛ عمداً پیاده نشده (WCAG 2.2.2/CLS) | — |
| 48 | Orosi Light | P2 | F1 | موجود | `components/identity/OrosiLight.tsx`؛ `Home.tsx`؛ `styles.css` | `quality-tests/identity.spec.ts` | تست محلی | — | — |
| 49 | Content Tiling | P2 | F6 | نیست | — | — | — | کاشی‌چینی bento/masonry برای مقاله/راهنما همراه CMS/E6 نیست | — |
| 50 | Seasonal Themes | P3 | F1 | موجود | `theme/seasonStore.ts`؛ `PreferencePanel.tsx`؛ `styles.css` (`data-season`)؛ `cookieInventory.ts` | `identity.spec.ts` (opt-in، کوکی، پاک‌سازی، axe) | تست محلی | — | — |
| 51 | Ornamental Divider Knot | P3 | F1 | موجود | `components/identity/GirihDivider.tsx`؛ `Home.tsx` | `quality-tests/identity.spec.ts` | تست محلی | — | — |
| 52 | Time Lens | P3 | F6 | تعویق | — | — | — | نیازمند محتوای ساخت‌یافته/CMS (E6) | — |
| 53 | Layered Cut / Exploded View | P3 | F6 | تعویق | — | — | — | نیازمند مدل ۳D مجوزدار؛ تا گیت C5 معوق | `experience.3d` |
| 54 | Multi-Path Story | P3 | F6 | تعویق | — | — | — | نیازمند مدل محتوا/نسخه‌ها در E6 | — |
| 55 | Reading Depth | P3 | F6 | نیست | — | — | — | سطح دشواری/زمان مطالعه همراه CMS/E6 نیست | — |
| 56 | Smart Margin / Annotations | P3 | F6 | نیست | — | — | — | حاشیه‌ی هوشمند/یادداشت نیازمند CMS و مدل annotation است | — |
| 57 | Audio-Synced Text | P3 | F6 | نیست | — | — | — | زیرساخت پادکست/صوت و مجوز وجود ندارد | — |
| 58 | Parallel Timeline | P3 | F6 | نیست | — | — | — | خط زمان موازی نسل‌ها/تاریخچه روی محتوای E6 نیست | — |
| 59 | Share Card | P2 | F6 | جزئی | `BrochureSection.tsx`؛ QR با `qrcode-generator`؛ چاپ A4 در `components/print/*` | `e2e/brochure.spec.ts`؛ `quality-tests/print.spec.ts` | تست محلی | endpoint تولید تصویر/کارت اشتراک خودرو با فونت فارسی RTL، کش و URL کوتاه نیست | — |
| 60 | Floating Compare Tray | P1 | F2 | موجود | `CompareDock.tsx`؛ `CompareTray.tsx`؛ `ComparePage.tsx` (URL `ids`/`diff`، تفاوت‌ها/خلاصه، کپی لینک و QR) | `e2e/phase4-discovery.spec.ts`؛ `quality-tests/compare-share.spec.ts` | تست محلی | اشتراک لینک مبتنی بر URL و کپی/QR محلی اضافه شد؛ لینک کوتاه سروری/همگام‌سازی بین دستگاه‌ها نیست (تصمیم محصول: فقط URL) | — |
| 61 | Global Undo | P1 | F2 | موجود | `toastPolicy.ts` (allowlist مقایسه/علاقه‌مندی/جست‌وجوی ذخیره/کالکشن)؛ `toastStore.ts`؛ `ToastHost.tsx` (Ctrl+Z)؛ `discoveryToasts.ts` | `quality-tests/toast.spec.ts` | تست محلی | — | — |
| 62 | Smart Paste | P2 | F5 | موجود | `components/SiteCommandPalette.tsx`؛ `search/smartPaste.ts`؛ `i18n/searchKeywords.ts` | `quality-tests/search-command.spec.ts` | تست محلی | فقط paste صریح در Command Palette؛ VIN به‌صورت محلی (طول/نویسه‌های ممنوع/رقم کنترل) اعتبارسنجی و کپی می‌شود و مشخصات برند/مدل/سال/قدرت/کارکرد/سوخت در جست‌وجو اعمال می‌شود؛ خواندن پس‌زمینهٔ clipboard، سرویس بیرونی، lookup خودرو با VIN و فرم فروشنده نیست | — |
| 63 | Focus Mode | P2 | F2 | موجود | `experienceStore.ts` (focusMode)؛ `FocusModeController.tsx` (Escape + دکمه‌ی خروج)؛ `PreferencePanel.tsx` | `quality-tests/experience.spec.ts` | تست محلی | — | — |
| 64 | Density/Size Preference | P2 | F1 | جزئی | `experienceConfig.ts` (`densityIds = comfortable/compact`)؛ `experienceStore.ts` (`data-density`)؛ `PreferencePanel.tsx` | `quality-tests/experience.spec.ts` | تست محلی | `spacious` ندارد؛ اعمال روی همه‌ی جدول/فرم/کارت audit نشده | — |
| 65 | Discoverable Shortcuts | P2 | F5 | جزئی | `ui/CommandPalette.tsx` (Ctrl/Cmd+K)؛ `FocusModeController.tsx` (Escape) | `quality-tests/search-command.spec.ts` | تست محلی | راهنمای `?`، نمایش کلیدها کنار اقدام‌ها و اعلام کامل به screen reader نیست | — |
| 66 | Helpful No-Results | P0 | F5 | موجود | `Home.tsx` (searchHint/foldHint/suggestedBrands/recent/clear search)؛ `search/searchText.ts`؛ `search/searchAssist.ts`؛ `components/SearchAssist.tsx`؛ `FilterBar.tsx` (چیپ‌های قابل‌حذف) | `e2e/marketplace.spec.ts`؛ `quality-tests/search-command.spec.ts`؛ تست‌های search | تست محلی | چیپ‌های حذف توکن، پیشنهاد املا/alias، حذف تدریجی توکن و راهنمای ساده‌سازی فیلتر پیاده شد؛ نزدیک‌های بدنه/سوخت مشابه و ثبت تجمیعی بی‌نتیجه نیست | — |
| 67 | Haptic Feedback | P3 | F4 | نیست | — | — | — | Vibration API opt-in و فقط تأییدیه‌های کوتاه PWA/موبایل نیست | — |
| 68 | AR See in Room | P3 | F6 | تعویق | — | — | — | نیازمند مدل مجوزدار، WebXR/Quick Look و تست دستگاه واقعی؛ تا گیت C5 معوق | `experience.3d` |
| 69 | 360 Tour | P2 | F4 | جزئی | `Viewer360.tsx` (چرخش تقریبی از عکس) | `e2e/viewer-360.spec.ts` | تست محلی | تصاویر equirectangular/multi-angle، ژیروسکوپ opt-in و مجوز مدیا نیست | — |
| 70 | Depth from Photo | P3 | F6 | تعویق | — | — | — | نیازمند مدل برآورد عمق/پردازش سرور؛ تا گیت C5 معوق | `experience.3d` |
| 71 | Relocatable Light | P3 | F6 | تعویق | — | — | — | بدون ۳D واقعی ممکن نیست؛ تا گیت C5 معوق | `experience.3d` |
| 72 | Personal Museum | P2 | F6 | جزئی | `GaragePage.tsx` (کالکشن‌ها و جست‌وجوهای ذخیره) | `e2e/phase4-garage.spec.ts` | تست محلی | نمای موزه/یادداشت خصوصی/اشتراک خواندنی با توکن/انقضا نیست | — |
| 73 | Device Tilt | P3 | F4 | نیست | — | — | — | نیازمند اجازه‌ی صریح ژیروسکوپ و کنترل مصرف باتری؛ عمداً پیاده نشده | — |
| 74 | Ask This Page | P3 | F6 | تعویق | — | `ADR-010` | — | RAG روی محتوای مجاز با ارجاع منبع؛ تا گیت C6 معوق | `ai.assistant` |
| 75 | Guided Path | P2 | F6 | نیست | — | — | — | مسیر پیشنهادی گام‌به‌گام بر اساس وضعیت واقعی کاربر نیست | — |
| 76 | Plain-Language Compare | P1 | F6 | جزئی | `ComparePage.tsx` (جدول مقایسه‌ی منصفانه، خلاصهٔ تفاوت/بهترین مقدار، اعلام `compare.missing` و «بدون تفاوت») | `e2e/phase4-discovery.spec.ts`؛ `quality-tests/compare-share.spec.ts` | تست محلی | خلاصهٔ متنی تفاوت و اعلام دادهٔ نامشخص اضافه شد؛ روایت قالب‌محور کامل برای همهٔ انواع تفاوت و مقایسهٔ دوتایی وزن‌دار نیست | — |
| 77 | Chart Explanation | P2 | F6 | جزئی | `Sparkline.tsx`؛ `KpiCard.tsx` | `Primitives.stories.tsx` | تست محلی Storybook | alt متنی/جدول داده و توضیح روند/بازه/منبع/تازگی خودکار نیست | — |
| 78 | Visual Similarity | P3 | F6 | تعویق | — | `ADR-010` | — | embedding تصویری نیازمند مجوز داده/ارزیابی/هزینه؛ تا گیت C6 معوق | `ai.assistant` |
| 79 | Scene Builder | P3 | F6 | تعویق | — | — | — | فقط با ۳D مجوزدار در C5/E8؛ JSON نسخه‌دار صحنه نیست | `experience.3d` |
| 80 | Motion Editor | P3 | F4 | نیست | — | `EffectInspector.stories.tsx` (فقط بازرس) | — | ویرایشگر حرکت/ذخیره‌ی JSON محدود و validate نیست؛ Experiment Lab فقط پیش‌نمایش است | — |
| 81 | Contrast Guardian | P0 | F1 | موجود | `theme/contrast.ts` (measureContrast/validateContrast/gradient/alpha)؛ `ThemeStudio.tsx`؛ `ExperimentLab.tsx`؛ گارد allowlist پالت ذخیره‌شده/اشتراکی سمت سرور در `scripts/lib/palette-guard.mjs` | `quality-tests/contrast.spec.ts` (۴۲ تم و ۷ Light Recipe، WCAG AA در مرورگر)؛ `experience.spec.ts`؛ `tools/quality/lib/palette-guard.test.mjs` | تست محلی | گارد سرور پالت ذخیره‌شده اضافه شد؛ رنگ مؤثر شفافیت/blur در اندازه‌گیری کامل نیست و آینه‌کردن گارد در CDN/nginx تولیدی باز است | — |
| 82 | Low-End Device Simulator | P2 | F3 | جزئی | `ExperimentLab.tsx` (انتخاب tier/focus)؛ `deviceTier.ts`؛ `?motionDebug=1` | `experience.spec.ts`؛ `ExperimentLab.stories.tsx` | تست محلی | `?experience=low` و اجرای CPU/Network throttling در Playwright/Lighthouse نیست | — |
| 83 | Privacy-Preserving Attention Map | P3 | F6 | نیست | — | `ADR-037` (سیاست k-حریم) | — | heatmap/attention map تجمیعی با حداقل k نیست | `analytics.privacy` |
| 84 | Feature Flags | P1 | F5 | موجود | `src/Modules/Platform/Velora.Platform.*` (کاتالوگ ۱۲ کلید، `FeatureFlagEvaluator`، endpoint عمومی allowlist با `private, max-age=15`، admin با ETag/If-Match/audit)؛ `flags/featureFlags.ts` (TTL ۱۵ثانیه‌ای حافظه‌ای، fail-closed، بدون Web Storage)؛ `FeatureGate.tsx`؛ `AdminFeatureFlagsPanel.tsx` (فقط allowlist عمومی)؛ `AdminContentPanel.tsx` (UI مدیریت محتوای کارکنان) | `PlatformFeatureFlagApiTests.cs`؛ `FeatureFlagTests.cs`؛ `quality-tests/content-flags.spec.ts`؛ `quality-tests/admin-content.spec.ts` | تست محلی | UI/مصرف‌کنندهٔ فرانت‌اند، پنل ادمین و UI مدیریت محتوای کارکنان اضافه شد؛ endpointهای عمومی Content خودشان پرچم را enforce نمی‌کنند (گیت UI است) و ۶ پرچم خصوصی 6C غیرقابل‌دسترس/خاموش‌اند؛ content flags با مصوبه seed روشن و decision.compare/tco خاموش‌اند | ۱۲ کلید کاتالوگ (۶ عمومی/۶ خصوصی) |
| 85 | Quality Report | P2 | F7 | جزئی | `tools/quality/*`؛ `tools/perf/*`؛ `tools/perf/lighthouse/run.mjs`؛ `tools/seo/check-ssr.mjs`؛ workflowها؛ قالب و گزارش‌های `docs/quality/reports/*` | `docs/quality/README.md`؛ `docs/security/quality-gates.md`؛ `docs/engineering/frontend-quality.md`؛ [`reports/2026-12-27-566075f-local.md`](../quality/reports/2026-12-27-566075f-local.md)؛ [`reports/2026-12-27-0216e69-local.md`](../quality/reports/2026-12-27-0216e69-local.md) | مستند + ابزار + گزارش محلی (Quality Suite CI-مانند ۴۵۱/۴۵۱، Lighthouse ۲۸/۲۸، reporter/آرتیفکت CI محلی) | قالب، گزارش‌ها و اتصال آرتیفکت CI موجود و محلی تأیید شدند؛ تاریخچه‌ی درون‌برنامه‌ای/گزارش نهایی F7 با k6/e2e/CI Lighthouse، اجرای واقعی CI همان commit و بیس‌لاین Linux نیست؛ Visual محلی Windows است | — |
| 86 | Calm Mode Toggle | P0 | F1 | موجود | `experienceStore.ts` (کوکی `velora_experience`، `data-experience=calm`، `setCalm`، توقف autoplay)؛ `PreferencePanel.tsx` (`data-calm-toggle`)؛ `effectivePreset` | `experience.spec.ts`؛ `identity.spec.ts` | تست محلی | پیش‌فرض `defaultPreset='showcase'` است نه calm (شکاف «پیش‌فرض امن») | — |
| 87 | Motion Director | P1 | F3 | موجود | `experience/motionDirector.ts` (حداکثر یک افکت heavy، pause در تب پنهان، visibilitychange)؛ `effectRegistry.ts`؛ `Reveal.tsx` | `experience.spec.ts`؛ `identity.spec.ts`؛ `storybook-experience-primitives.spec.ts` | تست محلی | ثبت/ترتیب reveal در همه‌ی صفحات واقعی کامل نیست | — |
| 88 | Effect Inspector | P2 | F3 | جزئی | `components/experience/EffectInspector.tsx`؛ `?motionDebug=1`؛ `EffectInspector.stories.tsx` | `storybook-experience-primitives.spec.ts` | تست محلی Storybook | FPS/زمان فریم، بودجه‌ی canvas و علت فعال/غیرفعال‌شدن کامل نیست | — |
| 89 | Live Calligraphy | P2 | F4 | نیست | — | — | — | SVG path/فونت مجوزدار فارسی و ترسیم یک‌باره نیست | — |
| 90 | Generative Girih | P2 | F4 | نیست | `GirihDivider.tsx` فقط الگوی ایستا دارد | `identity.spec.ts` (ایستا) | — | مولد SVG با seed ثابت/کنترل‌شده و قابل خاموش‌شدن نیست | — |
| 91 | Time-of-Day Light | P1 | F1 | موجود | `theme/themeStore.ts` (auto time/system، `startViewTransition`)؛ `public/theme-init.js` | `theme.spec.ts`؛ `view-transition.spec.ts` | تست محلی | — | — |
| 92 | Restoration Time Machine | P3 | F6 | تعویق | — | — | — | نیازمند رسانه/محتوای واقعی و مجوز در E6 | — |
| 93 | Link from This View | P1 | F5 | جزئی | `Home.tsx` (URL sync جست‌وجو/فیلتر/مرتب‌سازی)؛ `GaragePage.tsx` (بازگردانی saved search)؛ اشتراک در `VehicleDetailPage.tsx`؛ `ComparePage.tsx` (URL `ids`/`diff`، کپی با بازخورد، QR) | `e2e/marketplace.spec.ts`؛ `quality-tests/compare-share.spec.ts` | تست محلی | اشتراک Compare با URL، کپی با بازخورد و QR اضافه شد؛ serialize امن gallery/map و canonical باقی است | — |
| 94 | Resume Journey | P1 | F6 | جزئی | discovery cookies (recent/compare/favorites)؛ `GaragePage.tsx` (saved searches/collections سرور)؛ `AlertsPage.tsx` | `e2e/phase4-garage.spec.ts`؛ `phase4-discovery.spec.ts` | تست محلی | همگام‌سازی کامل بین دستگاه‌ها/TTL/تعارض دستگاه نیست | — |
| 95 | Narrative Tour | P2 | F6 | نیست | — | — | — | تور ساخت‌یافته با skip/replay، focus trap و ذخیره در کوکی نیست | — |
| 96 | Peek Preview | P2 | F2 | موجود | `ui/PeekPreview.tsx`؛ `VehicleCard.tsx` (hover/focus/click، فقط داده‌ی کارت، بستن Escape) | `quality-tests/experience-primitives.spec.ts`؛ `storybook-experience-primitives.spec.ts` | تست محلی | — | — |
| 97 | Answer Annotation | P3 | F6 | تعویق | — | `ADR-010` | — | نیازمند محتوای ساخت‌یافته/AI مجاز و citation UI؛ تا گیت C6 معوق | `ai.assistant` |
| 98 | Offline Reading | P2 | F6 | موجود | `Content` `GET /api/v1/content/offline-pack` (نسخه/انقضای ۷ روزه، فقط مقالات منتشرشده)؛ `components/content/OfflinePackPage.tsx`؛ `offline/offlinePackStore.ts`؛ `build-service-worker.mjs` (کش اختصاصی `velora-offline-pack-*`، حفظ در activate، بدون کش `/api/*`)؛ `FeatureGate.tsx` | `ContentArticleApiTests.cs`؛ `quality-tests/content-flags.spec.ts`؛ `pwa.spec.ts`؛ `pwa.test.mjs` | تست محلی | بستهٔ opt-in عمومی با ذخیره/حذف/fallback مقالهٔ ذخیره‌شده و کش اختصاصی پیاده شد؛ گیت پرچم در UI است (endpoint عمومی enforce نمی‌کند)؛ تأیید آفلاین روی HTTPS/دستگاه واقعی/Firefox/Safari نیست | `content.offline-pack` |
| 99 | 3D with Poster | P3 | F6 | تعویق | — | — | — | نیازمند مدل سبک مجوزدار، dynamic import و fallback بدون WebGL؛ تا گیت C5 معوق | `experience.3d` |

## ۷. قابلیت‌های ۱۰۰ تا 127 — تجربه‌های تکمیلی و مهندسی بک‌اند

| # | قابلیت | اولویت | فاز هدف | وضعیت فعلی | شواهد کد | شواهد تست/سند | سطح تأیید | شکاف اصلی | پرچم |
|---|---|---|---|---|---|---|---|---|---|
| 100 | From Map to Building | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (P-8)؛ نیازمند نمایشگاه فیزیکی/نقشه/۳۶۰ | — |
| 101 | Mirror Pool | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (P-8)؛ افکت GPU-heavy کم‌ارزش | — |
| 102 | Live Mirroring | P3 | F6 | نامنطبق | `PrismSheen.tsx` (افکت سطح ایستا) | — | — | انعکاس زنده‌ی محیطی/دوربین خارج MVP+ و حریم‌دار است | — |
| 103 | Theme Sunrise | P2 | F3 | موجود | `theme/themeStore.ts` (`setTheme(origin)` + `data-theme-transition=sunrise`)؛ `styles.css` keyframes | `quality-tests/view-transition.spec.ts` | تست محلی | — | — |
| 104 | Infinite Zoom | P3 | F6 | نامنطبق | — | — | — | خارج MVP+ (P-8)؛ جایگزین زوم محدود گالری موجود است | — |
| 105 | Journey Footprint | P2 | F6 | جزئی | `discovery/discoveryStore.ts` (recent/compare/favorites در کوکی) | `e2e/phase4-discovery.spec.ts` | تست محلی | نمای «سفر من» با خط زمان، تاریخ/مرحله و پاک‌سازی یک‌کلیکی نیست | — |
| 106 | Precise Memory | P1 | F5 | جزئی | `Home.tsx` (URL sync + recent searches)؛ `GaragePage.tsx` (saved searches سرور)؛ `UserDiscoveryEndpoints.cs` | `Phase4UserDiscoveryTests.cs`؛ `e2e/phase4-garage.spec.ts` | تست محلی | بازیابی دقیق بین نشست/دستگاه با TTL/نسخه/اعتبارسنجی schema نیست | — |
| 107 | Unforgettable Form | P1 | F2 | جزئی | `forms/formDraft.ts` (cookie غیرحساس/حافظه، TTL 24h، owner، debounce، قرارداد `ServerDraftTransport`)؛ `useFormDraft.ts`؛ `FormDraftBar.tsx`؛ پایلوت `SalesPage.tsx`/`AlertsPage.tsx` | `quality-tests/forms.spec.ts`؛ `storybook-forms.spec.ts` | تست محلی | endpoint پیش‌نویس سرور وجود ندارد (`ServerDraftTransport` unwired) | — |
| 108 | Outbox Pattern | P0 | F5 | موجود | `BuildingBlocks` outbox + Hangfire relay؛ `Platform/Operations/OutboxAdminEndpoints.cs` (stats/dead-letters/replay/purge، مجوز، audit، no-store، conditional 409) | `PlatformOutboxAdminApiTests.cs`؛ `OutboxOperationsTests.cs`؛ `OutboxHangfireTests.cs`؛ `OutboxProcessorTests.cs`؛ `HangfireOutboxRelayTests.cs`؛ `docs/operations/runbooks/outbox-relay.md` | تست محلی | تفکیک worker، پایش تأخیر و idempotency همه‌ی مصرف‌کننده‌ها در staging تأییدنشده | — |
| 109 | Media Pipeline | P1 | F5 | جزئی | `Catalog` media pipeline (quarantine/ClamAV، Local/S3، WebP، واریانت‌ها، EXIF/GPS strip، رنگ غالب، BlurHash)؛ `CatalogF5B*` | `CatalogF5BApiTests.cs`؛ `CatalogVehicleMediaApiTests.cs`؛ `CatalogVehicleMediaS3ApiTests.cs`؛ `VehicleMediaPipelineTests.cs`؛ `S3MediaStorageTests.cs` | تست محلی (S3 جعلی) | presigned upload، AVIF/tiles/360، مجوز رسانه و runtime واقعی S3 تأییدنشده | — |
| 110 | Defense in Depth | P0 | F5 | موجود | Auth/Authz؛ CSP/هدرهای امنیتی؛ rate limit؛ idempotency؛ antiforgery؛ audit hash-chain؛ `StartupConfigurationGuard`؛ S3 fail-fast | تست‌های unit/integration/architecture؛ `quality:test` (tools/security) | تست محلی | DAST/IDOR مستقل، SBOM/secret scanning، چرخش راز و به‌روزرسانی ماتریس مجوز (ContentManager/DataReviewer/FeatureFlag/Outbox) | — |
| 111 | Observability | P0 | F5 | موجود | Serilog JSON/همبستگی؛ OTel؛ `/health/live` و `/health/ready`؛ متریک‌های outbox/email؛ اسناد SLO | `OutboxHealthCheckTests.cs`؛ `quality:test`؛ `docs/operations/observability.md`؛ `docs/operations/slo.md` | تست محلی (کد) — staging تأییدنشده | scrape/firing واقعی Prometheus/Alertmanager در staging، RUM بدون PII و داشبورد SLO | — |
| 112 | Realtime Link | P2 | F6 | نیست | — | `ADR-038` (پیشنهادی/معوق) | — | SSE احراز‌هویت‌شده‌ی per-user با heartbeat/Last-Event-ID/reconnect و fallback polling نیست | `realtime.sse` |
| 113 | Shape-Forming Particles | P3 | F6 | تعویق | — | — | — | خارج MVP+ (P-8)؛ فقط کمپین برند با fallback استاتیک | — |
| 114 | Entry Portal | P3 | F6 | نیست | — | — | — | خارج MVP+ (P-8)؛ تونل ورود سینمایی کم‌ارزش/پرخطر برای LCP | — |
| 115 | Scroll Video | P3 | F6 | تعویق | — | — | — | نیازمند ویدئوی مجوزدار و pipeline؛ تا گیت C5 معوق | `experience.3d` |
| 116 | Image Accent Color | P2 | F4 | موجود | `Catalog` media metadata: رنگ غالب/BlurHash (`BlurHashEncoder`، `VehicleMediaPipeline`)؛ `media/vehicleImage.ts` (`safeAccentColor` فقط `#RRGGBB`، `presentVehicleImage`، واریانت‌ها→`srcSet`)؛ مصرف در `VehicleCard`، `QuickView`، `VehicleGalleryPro`، `VehicleDetailPage` | `CatalogF5BApiTests.cs`؛ `VehicleMediaPipelineTests.cs`؛ `media-metadata.spec.ts` | تست محلی (S3 جعلی) | نگهبان کنتراست خودکار/fallback توکن تم برای رنگ‌های تیره و runtime واقعی S3 | — |
| 117 | Anticipatory Navigation | P1 | F5 | جزئی | `navigation/preloadRoute.ts`؛ `bootstrap.tsx` (preload chunk مسیر) | `view-transition.spec.ts` | تست محلی | prefetch hover/focus/viewport با سیاست Save-Data/عمومی/dedupe/hit-rate نیست | — |
| 118 | Version History | P2 | F5 | موجود | `Content` revisions/diff/restore/ETag/audit؛ `ArticleEndpoints.cs`؛ `AdminContentPanel.tsx` (تاریخچه، diff با مبنای خالی برای rev 1، بازگردانی با تأیید و If-Match، یادداشت retention)؛ `contentAdminApi.ts`؛ `contentAdminForm.ts` | `ContentArticleApiTests.cs`؛ `ArticleDomainTests.cs`؛ `quality-tests/admin-content.spec.ts` | تست محلی | تاریخچه/دیف/بازگردانی در UI کارکنان پوشش داده شد؛ retention محدود (نسخهٔ ۱ + ۹۹ نسخهٔ جدیدتر) در دامنه و mock پیاده شد؛ تفکیک کامل نقش بازبین/تأییدکننده در صورت نیاز باقی است | `content.articles` |
| 119 | Passkey | P2 | F6 | نیست | — | `ADR-039` (پیشنهادی/معوق) | — | WebAuthn/RP ID/ثبت-ورود-حذف/بازیابی/fallback نیست؛ تا F6C معوق | `auth.passkey` |
| 120 | Hybrid Search | P2 | F6 | جزئی | هسته‌ی واژگانی FTS+pg_trgm+نرمال‌ساز+aliases/suggestions (`VehicleSearchSql.cs`، `VehicleSuggestions.cs`) | تست‌های unit/integration search | تست محلی | semantic/vector/voice/RRF، مجموعه‌ی ارزیابی فارسی و سقف هزینه/تأخیر نیست | `search.hybrid` |
| 121 | Optimistic Concurrency | P1 | F5 | جزئی | ETag/If-Match در Content/Flags/Outbox/Vehicle F5B؛ `xmin`/version در بخشی از موجودیت‌ها؛ UI حل تعارض Content (`AdminContentPanel.tsx` بارگذاری مجدد تازه پس از ۴۱۲/۴۱۴/۴۲۸ بدون رونویسی) | `ContentArticleApiTests.cs` (412/428)؛ `PlatformFeatureFlagApiTests.cs`؛ `PlatformOutboxAdminApiTests.cs`؛ `CatalogF5BApiTests.cs`؛ `admin-content.spec.ts`؛ `admin-publication.spec.ts` | تست محلی | پوشش یکدست همه‌ی موجودیت‌ها و UI حل تعارض برای سایر منابع اداری (به‌جز Content/Publication) نیست | — |
| 122 | Publication Workflow | P1 | F5 | موجود | `Catalog` state machine/checklist/queue/audit + انتشار زمان‌بندی‌شده (outbox)؛ `AdminConsolePage.tsx`؛ `Content` workflow/revisions/preview/schedule/cancel/archive؛ `AdminContentPanel.tsx` (صف فیلترشونده، ویرایشگر بلوک ساخت‌یافته، گردش بازبینی/انتشار/زمان‌بندی/لغو/بایگانی، پیش‌نمایش، دلیل رد ساخت‌یافته و نقش‌محوری) | `ContentArticleApiTests.cs`؛ `CatalogF5BApiTests.cs`؛ `e2e/admin-console.spec.ts`؛ `admin-publication.spec.ts`؛ `admin-content.spec.ts`؛ `ArticleDomainTests.cs` | تست محلی | UI زمان‌بندی/دلیل رد در admin کاتالوگ و UI کامل Content زمان‌بندی/بازبینی پوشش داده شد؛ دلیل رد ساخت‌یافته (الزامی، با ثبت بازگرداننده/زمان و پاک‌شدن هنگام انتشار) و UI آن پیاده شد؛ تفکیک نقش بازبین/تأییدکننده در صورت نیاز باقی است | `content.articles` |
| 123 | Smart Caching | P1 | F6 | جزئی | PWA shell و کش جدای بستهٔ آفلاین عمومی (`build-service-worker.mjs`، بدون کش `/api`/خصوصی)؛ HTTP ETag/Cache-Control (public flags `private, max-age=15`؛ admin `no-store`)؛ پرچم عمومی با TTL ۱۵ثانیه‌ای در حافظه | `pwa.spec.ts`؛ `pwa.test.mjs`؛ `content-flags.spec.ts`؛ تست‌های integration caching | تست محلی | کش لایه‌ای/برچسب‌دار سرور برای کاتالوگ/جست‌وجو/رسانه و invalidation از Outbox نیست؛ Redis با ADR | — |
| 124 | Zero-Downtime Migration | P1 | F5 | جزئی | migrations نسخه‌دار؛ `docs/operations/runbooks/migration-job.md` | SQL artifact tests/`check-sql` | تست محلی (ابزار) — staging تأییدنشده | expand/contract، backfill دسته‌ای، سازگاری API/کلاینت، rollback/PITR روی داده واقعی‌نما | — |
| 125 | CI Guardian | P0 | F7 | جزئی | `.github/workflows/ci.yml`؛ `cd.yml`؛ `tools/link-check`؛ `tools/perf` (size/Lighthouse/k6)؛ `tools/quality`؛ `tools/security`؛ `tools/openapi` | `docs/engineering/frontend-quality.md`؛ `docs/security/quality-gates.md` | مستند + CI تاریخی (آخرین سبز `c5f12d2`؛ `HEAD` تأییدنشده) | جاب `web-quality` همهٔ ۲۱ spec مستقل از پلتفرم (شامل `admin-content`، `admin-cockpit`، `decision-tools` و `seller`) + آرتیفکت‌های `web-quality-artifacts`/`e2e-artifacts` و reporterهای HTML/JUnit فقط در CI را دارد؛ Visual محلی Windows است؛ required checks/branch protection، سرویس‌های e2e در CI، e2e هرگز روی GitHub اجرا نشده، k6/nightly/flaky، secret scanning/SBOM | — |
| 126 | Load Test | P1 | F7 | جزئی | `tools/perf/k6/smoke.js`؛ `pnpm perf:smoke` | اسکریپت k6 (اجرای دستی/محدود) | کد/اسکریپت — اجرای کالیبره تأییدنشده | baseline/threshold کالیبره‌شده روی داده واقعی‌نما/staging، p50/p75/p95/p99/خطا/اشباع و artifact نیست | — |
| 127 | Architecture Decision Record | P0 | F0 | موجود | `docs/adr/ADR-001` تا `ADR-039`؛ `docs/adr/README.md`؛ `docs/adr/template.md` | ADR-033 تا ADR-039 (Flags/Content/Offline/Media/Data/Realtime/Passkey) | مستند | اتصال ADR به PR/چک‌لیست و بازبینی دوره‌ای انحراف معماری؛ ADRهای 038/039 معوق | — |

## ۸. ایده‌های تکمیلی I-01 تا I-20

| ID | ایده | اولویت/فاز | وضعیت | شواهد | سطح تأیید | شکاف اصلی | پرچم |
|---|---|---|---|---|---|---|---|
| I-01 | کاوشگر هزینه‌ی مالکیت ۵ ساله (TCO) | P1 / F6 | موجود | `Catalog/.../Decision/DecisionCalculator.cs` (`ComputeTco`)؛ `DecisionEndpoints.cs` (`POST /api/v1/catalog/tco/estimate`)؛ `components/decision/TcoExplorer.tsx`؛ `decision/tco.ts` | تست محلی (`DecisionCalculatorTests.cs`؛ `CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | محاسبهٔ قطعی سمت سرور + فرانت‌اند با بازهٔ حساسیت، فرض‌های قابل‌ویرایش، تفکیک هزینه و اعلام صادقانهٔ نبود قیمت/مصرف انرژی پیاده شد؛ شکاف: قیمت مرجع واقعی از Commerce و مصرف انرژی واقعی در کاتالوگ نیست، UI فعلاً محاسبهٔ محلی دارد و endpoint را مصرف نمی‌کند، ذخیرهٔ سناریو/مقایسهٔ TCO چندخودرویی نیست؛ سیاست داده در `ADR-037` | `decision.tco` |
| I-02 | گذرنامه‌ی قابل‌راستی‌آزمایی خودرو | P1 / F6 | جزئی | `Catalog/.../Decision/DecisionEndpoints.cs` (`GET .../trust-signals`، `GET .../passport`)؛ `DecisionCalculator.ExplainTrust`؛ `components/decision/EvidencePassport.tsx`؛ پایه‌ها: `InspectionReport.tsx`؛ `ProvenanceBadge.tsx` | تست محلی (`CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | نشان اعتماد توضیح‌پذیر با امتیاز (تأیید ۵۰/منبع ۲۵/رسانه ۲۵)، فهرست داده‌های ناموجود و «چرا این نشان؟» اضافه شد؛ شکاف: مدل رویداد/شاهد پایدار، hash-chain، خط زمانی، توکن اشتراک کوتاه‌عمر/ابطال و audit اعطا/لغو نیست و تأیید واقعی منابع/رسانه در کاتالوگ ثبت نشده است | `decision.evidence` |
| I-03 | DNA نسبی سگمنت | P1 / F6 | نیست | — | — | API تجمیع آماری با حداقل نمونه، نرمال‌سازی نسخه‌دار و نمودار/جدول جایگزین نیست | — |
| I-04 | منظومه‌ی مقایسه‌ی پیوسته | P1 / F6 | جزئی | `Catalog/.../Decision/DecisionCalculator.cs` (`BuildScatter`، `ComputeHeadToHead`)؛ `DecisionEndpoints.cs` (`POST .../compare/summary`)؛ `components/decision/CompareDecisionPanel.tsx`؛ `DecisionScatter.tsx`؛ `WeightedComparison.tsx`؛ `decision/compareDecision.ts` | تست محلی (`DecisionCalculatorTests.cs`؛ `CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | نمودار پراکندگی قیمت/قدرت با جدول جایگزین دسترس‌پذیر و امتیاز وزنی با پوشش اضافه شد؛ شکاف: هایلایت هم‌زمان کارت/ردیف، brushing، ذخیرهٔ وزن‌ها در URL و مصرف endpoint از UI نیست؛ قیمت مرجع در کاتالوگ واقعی فعلاً null است و نقطه‌ها صفر می‌شوند | `decision.compare` |
| I-05 | نبض بازار حریم‌محور | P1 / F6 | نیست | `docs/adr/ADR-037-data-honesty-privacy-k-anonymity.md` (سیاست k=10) | مستند | تجمیع دوره‌ای نبض بازار با k=10، منبع/تاریخ/تأخیر داده، نمای عمومی و staff نیست | `analytics.privacy` |
| I-06 | کارت تصمیم قابل اشتراک | P2 / F6 | جزئی | `components/decision/WeightedComparison.tsx` (کارت تصمیم + QR محلی)؛ پایه: `BrochureSection.tsx` و QR | تست محلی (`quality-tests/decision-tools.spec.ts`) | تست محلی | کارت تصمیم درون‌صفحه با QR از نشانی مقایسه اضافه شد؛ شکاف: endpoint سمت سرور تولید کارت HTML/تصویر با فونت فارسی RTL، کش، URL کوتاه و محدودیت نرخ نیست | `decision.compare` |
| I-07 | کاوشگر بودجه‌ی معکوس | P2 / F6 | موجود | `Catalog/.../Decision/DecisionCalculator.cs` (`ComputeReverseBudget`)؛ `DecisionEndpoints.cs` (`POST .../compare/reverse-budget`)؛ `components/decision/ReverseBudget.tsx` | تست محلی (`DecisionCalculatorTests.cs`؛ `CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | محاسبهٔ قطعی از پرداخت ماهانه/پیش‌پرداخت/نرخ/مدت با بازهٔ ±۲ واحد درصد، حالت نامعتبر صریح و سلب مسئولیت پیاده شد؛ شکاف: UI فعلاً محاسبهٔ محلی دارد، ارز/نرخ واقعی بازار و ذخیرهٔ سناریو نیست | `decision.compare` |
| I-08 | مقایسه‌ی فقط تفاوت‌ها | P1 / F6 | موجود | `ComparePage.tsx` (`diff=1`، فقط تفاوت‌ها، خلاصه/بهترین مقدار/داده نامشخص، لینک اشتراک و QR) | `quality-tests/compare-share.spec.ts` | تست محلی | فقط تفاوت‌ها و خلاصهٔ متنی با URL و QR محلی پیاده شد؛ هم‌گام‌سازی با نمودار بازار/brushing و همگام‌سازی سروری نیست؛ تصمیم محصول: لینک فقط URL-based | `decision.compare` |
| I-09 | نمای ابعاد به مقیاس | P2 / F6 | نیست | — | — | SVG مقیاس‌دار ابعاد/فاصله محور با برچسب متنی/جدول و i18n نیست | — |
| I-10 | تریم‌یار مبتنی بر قید | P1 / F6 | موجود | `Catalog/.../Decision/DecisionCalculator.cs` (`EvaluateTrimConstraints`)؛ `DecisionEndpoints.cs` (`POST .../compare/trim-finder`)؛ `components/decision/TrimFinder.tsx` | تست محلی (`DecisionCalculatorTests.cs`؛ `CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | موتور قطعی قیدها (سقف قیمت، حداقل صندلی/قدرت، سقف طول، سوخت) با دلیل دقیق رد شامل دادهٔ ناموجود پیاده شد؛ شکاف: قیدهای بیشتر (گیربکس/دیفرانسیل/ویژگی) و ذخیرهٔ قیدها در URL نیست؛ UI فعلاً محاسبهٔ محلی دارد | `decision.compare` |
| I-11 | «این یا آن» تصمیم‌ساز | P2 / F6 | موجود | `Catalog/.../Decision/DecisionCalculator.cs` (`ComputeHeadToHead`)؛ `DecisionEndpoints.cs` (`POST .../compare/summary`)؛ `components/decision/WeightedComparison.tsx`؛ `decision/compareDecision.ts` | تست محلی (`DecisionCalculatorTests.cs`؛ `CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | مقایسهٔ وزنی چندخودرویی با وزن‌های قابل تنظیم ۰–۵، آستانهٔ پوشش ۴۰٪، حالت تساوی صریح (<۰٫۰۵) و توضیح پوشش/مبنا پیاده شد؛ شکاف: وزن‌ها در URL/سرور ذخیره نمی‌شوند و حالت دوتایی اختصاصی/روایت رتبهٔ متنی کامل نیست؛ UI فعلاً محاسبهٔ محلی دارد | `decision.compare` |
| I-12 | قیمت‌نگهبان توضیح‌پذیر | P1 / F6 | جزئی | `Catalog/.../UserAlertsEndpoints.cs`؛ `UserAlerts.cs`؛ `AlertsPage.tsx`؛ `NotificationCenter.tsx` | تست محلی (`Phase4AlertsTests.cs`؛ `e2e/phase4-alerts.spec.ts`) | قواعد هشدار جست‌وجو، تطبیق بدون تکرار و صندوق اعلام موجود است؛ دلیل تغییر قیمت، Outbox ایمیل، خلاصه‌ی روزانه/ساعت سکوت و لغو یک‌کلیکی نیست | `decision.compare` |
| I-13 | جست‌وجوی ساخت‌یافته‌ی فارسی | P1 / F5 | جزئی | پایه: `search/searchText.ts`؛ `SearchTextNormalizer.cs`؛ `search/smartPaste.ts`؛ `i18n/searchKeywords.ts`؛ `search/searchAssist.ts`؛ `FilterBar.tsx` | `quality-tests/search-command.spec.ts`؛ تست محلی (نرمال‌سازی) | تجزیهٔ برند/مدل/سال/قدرت/کارکرد/سوخت و چیپ‌های حذف توکن اضافه شد؛ چیپ‌های فیلتر ساخت‌یافته، واژگان کامل فارسی و پیشنهاد ناشناخته باقی است | — |
| I-14 | اتاق وضعیت عملیات (Staff Cockpit) | P1 / F5 | جزئی | `PlatformOutboxAdminEndpoints.cs`؛ `ArticleEndpoints.cs` (staff/preview/queue)؛ `AdminConsolePage.tsx`؛ `AdminContentPanel.tsx` (صف تحریریه، گردش تأیید/انتشار/زمان‌بندی، نسخه‌ها و نقش‌محوری)؛ `AdminFeatureFlagsPanel.tsx`؛ `AdminConsolePage` صف انتشار کاتالوگ | تست محلی (`admin-content.spec.ts`؛ `admin-publication.spec.ts`؛ backend) | صف تحریریه و انتشار کاتالوگ و پرچم‌ها در کنسول هستند؛ صفحه‌ی یکپارچه‌ی staff-only برای رسانه‌های قرنطینه، DLQ و کارهای تأخیردار با اقدام‌های تأییدشده نیست | — |
| I-15 | مرکز شفافیت حریم محلی | P1 / F1 | موجود | `components/experience/PrivacyCenter.tsx`؛ `experience/cookieInventory.ts` (allowlist/پاک‌سازی دسته/همه، بدون Web Storage) | تست محلی (`experience.spec.ts`، `identity.spec.ts`) | لینک به تنظیمات حساب و ثبت تجمیعی رخداد پاک‌سازی ندارد | — |
| I-16 | نشانک تصمیم | P2 / F6 | جزئی | `GaragePage.tsx` (saved searches/collections سرور)؛ `Home.tsx` (بازگردانی URL)؛ `UserDiscoveryEndpoints.cs` | تست محلی (`Phase4UserDiscoveryTests.cs`) | نشانک نام‌دار شامل compareIds + TTL/نسخه/اعتبارسنجی schema و مهمان در کوکی نیست | — |
| I-17 | تور شواهد بازرسی | P1 / F6 | نیست | پایه: `InspectionReport.tsx` (آیتم‌های گزارش) | تست محلی (e2e inspection) | hotspot روی تصویر، اتصال به آیتم/شدت، فهرست هم‌زمان و نمای موبایل اسکرولی نیست | — |
| I-18 | نشان اعتماد توضیح‌پذیر | P1 / F6 | جزئی | `components/decision/EvidencePassport.tsx` (نشان verified/partial/unverified، «چرا این نشان؟» با معیار/وزن/وضعیت، منبع، رسانه و فهرست ناموجودها)؛ `Catalog/.../Decision/DecisionCalculator.cs` (`ExplainTrust`)؛ `components/ui/ProvenanceBadge.tsx` | تست محلی (`CatalogDecisionApiTests.cs`؛ `quality-tests/decision-tools.spec.ts`) | تست محلی | نشان اعتماد توضیح‌پذیر با امتیاز ۰–۱۰۰ و تاریخ محاسبه پیاده شد؛ شکاف: audit اعطا/لغو و رویدادهای پایدار تأیید سمت سرور نیست | `decision.evidence` |
| I-19 | آزمایشگاه تجربه در Storybook | P1 / F0 | جزئی | `ExperimentLab.tsx`؛ `EffectInspector.tsx`؛ `ExperimentLab.stories.tsx` | تست محلی Storybook (`storybook-experience-primitives.spec.ts`) | پیش‌نمایش کنار هم presetها زیر CPU/Network throttling، خروجی گزارش با commit/محیط و CI job اختیاری نیست | — |
| I-20 | دستیار آگهی فروشنده (بدون AI) | P1 / F2 | موجود | بک‌اند: `Commerce.Domain/SellerSubmissions/*` (آگرگیت جدا از `Listing` طبق ADR-006، revision/ETag، قواعد دلیل رد)؛ `Commerce.Application/SellerSubmissions/*`؛ `Commerce.Api/SellerSubmissions/SellerSubmissionsEndpoints.cs`؛ `SkiaSharpSellerPhotoProcessor` + `LocalSellerPhotoStore` + `SellerPhotoCleanupHostedService`؛ `Migrations/20261229094022_AddSellerSubmissions`؛ فرانت‌اند: `SellerPage.tsx`، `seller/sellerForm.ts`، `AdminSellerQueuePanel.tsx`، `useFormDraft`/`createServerDraftTransport`، `sdk.ts`، `App.tsx` (`/sell`) و `AdminConsolePage.tsx` (`#admin-seller-queue`) | تست محلی (`SellerSubmissionTests.cs`؛ `SellerSubmissionHandlerTests.cs`؛ `ResourceAuthorizationTests.cs`؛ `quality-tests/seller.spec.ts` ۶/۶؛ `route-a11y` مسیر `/sell` ۱۲/۱۲؛ گزارش [`reports/2026-12-29-06d0c90-local.md`](../quality/reports/2026-12-29-06d0c90-local.md)) | تست محلی | فرم گام‌به‌گام با smart paste صریح VIN/مشخصات، چک‌لیست/ترتیب/اسلات عکس، پیشنهاد کامل‌بودن، پیش‌نمایش کارت، پیش‌نویس سرور ۲۴ساعته (مهمان فقط حافظه)، آپلود امن WebP، ارسال idempotent به صف بازبینی staff با دلیل اجباری، withdraw با `If-Match`/ضد IDOR، RBAC/audit/outbox و RTL/axe پیاده شد؛ تأیید هیچ Listing عمومی/خودروی کاتالوگ نمی‌سازد (اتصال به انتشار کاتالوگ گام جدا). شکاف: اعمال/تست یکپارچگی مایگریشن روی PostgreSQL واقعی (محیط محلی `28P01`)، ذخیره‌ساز خصوصی S3/ابری (فعلاً دیسک محلی)، اتصال UI خارج از MSW به API واقعی، جریان پیام/اعلان به فروشنده پس از تصمیم staff و تست دستی صفحه‌خوان/دستگاه واقعی | — |

## ۹. نگهداری این ماتریس

- هر PR/تغییر قابلیت باید ردیف مربوطه را (وضعیت، شواهد کد/تست، سطح تأیید، شکاف، پرچم) به‌روز کند.
- تغییر وضعیت به «موجود» فقط با شواهد کد + تست محلی/مستند و ثبت محدودیت‌های تأییدنشده مجاز است.
- ادعای CI/staging/production فقط با لینک اجرای واقعی و تاریخ commit ثبت می‌شود؛ در غیر این صورت «تأییدنشده» می‌ماند.
- آستانه‌های کیفیت (JS ≤380 KiB gzip، CSS ≤60 KiB gzip، asset ≤220 KiB، axe صفر serious/critical، پوشش و Lighthouse) هرگز در این ماتریس یا گزارش‌ها کاهش نمی‌یابند.
- پرچم‌ها فقط از کاتالوگ کد-مالک ADR-033 می‌آیند؛ پرچم خصوصی 6C هرگز در endpoint عمومی افشا نمی‌شود و پیش‌فرض همه خاموش است.
