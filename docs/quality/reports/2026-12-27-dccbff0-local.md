# گزارش کیفیت — بستهٔ D1/D2/D3/P1/P2/C1/C3 روی `dccbff0`

## ۰. شناسنامه گزارش

| فیلد | مقدار |
|---|---|
| شناسه گزارش | `QR-2026-12-27-dccbff0-local` |
| Commit مبنای محصول | `dccbff08e30cbbbed0bad36952b37906fdd700d2` (`dccbff0`) |
| Commit/نسخهٔ مستندات (در صورت تفاوت) | commit مستندات پس از محصول (شامل همین گزارش، `reality-matrix.md`، `tech-debt.md`، `permission-matrix.md`، `frontend-quality.md` و Quality README) فقط مستندات را تغییر داده است؛ کد محصول همان `dccbff0` است |
| تاریخ اجرا | ۲۰۲۶-۱۲-۲۷ (محلی) |
| محیط | Windows، .NET SDK 10.0.101، Node.js + pnpm 9.12.0، Playwright Chromium، PostgreSQL پرتابل ۱۷.۱۲ روی `127.0.0.1:55432` (`velora_test`) |
| دامنهٔ سنجش | D1 (Search Assist و چیپ‌های حذف توکن)، D2 (Smart Paste صریح در Command Palette + مسیرهای مقالات/آفلاین وابسته به پرچم)، D3 (اشتراک Compare با URL، فقط تفاوت‌ها، خلاصه/دادهٔ نامشخص، کپی/QR)، P1 (پرچم‌های عمومی فرانت با TTL ۱۵ثانیه‌ای، fail-closed، بدون Web Storage)، P2 (پنل ادمین پرچم‌ها فقط allowlist عمومی با ETag/If-Match)، C1 (مقالات عمومی/خواننده/SEO/پیشرفت مطالعه)، C3 (بستهٔ آفلاین opt-in با کش اختصاصی سرویس‌ورکر) |
| نویسنده/مالک گزارش | نقش QA/توسعه‌دهنده (ثبت‌شده در مخزن) |
| سطح تأیید کلی | تست محلی — نه CI، نه staging، نه production |
| وضعیت کلی | قبول محلی با محدودیت‌های ثبت‌شده |

## ۱. خلاصه اجرایی

- بستهٔ working tree که از دور قبل نیمه‌کاره مانده بود تکمیل، تست و روی `main` (بدون push) در
  commit `dccbff0` ثبت شد. commit والد بک‌اند `5ecb60d` است (seed روشن پرچم‌های محتوایی و
  محدودکردن پنل ادمین به allowlist عمومی).
- **وب:** `typecheck`، `lint`، `lint:css`، `build`، `web:size`، `lint:i18n`، `lint:forbidden`،
  `quality:test` (۶۵/۶۵)، `web:quality` (**۴۸۵/۴۸۵**)، `web:quality:storybook` (۳۵/۳۵)،
  `web:quality:pwa` (۳/۳)، `link-check` (۱۱۸ سند) و `git diff --check` سبز شدند.
- **حجم:** JS ۲۶۶٫۵/۳۸۰، CSS ۳۶٫۷/۶۰، بزرگ‌ترین asset ۱۶۴٫۸/۲۲۰ KiB gzip — هیچ آستانه‌ای
  کاهش نیافت.
- **بک‌اند (روی درخت `dccbff0` شامل `5ecb60d`):** Release build با ۰ هشدار/۰ خطا؛ unit
  ۵۳۲/۵۳۲؛ architecture ۱۵/۱۵؛ integration هدفمند تغییرات این دور روی PostgreSQL محلی ۱۷.۱۲:
  `PlatformFeatureFlagApiTests` ۵/۵ و `ContentArticleWorkflowApiTests` ۸/۸. اجرای کامل مجموعهٔ
  integration در پنجرهٔ ۱۵ دقیقه‌ای محلی به پایان نرسید (timeout بدون خروجی خطا؛ نه شکست تست)؛
  آخرین اجرای کامل تأییدشده **۱۴۵/۱۴۵** روی `d03fbd6` بود.
- **پایداری تست:** نوسان `identity.spec.ts` در Privacy Center با شکست واقعی `color-contrast`
  بازتولید و علتش (انیمیشن pop-in دیالوگ که axe وسط آن نمونه‌برداری می‌کرد) با انتظار برای
  پایان انیمیشن‌های عنصر پیش از axe در همان تست تثبیت شد؛ آستانهٔ axe دست‌نخورده است و اجرای
  کامل بعدی ۴۸۵/۴۸۵ شد.
- گیت پرچم `content.articles`/`content.offline-pack` در UI (`FeatureGate`) است، نه در
  endpointهای عمومی Content؛ این شکاف صادقانه در `tech-debt.md`، `permission-matrix.md` و
  `reality-matrix.md` ثبت شده است.

## ۲. Commit و محیط

| مورد | مقدار |
|---|---|
| Commit محصول | `dccbff08e30cbbbed0bad36952b37906fdd700d2` (`dccbff0`) |
| Commit والد | `5ecb60d` (seed پرچم‌های محتوایی روشن و پنل ادمین فقط عمومی) |
| تاریخ commit | ۲۰۲۶-۱۲-۲۷ |
| سیستم‌عامل | Windows |
| .NET | SDK 10.0.101 (`Velora.slnx`, Release) |
| Node/pnpm | Node.js + pnpm 9.12.0 |
| مرورگر تست | Playwright Chromium (Windows) |
| PostgreSQL تست | پرتابل ۱۷.۱۲ روی `127.0.0.1:55432`، دیتابیس `velora_test` |
| CI / staging / production | اجرا نشده/تأییدنشده |

## ۳. تفکیک سطح ادعا

| سطح | وضعیت | شاهد/یادداشت |
|---|---|---|
| طراحی‌شده | بله | تصمیم‌های D1/D2/D3/P1/P2/C1/C3 ثبت‌شده در رجیستر تصمیم‌ها و نقشهٔ راه؛ انطباق با ADR-033/034/035/037 |
| پیاده‌شده | بله | `src/Clients/web/src/search/*`، `components/SearchAssist.tsx`، `components/SiteCommandPalette.tsx`، `components/ComparePage.tsx`، `flags/*`، `components/AdminFeatureFlagsPanel.tsx`، `components/content/*`، `offline/offlinePackStore.ts`، `scripts/build-service-worker.mjs` |
| تست محلی | بله | جدول‌های ۴ و ۵ همین گزارش؛ `web:quality` ۴۸۵/۴۸۵، بک‌اند build/unit/architecture و integration هدفمند (پرچم‌ها ۵/۵، محتوا ۸/۸)؛ integration کامل در پنجرهٔ ۱۵ دقیقه‌ای تایم‌اوت شد |
| CI سبز (همان commit) | خیر/نامشخص | `HEAD` تأییدنشده؛ آخرین CI سبز مستندشده `c5f12d2` (run `48981884915`) است و به این commit مربوط نیست؛ push انجام نشد |
| staging | خیر | محیط staging و تصمیم میزبانی (ADR-009) باز است |
| production | خیر | هیچ استقرار production/cloud در این دور انجام نشده است |

## ۴. دستورها و نتایج

| # | دسته | دستور واقعی | نتیجه | تعداد/خروجی کلیدی | مدت | آستانه/یادداشت |
|---|---|---|---|---|---|---|
| 1 | ساخت بک‌اند | `dotnet build Velora.slnx -c Release --nologo -v q` | موفق | ۰ هشدار، ۰ خطا | ثبت نشده | روی درخت `dccbff0` |
| 2 | تست واحد | `dotnet test tests\Velora.UnitTests\Velora.UnitTests.csproj -c Release --no-build --nologo --logger "console;verbosity=minimal"` | موفق | ۵۳۲/۵۳۲ موفق، ۰ ناموفق، ۰ ردشده | ۹s | — |
| 3 | تست معماری | `dotnet test tests\Velora.Architecture.Tests\Velora.Architecture.Tests.csproj -c Release --no-build --nologo --logger "console;verbosity=minimal"` | موفق | ۱۵/۱۵ موفق | ۵s | — |
| 4a | تست یکپارچگی هدفمند (پرچم‌ها) | `$env:VELORA_TEST_DB='Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'; dotnet test tests\Velora.IntegrationTests\Velora.IntegrationTests.csproj -c Release --no-build --nologo --filter "FullyQualifiedName~PlatformFeatureFlagApiTests" --logger "console;verbosity=minimal"` | موفق | ۵/۵ موفق، ۰ ناموفق، ۰ ردشده | ۱m ۳۶s | PostgreSQL محلی ۱۷.۱۲ |
| 4b | تست یکپارچگی هدفمند (محتوا) | همان دستور با `--filter "FullyQualifiedName~ContentArticleWorkflowApiTests"` | موفق | ۸/۸ موفق، ۰ ناموفق، ۰ ردشده | ۲m ۳۲s | PostgreSQL محلی ۱۷.۱۲ |
| 4c | تست یکپارچگی کامل | همان متغیر و `dotnet test tests\Velora.IntegrationTests\Velora.IntegrationTests.csproj -c Release --no-build --nologo --logger "console;verbosity=minimal"` | ناقص/تایم‌اوت | در پنجرهٔ ۱۵ دقیقه‌ای محلی به پایان نرسید و بدون خروجی خطا متوقف شد؛ نتیجهٔ شکست/موفقیتی ثبت نشد | > ۱۵m | آخرین اجرای کامل تأییدشده ۱۴۵/۱۴۵ روی `d03fbd6` بود؛ بازاجرای کامل با زمان کافی در فاز بعد انجام می‌شود |
| 5 | TypeScript | `pnpm typecheck` (در `src/Clients/web`) | موفق | بدون خطا | ثبت نشده | `tsconfig.app.json` و `tsconfig.node.json` |
| 6 | Lint وب | `pnpm lint` (در `src/Clients/web`) | موفق | بدون خطا | ثبت نشده | ESLint |
| 7 | Stylelint | `pnpm --dir src/Clients/web run lint:css` | موفق | بدون خطا | ثبت نشده | رنگ خام بیرون از توکن ممنوع |
| 8 | ساخت وب | `pnpm web:build` | موفق | build + `sw.js` تولید شد | ثبت نشده | شامل چانک‌های lazy مقالات/آفلاین |
| 9 | بودجهٔ حجم | `pnpm web:size` | موفق | JS ۲۶۶٫۵/۳۸۰، CSS ۳۶٫۷/۶۰، بزرگ‌ترین asset ۱۶۴٫۸/۲۲۰ KiB gzip | ثبت نشده | آستانه‌ها بدون کاهش |
| 10 | i18n lint | `pnpm lint:i18n` | موفق | بدون متن hardcoded بیرون از `src/i18n` | ثبت نشده | واژگان کلیدی جست‌وجو در `src/i18n/searchKeywords.ts` |
| 11 | Forbidden lint | `pnpm lint:forbidden` | موفق | بدون Web Storage/HTML خام/eval | ثبت نشده | — |
| 12 | کیفیت وب | `pnpm web:quality` | موفق | **۴۸۵/۴۸۵** موفق؛ ۳۴ visual، ۳۲۴ axe/reflow/پنل تم، ۷ keyboard، ۳ contrast، ۶ View Transitions، ۵ print و ۱۰۶ سایر (از جمله `search-command` 8، `compare-share` 7، `content-flags` 8، `admin-publication` 2، `identity` 5) | ۲٫۴m | Chromium Windows؛ صفر serious/critical axe |
| 13 | Storybook a11y | `pnpm web:quality:storybook` | موفق | ۳۵/۳۵ موفق | ۱٫۴m | ۳ سناریوی تم/زبان |
| 14 | PWA | `pnpm web:quality:pwa` | موفق | ۳/۳ موفق | ۱۵٫۶s | بدون کش `/api/*` یا دادهٔ خصوصی |
| 15 | تست ابزار کیفیت/امنیت | `pnpm quality:test` | موفق | ۶۵/۶۵ موفق | ثبت نشده | شامل تست‌های SW بستهٔ آفلاین |
| 16 | گیت مستندات | `pnpm link-check` | موفق | ۱۱۸ سند پیش از افزودن گزارش جدید؛ پس از افزودن گزارش و ویرایش مستندات، اجرای نهایی **۱۱۹ سند** بدون لینک شکسته | ثبت نشده | — |
| 17 | گیت diff | `git diff --check` | موفق | بدون خطای whitespace | ثبت نشده | — |
| 18 | بررسی رمزگذاری | اسکریپت محلی روی ۳۲ فایل تغییریافته/جدید `git status` | موفق | `styles.css` BOM=true/CRLF=0؛ `messages.ts` BOM=false/CRLF=0؛ سایر فایل‌ها UTF-8 بدون BOM و LF | ثبت نشده | — |
| 19 | E2E کامل با API واقعی | اجرا نشد | — | — | — | خارج از دامنهٔ این دور |
| 20 | Lighthouse / k6 / Docker compose / S3 واقعی / SMTP | اجرا نشد | — | — | — | محدودیت‌های محیطی/مرحلهٔ بعد |

## ۵. نتایج تفصیلی

### ۵.۱ D1 — Search Assist و چیپ‌های جست‌وجو

- `src/Clients/web/src/search/searchAssist.ts` و `components/SearchAssist.tsx` اضافه شدند؛
  `FilterBar.tsx` چیپ‌های قابل‌حذف توکن را رندر می‌کند و `Home.tsx` در حالت بی‌نتیجه آن را
  نمایش می‌دهد.
- درخواست پیشنهاد با تأخیر ۱۸۰ms و `AbortController` انجام می‌شود. وقتی فیلتر فعال است،
  پیشنهاد واژهٔ سرور سرکوب و فقط راهنمای ساده‌سازی/حذف فیلتر نمایش داده می‌شود.
- `handlers.ts` جست‌وجوی mock را توکنی با AND کرد و بازیابی تک‌ویرایشی غلط املایی را فقط در
  نبود تطابق مستقیم اضافه کرد (مثلاً `bnw` → پیشنهاد BMW) تا حالت بی‌نتیجه در تست محلی قابل
  دسترسی باشد؛ نتایج عادی همچنان تطابق دقیق توکن‌ها هستند.
- تست‌ها در `quality-tests/search-command.spec.ts`: حذف چیپ، پیشنهاد ساده‌سازی در بی‌نتیجه‌ها،
  «منظورتان این بود؟» `bnw` → BMW M5 و ساده‌سازی فیلتر فعال.

### ۵.۲ D2 — Smart Paste و Command Palette

- `search/smartPaste.ts` تشخیص صریح paste VIN (طول ۱۷، نویسه‌های مجاز، رقم کنترل با پیام
  روشن) و مشخصات (برند/مدل/سال/قدرت/کارکرد/سوخت) را انجام می‌دهد؛ دیکشنری کلیدواژه‌ها به
  `src/i18n/searchKeywords.ts` منتقل شد تا `lint:i18n` سبز بماند.
- `CommandPalette.tsx` پراپ‌های `onPaste`/`notice` و تلهٔ فوکوس تعمیم‌یافته گرفت؛
  `SiteCommandPalette.tsx` پنل Smart Paste با کپی VIN، اعمال مشخصات در جست‌وجو (سوخت به‌صورت
  توکن `search`)، پاک‌شدن notice با ویرایش عبارت، و مسیرهای `/articles` و `/offline` وابسته به
  پرچم را اضافه کرد. هیچ خواندن پس‌زمینه‌ای از clipboard یا سرویس بیرونی وجود ندارد.
- تست‌ها: VIN معتبر/نامعتبر/نویسهٔ ممنوع/هشدار رقم کنترل، کپی، فقط paste صریح، مشخصات fa/en
  و اعمال در جست‌وجو، و نمایش/پنهان‌شدن مسیرهای پالت بر اساس پرچم و fail-closed.

### ۵.۳ D3 — Compare لینک‌پذیر

- `ComparePage.tsx`: پارامترهای `ids` و `diff` در URL، خلاصهٔ تفاوت‌ها/بهترین مقدار، فیلتر
  فقط تفاوت‌ها، اعلام `compare.missing` و `compare.noDifferences`، لینک اشتراک با کپی و
  `QrCode`، حذف خودرو در حالت لینک با ویرایش `ids`.
- اصلاح `clearAll()`: در حالت لینک اگر انتخاب محلی پنهانی هم وجود داشته باشد پاک می‌شود تا
  بعد از حذف `ids` مقایسهٔ محلی به‌جای حالت خالی ظاهر نشود؛ تست رگرسیون اضافه شد.
- `quality-tests/compare-share.spec.ts` با ۷ تست: بارگذاری لینک و خلاصه/فقط تفاوت‌ها،
  `diff=1`، کپی/QR، خطای clipboard، حذف/پاک‌کردن URL، خطای شناسهٔ نامعتبر با retry، حالت
  بدون تفاوت و پاک‌سازی انتخاب محلی پنهان.

### ۵.۴ P1/P2/C1/C3

- **P1:** `flags/featureFlags.ts` فقط ۶ کلید عمومی allowlist را می‌شناسد، TTL ۱۵ثانیه‌ای
  حافظه‌ای، fail-closed، بدون Web Storage، با `refreshFeatureFlags`؛ `FeatureFlagsBoot.tsx` و
  `FeatureGate.tsx` (با استثنای مقالهٔ ذخیره‌شدهٔ آفلاین) اضافه شدند.
- **P2:** `AdminFeatureFlagsPanel.tsx` فقط allowlist عمومی را نشان می‌دهد؛ به‌روزرسانی با
  `If-Match` و مدیریت صادق ۴۰۹/۴۱۲/۴۲۸/۴۰۱/۴۰۳؛ پس از تغییر موفق پرچم‌ها refresh می‌شوند.
  `adminApi.ts` و `sdk.ts` هم‌تراز شدند.
- **C1:** `components/content/ArticlesPage.tsx`، `ArticleReaderPage.tsx`، `ArticleBlocks.tsx`؛
  رندر بلوک‌های ساخت‌یافتهٔ امن بدون HTML خام، SEO/JSON-LD در `ssr/seo.ts`، preload مسیر و
  progressbar مطالعه؛ fixtures مقالات در `mocks/fixtures/articles.ts`.
- **C3:** `offline/offlinePackStore.ts` و `components/content/OfflinePackPage.tsx`؛ کش
  اختصاصی `velora-offline-pack-*` در `build-service-worker.mjs` که در activate حفظ می‌شود؛
  `/api/*` هرگز کش نمی‌شود؛ fallback مقالهٔ ذخیره‌شده برای مقاله‌ای که کاربر صریحاً ذخیره کرده
  است. تست‌های واحد SW در `tools/quality/lib/pwa.test.mjs`.
- **تست‌ها:** `quality-tests/content-flags.spec.ts` با ۸ تست (پرچم‌ها، گیت، مقالات/خواننده،
  بستهٔ آفلاین، پنل ادمین و axe)؛ مسیرهای `/articles`، `/articles/trim-comparison-guide` و
  `/offline` به ماتریس تم/زبان/reflow `route-a11y.spec.ts` اضافه شدند (۲۵ مسیر، ۳۰۰ تست axe،
  مجموع ۳۲۴ تست فایل).

### ۵.۵ شکست‌ها/نوسان‌ها

- **شکست واقعی و رفع آن (`identity.spec.ts`):** اجرای اول `web:quality` پس از افزودن
  مسیرهای جدید ۴۸۳/۴۸۴ شد؛ تست
  `renders calm-safe ornaments and caps Canvas DPR while keeping text contrast` پس از پاک‌کردن
  لهجهٔ فصلی در Privacy Center یک نقض `color-contrast` serious از axe گرفت. بازتولید با
  اجرای هدفمند همان فایل نشان داد دیالوگ `.privacy-dialog` انیمیشن `velora-pop-in` با
  `opacity: 0 → 1` دارد و axe در بار هم‌زمان می‌توانست فریم میانی را اندازه‌گیری کند. اصلاح
  در `quality-tests/identity.spec.ts`: پیش از فراخوانی axe، تست تا پایان
  `element.getAnimations()` منتظر می‌ماند. هیچ آستانه‌ای یا قاعده‌ای از axe حذف/کاهش نیافت؛
  پس از اصلاح، همان فایل ۵/۵ و اجرای کامل بعدی `web:quality` ۴۸۵/۴۸۵ موفق شد.
- در اجرای نهایی این دور هیچ تست ناموفقی باقی نماند.

## ۶. محدودیت‌ها و موارد تأییدنشده

- **محیطی:** Docker daemon/WSL در محیط محلی در دسترس نبود؛ اجرای `docker compose`
  (Redis/MinIO/Hangfire/Prometheus/Alertmanager/nginx) تأیید نشده است. S3 واقعی/CloudFront
  تست نشد؛ SMTP واقعی/SPF/DKIM/DMARC در این دور اجرا نشد.
- **ابزاری:** اجرای کامل مجموعهٔ integration روی `dccbff0` در پنجرهٔ ۱۵ دقیقه‌ای محلی تایم‌اوت
  شد (فقط دو کلاس هدفمند `PlatformFeatureFlagApiTests` ۵/۵ و `ContentArticleWorkflowApiTests`
  ۸/۸ اجرا و سبز شدند؛ آخرین اجرای کامل ۱۴۵/۱۴۵ روی `d03fbd6` بود)؛ `e2e` کامل روی API واقعی
  در این دور اجرا نشد، Lighthouse و k6 اجرا نشدند،
  coverage gate در این دور اجرا نشد، `openapi:check` در این دور بازاجرا نشد (تغییر API
  بک‌اند در `dccbff0` وجود ندارد؛ تغییرات بک‌اند `5ecb60d` در گزارش قبلی/commit خودش ثبت
  شده‌اند) و بازبینی دستی صفحه‌خوان/Firefox/Safari/دستگاه واقعی انجام نشد؛ بیس‌لاین‌های
  visual فقط Windows/Chromium هستند.
- **دامنه‌ای:** D1/D2/D3/P1/P2/C1/C3 عمدتاً با mock (MSW) در `web:quality` تأیید شدند؛
  endpointهای عمومی Content (`/api/v1/content/articles`، `/{slug}`، `/offline-pack`) خودشان
  پرچم `content.*` را enforce نمی‌کنند و گیت در `FeatureGate` فرانت‌اند است. UI مدیریت محتوای
  کارکنان ساخته نشده است. Smart Paste فقط با paste صریح در Command Palette فعال است و شامل
  lookup واقعی VIN/فرم فروشنده نیست. Compare فقط URL-based است (بدون لینک کوتاه سروری یا
  همگام‌سازی بین دستگاه‌ها). D1 شامل semantic/voice، مجموعهٔ ارزیابی فارسی و پیشنهاد
  بدنه/سوخت مشابه نیست.
- **بیرونی/مسدود:** CI روی `dccbff0` یا `HEAD` تأییدنشده است؛ آخرین CI سبز مستندشده
  `c5f12d2` (run `48981884915`) است و `e2e` هرگز روی GitHub اجرا نشده است. staging وجود
  ندارد؛ cloud apply/PITR، PSP، Legal، KPI، داده/رسانهٔ مجوزدار و بودجه تأییدنشده‌اند.
  پرچم‌های خصوصی 6C پیش‌فرض خاموش و از API/UI عمومی پنهان‌اند.

## ۷. Artifacts

| شاهد | مسیر/لینک | وضعیت | توضیح |
|---|---|---|---|
| کد جست‌وجو/پیشنهاد | [`searchAssist.ts`](../../../src/Clients/web/src/search/searchAssist.ts)، [`SearchAssist.tsx`](../../../src/Clients/web/src/components/SearchAssist.tsx)، [`FilterBar.tsx`](../../../src/Clients/web/src/components/FilterBar.tsx) | کامیت‌شده (`dccbff0`) | چیپ‌های حذف توکن و پیشنهاد بی‌نتیجه/ساده‌سازی فیلتر |
| کد Smart Paste | [`smartPaste.ts`](../../../src/Clients/web/src/search/smartPaste.ts)، [`searchKeywords.ts`](../../../src/Clients/web/src/i18n/searchKeywords.ts)، [`SiteCommandPalette.tsx`](../../../src/Clients/web/src/components/SiteCommandPalette.tsx)، [`CommandPalette.tsx`](../../../src/Clients/web/src/components/ui/CommandPalette.tsx) | کامیت‌شده (`dccbff0`) | VIN/مشخصات، کپی، اعمال در جست‌وجو، مسیرهای پرچم‌دار |
| کد Compare | [`ComparePage.tsx`](../../../src/Clients/web/src/components/ComparePage.tsx) | کامیت‌شده (`dccbff0`) | `ids`/`diff`، خلاصه/فقط تفاوت‌ها/دادهٔ نامشخص، کپی/QR، پاک‌سازی لینک و انتخاب محلی |
| پرچم‌ها | [`featureFlags.ts`](../../../src/Clients/web/src/flags/featureFlags.ts)، [`FeatureGate.tsx`](../../../src/Clients/web/src/flags/FeatureGate.tsx)، [`FeatureFlagsBoot.tsx`](../../../src/Clients/web/src/flags/FeatureFlagsBoot.tsx)، [`AdminFeatureFlagsPanel.tsx`](../../../src/Clients/web/src/components/AdminFeatureFlagsPanel.tsx) | کامیت‌شده (`dccbff0`) | allowlist عمومی، TTL ۱۵ثانیه، fail-closed، پنل ادمین با ETag |
| محتوا/آفلاین | [`components/content/`](../../../src/Clients/web/src/components/content/)، [`offlinePackStore.ts`](../../../src/Clients/web/src/offline/offlinePackStore.ts)، [`build-service-worker.mjs`](../../../src/Clients/web/scripts/build-service-worker.mjs) | کامیت‌شده (`dccbff0`) | مقالات/خواننده/SEO، بستهٔ opt-in و کش `velora-offline-pack-*` |
| تست‌های کیفیت جدید/به‌روز | [`compare-share.spec.ts`](../../../src/Clients/web/quality-tests/compare-share.spec.ts)، [`content-flags.spec.ts`](../../../src/Clients/web/quality-tests/content-flags.spec.ts)، [`search-command.spec.ts`](../../../src/Clients/web/quality-tests/search-command.spec.ts)، [`route-a11y.spec.ts`](../../../src/Clients/web/quality-tests/route-a11y.spec.ts)، [`identity.spec.ts`](../../../src/Clients/web/quality-tests/identity.spec.ts) | کامیت‌شده (`dccbff0`) | ۷ + ۸ + ۸ تست جدید/گسترش‌یافته، ۲۵ مسیر axe و تثبیت انیمیشن دیالوگ |
| تست SW | [`tools/quality/lib/pwa.test.mjs`](../../../tools/quality/lib/pwa.test.mjs) | کامیت‌شده (`dccbff0`) | حفظ کش بستهٔ آفلاین و جدایی از پوسته |
| ماتریس واقعیت | [`docs/roadmap/reality-matrix.md`](../../roadmap/reality-matrix.md) | کامیت‌شده (commit مستندات) | آمار ۳۰ موجود/۴۰ جزئی/۳۲ نیست/۱۸ تعویق/۷ نامنطبق و ۲۰ ایده |
| بدهی فنی/ماتریس مجوز/کیفیت فرانت | [`tech-debt.md`](../../engineering/tech-debt.md)، [`permission-matrix.md`](../../security/permission-matrix.md)، [`frontend-quality.md`](../../engineering/frontend-quality.md) | کامیت‌شده (commit مستندات) | کاهش بدهی و ثبت شکاف گیت پرچم Content |
| گزارش‌های مرتبط | [`2026-12-26-a468200-local.md`](2026-12-26-a468200-local.md)، [`2026-12-27-d03fbd6-local.md`](2026-12-27-d03fbd6-local.md) | کامیت‌شده | شواهد محلی دورهای قبل |
| خروجی خام اجرا | نگهداری نشد (لاگ‌های محلی در `%TEMP%`) | — | خلاصه/دستور/نتیجه در همین گزارش ثبت شده است |

## ۸. تصمیم‌ها، انحراف‌ها و استثناها

| تصمیم/استثنا | دلیل | ADR/مرجع | مالک | تاریخ بازبینی |
|---|---|---|---|---|
| D3 فقط URL-based (`ids`/`diff`) با `QrCode` موجود | بدون Web Storage/سرور؛ حریم و سادگی | تصمیم محصول این دور؛ [ADR-037](../../adr/ADR-037-data-honesty-privacy-k-anonymity.md) | محصول/فرانت‌اند | بازبینی بعدی |
| Smart Paste فقط با paste صریح در Command Palette | پرهیز از خواندن پس‌زمینهٔ clipboard و سرویس بیرونی | تصمیم محصول این دور | فرانت‌اند/امنیت | بازبینی بعدی |
| گیت پرچم‌های Content در UI، نه endpoint عمومی | endpointهای عمومی موجود در این دور تغییر نکردند؛ شکاف صریح ثبت شد | [ADR-033](../../adr/ADR-033-feature-flags.md)، [ADR-034](../../adr/ADR-034-content-module-versioning.md)، [ADR-035](../../adr/ADR-035-offline-public-pack.md) | بک‌اند/محصول | پیش از G1 |
| `content.articles`/`content.offline-pack` seed روشن با مصوبهٔ محصول (`5ecb60d`) | محتوای عمومی بدون افشای دادهٔ خصوصی؛ `decision.*` و 6C خاموش | [ADR-033](../../adr/ADR-033-feature-flags.md) | محصول | هر تغییر پرچم |
| تثبیت تست `identity` با انتظار پایان انیمیشن دیالوگ | حذف نوسان نمونه‌برداری axe بدون کاهش آستانه | همین گزارش | QA | اگر تکرار شد |
| بدون کاهش آستانهٔ حجم/axe/پوشش/Lighthouse | سیاست ثابت VELORA | §۷.۲ راهنمای اجرایی؛ [`quality-gates.md`](../../security/quality-gates.md) | QA/تک‌لید | هر گزارش جدید |
| عدم ادعای CI/staging برای `dccbff0` | CI روی این commit اجرا نشده و push انجام نشد | §۸.۵ نقشهٔ راه | QA | تا اجرای CI واقعی پس از push |
| 6C پیش‌فرض خاموش/معوق | گیت‌های ADR/داده/مجوز/بودجه/ارزیابی | [ADR-038](../../adr/ADR-038-realtime-sse.md)، [ADR-039](../../adr/ADR-039-passkey-webauthn.md) | مالک محصول + معمار | F6C |

## ۹. اقدام‌های بعدی و گیت خروج

- [x] D1/D2 پیاده و D3 با لینک‌پذیری، فقط تفاوت‌ها، دادهٔ نامشخص، کپی/QR و پاک‌سازی کامل شد.
- [x] نوسان `identity.spec.ts` با تثبیت زمان‌بندی انیمیشن (نه کاهش آستانه) رفع و با اجرای
  کامل ۴۸۵/۴۸۵ تأیید شد.
- [x] مستندات وضعیت/بدهی/مجوز/کیفیت و ماتریس واقعیت به‌روزرسانی شدند.
- [x] `pnpm link-check` (۱۱۹ سند) و `git diff --check` روی مستندات نهایی تمیزند.
- [x] گزارش در [`README.md`](../README.md) فهرست شده است.
- **بعدی (طبق ترتیب انتخاب‌شده):**
  1. فاز Lighthouse محلی روی HEAD (۷ مسیر عمومی: خانه، کاتالوگ/جست‌وجو، جزئیات خودرو، مقایسه،
     فهرست مقالات، خوانندهٔ مقاله، بستهٔ آفلاین) در موبایل و دسکتاپ با حفظ آستانه‌ها و افزودن
     بودجه‌های LCP ≤ 2.5s، CLS ≤ 0.1، TBT ≤ 200ms؛ بدون push.
  2. تکمیل Quality Suite (افزودن specهای جاافتاده به CI، تفکیک بیس‌لاین visual بر اساس
     پلتفرم، آماده‌سازی CI بدون اجرای push).
  3. Network Graph (`decision.graph`) و سپس TCO Explorer (`decision.tco`) با پرچم پیش‌فرض
     خاموش و تست‌های مربوطه.
  4. شکاف‌های باقی‌مانده: گیت سرور-ساید پرچم‌های Content، Content Admin UI، server drafts،
     یکپارچگی optimistic concurrency، DLQ/staff cockpit، وابستگی‌های بیرونی.
