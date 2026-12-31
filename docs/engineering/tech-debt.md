# بدهی فنی (§۴۰.۹)

- **۱۰–۲۰٪ ظرفیت Sprint** برای بدهی؛ ثبت (موضوع/تأثیر/مالک/اولویت/موعد); refactor؛ بدون scope creep. → Risk Register + PR.

## ثبت بدهی‌های فرانت‌اند (۲۰۲۶-۱۲-۲۳)

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| `lang`/`dir` سند ایستای `index.html` بدون JavaScript برای مسیرهای `/en` همچنان `fa`/`rtl` است (با JavaScript، `theme-init.js` پیش از رنگ‌آمیزی اصلاح می‌کند) | فقط در حالت بدون JavaScript برای مسیرهای SPA انگلیسی | باز (جزئی) | تیم فرانت‌اند / پایین |
| بیس‌لاین‌های Visual Regression فقط Windows/Chromium هستند (`-chromium-win32.png`) و در CI لینوکس اجرا نمی‌شوند؛ گیت محلی `pnpm web:quality:visual` است و تولید بیس‌لاین لینوکس نیازمند محیط Linux/CI است | تفاوت رندر پلتفرم‌ها پوشش خودکار ندارد | باز (محدودیت آگاهانه، تفکیک پلتفرمی صریح) | تیم فرانت‌اند / پایین |
| جاب `web-quality` در CI همهٔ ۲۲ spec مستقل از پلتفرم را اجرا می‌کند ولی آرتیفکت‌های HTML/JUnit آن و جاب‌های `web-quality`/`e2e` هنوز روی GitHub اجرا نشده‌اند | سبز بودن CI برای HEAD فعلی نامعلوم است | در انتظار اجرا | DevOps / بالا |
| استوری‌های Storybook به ۲۳ استوری در ۱۰ فایل رسید (از جمله CommandPalette باز/خالی و DataGrid خالی) ولی همهٔ صفحات/حالت‌ها پوشش ندارند | مستندسازی/بازبینی کامپوننت ناقص است | باز (کاهش‌یافته) | تیم فرانت‌اند / پایین |
| جاب `e2e` به CI اضافه شده ولی هنوز روی GitHub اجرا نشده است | سبز بودن CI برای HEAD فعلی نامعلوم است | در انتظار اجرا | DevOps / بالا |
| بازبینی دستی صفحه‌خوان/کیبورد و مرورگرهای Firefox/Safari انجام نشده | WCAG فراتر از axe خودکار و سازگاری بین‌مرورگری تأیید نشده | باز | تیم فرانت‌اند / متوسط |

بدهی‌های رفع‌شده در این دورها: حذف `window.prompt` (جایگزین `TextPromptDialog`)، بومی‌سازی
`404`/`ErrorBoundary`/`offline.html`، جایگزینی تاریخ‌های بدون زبان با
`formatDate`/`formatDateTime`، افزودن اسکیپ‌لینک/`main-content` سراسری، دوزبانه‌شدن پوستهٔ
ایستا و `manifest.webmanifest`، تنظیم `lang`/`dir` پیش از هیدریشن برای مسیرهای `/en` در
`theme-init.js` و گسترش Storybook به ۲۰ استوری در ۹ فایل (همراه با بازبینی محلی
`build:ssg`/`ssr:check`/`verify-ssr`).

در دور پوشش E2E/دسترس‌پذیری (۲۰۲۶-۱۲-۲۳) نیز: axe مسیرها به ۲۲ مسیر × ۳ تم × ۲ زبان
(۱۳۲ تست) + ۱۲ تست reflow ۳۲۰px رسید؛ axe استوری‌ها سه سناریوی تم/زبان را روی ۲۳ استوری در
۱۰ فایل اجرا می‌کند؛ تست‌های کیبورد/فوکوس/دیالوگ (`keyboard-a11y.spec.ts`، ۷ تست) به
`test:quality` و جاب `web-quality` اضافه شدند؛ Storybook به `CommandPalette` (باز/خالی) و
`DataGrid` خالی گسترش یافت و نقض واقعی `aria-controls` در حالت خالی `CommandPalette` کشف و
رفع شد (با گارد ایستا در `frontend.test.mjs`). بدهی‌های باز باقی‌مانده همان ردیف‌های
بیس‌لاین Windows/Chromium، نبود بازبینی دستی صفحه‌خوان/Firefox/Safari، پوشش‌نشدن همهٔ
صفحات/حالت‌ها در Storybook و اجرانشدن CI/`e2e` روی HEAD فعلی است.

## ثبت بدهی‌های بک‌اند و اجرای محلی (۲۰۲۶-۱۲-۲۳)

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| Terraform اکنون EFS/KMS/access point کلید Data Protection و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName` را تعریف می‌کند و static check دارد، اما apply ابری انجام نشده؛ mount واقعی Fargate با IAM/TLS، نوشتن کلید توسط UID 1654، رمزگشایی متقابل چند task و restore از backup EFS/AWS Backup تأیید نشده است | چند instance ECS تا آزمون واقعی روی AWS «تأییدنشده» هستند؛ هزینه‌ی EFS/KMS CMK نیز باید در بودجه لحاظ شود؛ `StartupConfigurationGuard` در production با مقادیر Terraform pass می‌شود ولی این جای آزمون runtime را نمی‌گیرد | باز (فقط apply/آزمون ابری؛ کد و static/validate سبز) | DevOps / بالا |
| آداپتور S3 رسانه پیاده و با fake S3 محلی/static check Terraform تأیید شد، اما bucket/CloudFront/IAM task role روی AWS واقعی آزموده نشده؛ compose/MinIO اکنون init bucket/سیاست processed-only/تزریق `Media__S3__*`/پروکسی nginx دارد ولی Docker/WSL اجرای آن را ممکن نکرده | runtime واقعی آپلود/quarantine/processed روی S3/CloudFront و MinIO/nginx و رفتار CORP/CSP هنگام بارگذاری از CDN نامعلوم است | باز (apply/آزمون ابری + runtime compose) | DevOps/بک‌اند / بالا |
| Docker/WSL در این محیط در دسترس نیست؛ استک compose (PostgreSQL/Redis/MinIO/minio-init/Prometheus/Alertmanager/blackbox/otel-collector و API با `Outbox__RelayMode=Hangfire`) فقط از نظر config و static بررسی شده است | runtime واقعی Redis cart، MinIO media، scrape/firing alertها و tag ایمیج `minio/mc` (بررسی‌نشده از registry) تأیید نشده؛ Mailpit فقط native تأیید شد؛ آداپتور Hangfire روی PostgreSQL پرتابل محلی با integration واقعی تست شد، اما runtime آن در compose/ECS و جداسازی worker تأیید نشده است | باز/مسدود به محیط (Docker/WSL) | DevOps/بک‌اند / بالا |
| Hangfire outbox: schema `hangfire` توسط `Hangfire.PostgreSql` در runtime ساخته می‌شود (در EF migrations نیست)؛ اسکریپت ops برای آماده‌سازی schema (`tools/db/prepare-hangfire-schema.sql`) اضافه و روی PostgreSQL محلی تست شد؛ dashboard، retention/purge تاریخچه‌ی job و worker جدا وجود ندارد | در محیط واقعی همچنان یا کاربر DB باید مجوز `CREATE` روی database داشته باشد یا اسکریپت ops با نقش owner اجرا شود (اجرای آن روی محیط واقعی تأییدنشده)؛ رشد جدول‌های `hangfire.job`/`state` بدون purge مدیریت نمی‌شود؛ dispatcher در همان process API اجرا می‌شود و مدل مقیاس worker جدا آزموده نشده | باز (عملیاتی/استقرار؛ آماده‌سازی schema کاهش‌یافته) | DevOps/بک‌اند / متوسط |
| PITR/RDS و Redis ابری: Terraform retention/backup را تنظیم و ابزار `restore-pitr.mjs`/pgBackRest را اضافه کرده، اما apply/restore drill واقعی انجام نشده؛ auth token/RBAC الستیکی (در صورت نیاز) سیم‌کشی نشده؛ gauge `velora.cart.redis_fallback_active` و alert `VeloraCartRedisFallback` اضافه شدند اما firing واقعی آن‌ها تأییدنشده است | RTO/RPO واقعی و اشتراک cart بین چند task تأیید نشده؛ در قطعی Redis سبد بین instanceها مشترک نیست؛ اکنون health/لاگ + gauge و alert ticket برای آن وجود دارد، ولی scrape/firing واقعی روی Prometheus/Alertmanager آزموده نشده (Docker/WSL در دسترس نیست) | باز (apply/آزمون ابری + تصمیم auth token + runtime alert cart) | DevOps/بک‌اند / بالا |
| SMTP واقعی بیرونی، SPF/DKIM/DMARC، مدیریت bounce و رندر دستی Gmail/Outlook/Apple Mail تأیید نشده | فقط تحویل محلی به Mailpit اثبات شده، نه تحویل به mailbox واقعی | باز (خارجی) | تیم بک‌اند / بالا |
| key ring محلی قدیمی در `bin/<Configuration>/net10.0/dp-keys` بوده؛ ردیف‌های pending/MFA قدیمی فقط با کپی همان کلیدها به `artifacts/dev/dp-keys` یا reset داده بازگشایی می‌شوند | جابه‌جایی مسیر کلید بدون مهاجرت، ردیف‌های pending را `email.payload_unreadable` می‌کند | مستندشده/کاهش‌یافته (`dev:up` مسیر پایدار را ست می‌کند) | تیم بک‌اند / پایین |
| جاب‌های CI روی GitHub برای HEAD فعلی (از جمله جاب جدید `e2e`) اجرا نشده‌اند | سبز بودن CI برای HEAD فعلی نامعلوم است | در انتظار اجرا | DevOps / بالا |
| ~~پاک‌سازی فرمت ۲۴ فایل از دورهای قبلی پس از آخرین CI سبز: ۳ فایل تست با `WHITESPACE`، migrationها با `CHARSET`/`ENDOFLINE` و ۱۰ فایل با `FINALNEWLINE`~~ | ~~`dotnet format --verify-no-changes` کل solution روی HEAD محلی روی Windows fail می‌شود~~؛ در دور ۲۰۲۶-۱۲-۲۵ با `dotnet format Velora.slnx` رفع شد (diff فقط encoding/newline/whitespace) و `dotnet format --verify-no-changes --no-restore` کل solution محلی exit 0 است؛ اجرای GitHub CI همچنان تأییدنشده (ردیف ۴۲) | رفع‌شده (۲۰۲۶-۱۲-۲۵؛ تأیید نهایی با اجرای CI روی GitHub) | تیم بک‌اند / بالا |

بدهی‌های کاهش‌یافته/رفع‌شده در دور بک‌اند (۲۰۲۶-۱۲-۲۳): مسیر و نام key ring داده‌محافظت
قابل‌پیکربندی شد (`DataProtection:KeysPath`/`DataProtection:ApplicationName`) و guard تولیدی
آن‌ها را الزامی می‌کند؛ `compose.yaml` volume پایدار `dpkeys` را mount می‌کند؛ `dev:up` مسیر
`artifacts/dev/dp-keys` را ست می‌کند؛ Mailpit پرتابل با SHA-256 تأییدشده و اسکریپت‌های
setup/start/stop/status اضافه شد و تحویل واقعی outbox→SMTP و بازیابی key ring پس از restart
API محلی تأیید شد.

کاهش بدهی در دور Terraform Data Protection (۲۰۲۶-۱۲-۲۳): `infra/terraform/data_protection.tf`
و اتصال آن به `network.tf`/`compute.tf`/`variables.tf`/`outputs.tf` اضافه شد (EFS رمزنگاری‌شده با
KMS CMK و rotation، access point با UID/GID 1654 و مجوز 0700، SG با NFS فقط از ECS، سیاست
TLS-only، backup خودکار، task role محدود به EFS، mount با TLS/IAM و تزریق دو متغیر
Data Protection)؛ `node tools/security/check-terraform-data-protection.mjs` و تست‌های آن در
`quality:test` اضافه شدند. apply/آزمون ابری همچنان باز است.

کاهش بدهی در دور S3 رسانه (۲۰۲۶-۱۲-۲۳): ذخیره‌سازی محلی/ephemeral با آداپتور S3
(`Media:Provider=S3`، `S3MediaFileStore`، URL عمومی processed از CloudFront) جایگزین‌پذیر شد؛
سیاست bucket فقط CloudFront → `<prefix>/processed/*` با deny بدون TLS؛ task role فقط
Get/Put/Delete روی `<prefix>/quarantine/*` و `<prefix>/processed/*`؛ تزریق `Media__S3__*` به API
task؛ حذف قاعده‌ی ALB `/media/*`؛ static guard `check-terraform-media.mjs` و تست‌های fake S3.
apply/runtime ابری و runtime واقعی compose/MinIO همچنان باز است. هم‌چنین ردیف‌های رسانه‌ی
`Referenced` قدیمی با مسیر `/media/...` در حالت S3 سرو نمی‌شوند و پیش از مهاجرت باید به
processed/S3 منتقل شوند.

کاهش بدهی در دور آماده‌سازی runtime (۲۰۲۶-۱۲-۲۳): آداپتور Redis سبد خرید
(`CartSessionStore`/`RedisCartSessionStore` با Lua اتمیک، TTL ۳۰روزه، fallback in-process و
`CartHealthCheck` با `Degraded`) + guard تولیدی Redis/TLS اضافه شد و compose به MinIO/Redis
وصل شد (bucket init، سیاست خواندن فقط `processed/*`، پروکسی nginx با حفظ fileName و هدرها)؛
استک محلی observability (exporter Prometheus در collector، Prometheus، Alertmanager،
blackbox و ruleهای واقعی) سیم‌کشی و `check-runtime-wiring.mjs` + تست‌هایش به CI/quality اضافه
شد؛ Terraform رترنشن PITR/`delete_automated_backups` prod و تزریق متغیرهای Redis cart
(بدون secret در state) را گرفت و ابزارهای `restore-pitr.mjs`/`pgbackrest.mjs` + قالب بدون
credential اضافه شدند. runtime واقعی این سرویس‌ها، apply ابری، restore drill و alert cart
همچنان باز است.

کاهش بدهی در دور آداپتور Hangfire (۲۰۲۶-۱۲-۲۴): به‌جای نبود آداپتور Hangfire، اکنون
`Outbox:RelayMode=Hangfire` یک job تکرارشونده‌ی واحد `outbox-dispatcher` را روی صف اختصاصی
`outbox` با storage پستگرس (`Hangfire.PostgreSql`، schema `hangfire`) زمان‌بندی می‌کند؛ هر
پیام outbox یک job جدا نمی‌شود و همان `OutboxRelayRunner` با claim اتمیک (`FOR UPDATE SKIP
LOCKED` + lease) اجرا می‌شود. health check `hangfire` با `MinimumAvailableServers = 1` به
آمادگی اضافه شد، باگ `Queue=default` شغل تکرارشونده در تثبیت روی `Hangfire.PostgreSql 1.21.1`
رفع شد (تنظیم هم‌زمان صف صریح و `RecurringJobOptions.QueueName`)، compose و Terraform API task
روی `Outbox__RelayMode=Hangfire` تنظیم شدند و گیت `check-runtime-wiring.mjs` آن را تضمین می‌کند.
تست‌های unit/architecture و integration واقعی PostgreSQL (ساخت schema، تک‌بودن شغل تکرارشونده،
drain شدن ردیف‌های واقعی و سالم بودن readiness شامل `hangfire`) سبز شدند؛ runtime compose/ECS،
worker جدا، dashboard/retention و آماده‌سازی schema توسط ops همچنان باز است (ردیف‌های جدول بالا).

کاهش بدهی در دور تکمیل G1/runtime (۲۰۲۶-۱۲-۲۵): gauge بدون unit
`velora.cart.redis_fallback_active` روی meter ‏`Velora` تعریف شد و `RedisCartSessionStore` آن را
در هر گذار fallback/بازیابی (شامل health check) به‌روزرسانی می‌کند؛ alert
`VeloraCartRedisFallback` (ticket، ‏`max(...) == 1` به‌مدت 1m) در
`infra/observability/alert-rules.yaml` اضافه شد و `check-runtime-wiring.mjs`/تست منفی آن
wiring را تضمین می‌کنند. اسکریپت `tools/db/prepare-hangfire-schema.sql` هم برای آماده‌سازی
schema ‏`hangfire` توسط نقش ops اضافه و روی PostgreSQL پرتابل محلی تست شد. metric با
unit/integration واقعی تأیید شد؛ firing واقعی alert، scrape Prometheus و اجرای اسکریپت روی
محیط واقعی همچنان باز است.

کاهش بدهی در دور پاک‌سازی فرمت و CI (۲۰۲۶-۱۲-۲۵): ۲۴ فایل فرمت‌نشده (۱۲ migration با BOM
ناسازگار، ۹ فایل بدون newline پایانی و ۳ فایل تست با تورفتگی) فقط از نظر
encoding/newline/whitespace اصلاح شدند و `dotnet format Velora.slnx --verify-no-changes
--no-restore` کل solution اکنون محلی exit 0 است. drift انتظارهای `verify.mjs --strict` هم با
اصلاح `tools/db/lib/inspect.mjs` به ۲۹ خودرو/۱۰۵ رسانه/۲۹ listing/۱۰۵ تصویر و افزودن
`tools/db/lib/inspect.test.mjs` و به‌روزرسانی `smoke.ps1`/runbook مهاجرت رفع شد؛ drill محلی
migrate+seed+strict verify+backup/restore و smoke سبز بود. CI روی GitHub برای HEAD فعلی همچنان
اجرا نشده (ردیف ۴۲) و job `e2e` هنوز روی GitHub اجرا نشده است (ردیف ۱۲)؛ jobهای lighthouse/e2e
و سطح وب هدر/DAST در این دور محلی دوباره اجرا نشدند.

کاهش بدهی در دور داده/انتشار/ایمیل/مشاهده‌پذیری (۲۰۲۶-۱۲-۲۵): چک‌لیست انتشار خودرو از
دسترس ناشناس خارج و پشت `Catalog:read` قرار گرفت و endpoint کارکنان `publication-queue` با
قواعد هم‌سان چک‌لیست اضافه شد؛ UI پنل ادمین (`#admin-publication`) صف/چک‌لیست/گذارها را با
تست MSW و axe پوشش می‌دهد. شمارنده‌ها و gaugeهای صندوق ایمیل (`velora.email.outbox.*`) و
گروه هشدار `velora-slo-email` اضافه شدند و با unit/integration/static wiring تأیید شدند؛
`ListListingsHandler` هم به lookup دسته‌ای منتقل شد. شکاف‌های باقی‌مانده: scrape/firing واقعی
هشدارهای ایمیل روی Prometheus/Alertmanager و تأیید نام هم‌خانواده‌ی `dead_lettered` در اولین
scrape؛ نبود تست E2E واقعی جریان انتشار کارکنان (نبود مسیر bootstrap نقش در E2E)؛
اجرانشده‌بودن CI روی HEAD فعلی و job `e2e` روی GitHub.

## ثبت بدهی‌های باز پس از هم‌گام‌سازی Step 1 (۲۰۲۶-۱۲-۲۶)

این بخش شکاف‌های باز شناسایی‌شده در ماتریس واقعیت (`b5335eb`)، بازبینی ماتریس مجوز
(`def18b3`) و رجیستر تصمیم‌های باز G0 (`f9bb2bf`) را برای پیگیری متمرکز ثبت می‌کند؛ هیچ
کد محصولی در این دور تغییر نکرده است. جزئیات و شمارهٔ قابلیت‌ها در
[`reality-matrix.md`](../roadmap/reality-matrix.md) و [`permission-matrix.md`](../security/permission-matrix.md) است.

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| **Feature Flags (کاهش‌یافته در ۲۰۲۶-۱۲-۲۷؛ به‌روزرسانی ۲۰۲۶-۱۲-۳۰):** backend (کاتالوگ ۱۳ کلید کد-مالک شامل پرچم عمومی `decision.market-pulse`، endpoint عمومی allowlist با `private, max-age=15`، admin با ETag/If-Match/audit و outbox) پیاده است؛ در فرانت‌اند P1 (store حافظه‌ای با TTL ۱۵ ثانیه، fail-closed، بدون Web Storage و `FeatureGate`) و P2 (پنل ادمین فقط روی allowlist عمومی با مدیریت ۴۰۹/۴۱۲/۴۲۸ و reload پس از تعارض) اضافه شد. `content.articles`/`content.offline-pack` با مصوبهٔ محصول seed روشن‌اند و `decision.compare`/`decision.tco`/`decision.evidence` پیش‌فرض خاموش می‌مانند. endpointهای F6A (`tco`، `compare`، `trust-signals`، `passport`) با همین پرچم‌ها سمت سرور fail-closed هستند و UI ابزارهای تصمیم را پشت همان پرچم‌ها نشان می‌دهد؛ UI فعلاً محاسبهٔ محلی هم‌فرمول دارد و endpointها را مصرف نمی‌کند. در موج ۱.۱ (کامیت `e4b2450`) endpointهای عمومی Content خودشان پرچم `content.articles`/`content.offline-pack` را سمت سرور با `IPublicFeatureFlagGate` enforce می‌کنند و در حالت خاموش ۴۰۴ `content.feature_disabled` با هدرهای کش مناسب می‌دهند. **باقی‌مانده:** UI کامل مدیریت محتوای کارکنان و مسیرهای 6C خصوصی همچنان بسته/خاموش‌اند | قابلیت‌های محتوایی از UI قابل استفاده و rollout/kill-switch عمومی از پنل ادمین قابل مدیریت است و kill-switch سمت سرور نیز واقعاً اجرا می‌شود | باز (کاهش‌یافته) | بک‌اند/فرانت‌اند + محصول / متوسط |
| **Content و Offline Pack (کاهش‌یافته در ۲۰۲۶-۱۲-۲۷):** C1 (فهرست مقالات، خوانندهٔ بلوک‌های ساخت‌یافته، SEO/JSON-LD، progressbar مطالعه و وضعیت خطای صادق) و C3 (بستهٔ opt-in با کش اختصاصی `velora-offline-pack-*`، ذخیره/حذف، fallback مقالهٔ ذخیره‌شده و حفظ کش در activate سرویس‌ورکر بدون کش `/api/*`) پیاده و تست محلی شده‌اند؛ در `0216e69` مسیرهای `/articles`، `/articles/:slug`، `/offline` و `/compare` پیش‌رندر و `dist/sitemap.xml` شامل ۱۳۴ مسیر شد. **کاهش‌یافته در ۲۰۲۶-۱۲-۲۹:** UI مدیریت محتوای کارکنان در `#admin-content` اضافه شد (`AdminContentPanel.tsx`، `AdminContentEditor.tsx`، `contentAdminApi.ts`، `contentAdminForm.ts`) با صف فیلترشونده، ساخت/ویرایش بلوک ساخت‌یافته (۹ نوع بلوک allowlist)، اعتبارسنجی هم‌قاعدهٔ دامنه، گردش پیش‌نویس→بررسی→انتشار/زمان‌بندی/لغو/بایگانی، پیش‌نمایش کارکنان، تاریخچه/تفاوت/بازگردانی و نقش‌محوری `ContentEditor`/`ContentManager`/`Admin`؛ هر mutation با ETag قوی `If-Match` و بازیابی خودکار پس از ۴۱۲/۴۲۸/۴۰۹ انجام می‌شود. در ۲۰۲۶-۱۲-۲۹ نیز: دلیل رد ساخت‌یافته الزامی (`RejectionReason`/`RejectedBy`/`RejectedAt` + مایگریشن `AddArticleRejectionMetadata`، بدنهٔ الزامی endpoint رد، دیالوگ دلیل در UI، نمایش یادداشت رد و پاک‌شدن آن هنگام انتشار)، سیاست نگهداری نسخه‌ها (نسخهٔ ۱ + ۹۹ نسخهٔ جدیدتر با حذف نسخه‌های میانی قدیمی و یادداشت در UI)، جست‌وجوی عمومی مقالات (`search` روی فهرست منتشرشده در locale جاری) و پیشنهادهای مقاله در Command Palette (فقط با فلگ `content.articles` و fail-closed) اضافه شد. هم‌راستایی `public/sitemap.xml`/`dist/sitemap.xml` و Endpoint API سایتمپ تأیید شد (۱۳۴ URL شامل مسیرهای مقایسه/محتوا/آفلاین با hreflang دوزبانه). تست‌های دامنه و quality محلی سبزند؛ تست‌های یکپارچگی افزوده‌شده نیازمند PostgreSQL/Testcontainers هستند. **باقی‌مانده:** `content.reading` تکمیلی (Time Lens/حاشیه‌نویسی)، Content Tiling، تأیید آفلاین/مدیریت محتوا روی HTTPS/دستگاه واقعی/Firefox/Safari و اتصال UI به API واقعی خارج از MSW (قرارداد endpointها یکسان است) | تجربهٔ عمومی مطالعه، آفلاین opt-in و چرخهٔ تولید محتوای کارکنان آماده است؛ تأیید چندمرورگری/دستگاه واقعی و اتصال واقعی خارج از MSW هنوز ناقص است | باز (کاهش‌یافته) | فرانت‌اند/بک‌اند / متوسط |
| **مدیای F5B در UI:** واریانت‌ها، حذف EXIF/GPS، رنگ غالب و BlurHash در backend هست؛ مصرف placeholder/accent در کارت‌ها و گالری‌ها نیست؛ runtime واقعی S3/CloudFront تأییدنشده (ردیف‌های بالا) | تجربهٔ بارگذاری/CLS و استفاده از واریانت‌ها ناقص می‌ماند | باز | فرانت‌اند/DevOps / متوسط |
| **شکاف‌های RBAC (کاهش‌یافته در فاز ۲ و موج ۱.۴):** wildcard `SalesManager`، `GET vehicle-imports/{batchId}` بدون مجوز منبع، `isStaff` مبتنی بر `Lead:read`، نبود فیلتر `AssignedTo`، `StepUp` بدون تازگی، stub بودن `AdminBff`، نبود allowlist نقش کانونیکال، سیاست‌های بی‌استفاده و نبود enforce برای `Payment:confirm` در فاز ۲ امنیتی (۲۰۲۶-۱۲-۲۷) رفع شدند. در موج ۱.۴ (۲۰۲۶-۱۲-۲۸) نیز: منابع صرفاً اعلان‌شده از `AuthorizationService.Matrix` حذف شدند (`Verification`، `Cms`، `Journal`، `Kb`، `Dispute`، `Refund`، `Reconciliation`، `Report`، `Inventory`، `Vehicle`، `Order:request`، `Favorites`، `Consent`، `User`)؛ تأیید دو‌نفرهٔ قیمت با Step-up (`price`/`price/approve`/`price/reject`) و `ListingPriceChange` اعمال شد؛ `AdminBff` سخت‌سازی و ۲ تست HTTP اختصاصی گرفت؛ گارد allowlist پالت سمت سرور (`serve-ssg.mjs`/`prerender.mjs`/`paletteShare.ts`) اضافه شد. **باقی‌مانده:** endpointهای VIN/Impersonation/KYC وجود ندارند (Step-up آن‌ها نیز معوق است)؛ عدم پوشش کامل ترکیب نقش×منبع×اکشن؛ PenTest/DAST/ZAP روی staging؛ آینه‌کردن گارد پالت در CDN/nginx تولید | خطر باقی‌مانده در عملیات حساس بدون endpoint و پوشش تست/لبهٔ تولیدی؛ نیازمند تصمیم محصولی/امنیتی | باز (کاهش‌یافته) | بک‌اند/امنیت / متوسط |
| **احراز هویت و حریم تکمیلی:** Passkey/WebAuthn (ADR-039، معوق تا F6C)، OIDC، endpointهای VIN lookup/Impersonation/KYC (وجود ندارند، پس Step-up آن‌ها نیز پیاده نشده؛ Step-up روی انتساب نقش و قیمت اعمال شد)، endpointهای HTTP حریم خصوصی/رضایت و Impersonation کامل نیستند | بخشی از نیازهای امنیتی/حریم MVP-1 و پس از آن پوشش داده نمی‌شود | باز (بخشی وابسته به گیت 6C) | بک‌اند/امنیت / بالا |
| **Commerce/Payments و MVP-1:** Hosted Checkout/PSP، بیعانه، webhook امضاشده، reconciliation، refund/chargeback، KYC/تحریم، چرخهٔ کامل موجودی/رزرو/انقضا/ظرفیت، FX/مالیات/Cost Estimator، Reporting پنج‌گانه، KB/Helpdesk، Dispute endpoints و CRM/ادمین کامل | فقط baseline حوالهٔ بانکی دستی + اثبات + تأیید مالی و تأیید دو‌نفرهٔ قیمت (موج ۱.۴) موجود است؛ MVP-1 کامل نیست و PSP/حقوقی وابستگی بیرونی دارد | باز (PSP/حقوقی مسدود به اقدام بیرونی) | بک‌اند/محصول / بالا |
| **جست‌وجو و کشف (کاهش‌یافته در ۲۰۲۶-۱۲-۲۷):** FTS + `pg_trgm` + URL sync پیاده است؛ D1 (چیپ‌های قابل‌حذف، پیشنهاد املا/alias/حذف توکن/ساده‌سازی فیلتر در حالت بی‌نتیجه) و D2 (Smart Paste صریح در Command Palette برای VIN و مشخصات با اعتبارسنجی محلی و اعمال در جست‌وجو، بدون خواندن پس‌زمینهٔ clipboard یا سرویس بیرونی) اضافه شد. **به‌روزرسانی ۲۰۲۶-۱۲-۲۹ (روی `9d40198`):** پارامترهای `model`/`year`/`transmission` و مسیر read-model جست‌وجو روی PostgreSQL واقعی ۱۷.۱۲ با `CatalogVehicleStructuredFilterApiTests` (۴/۴ همراه `CatalogVehicleSearchReadModelApiTests` ۵/۵ در یک اجرا) تأیید شدند؛ `docs/api/openapi.json` از Host واقعی بازتولید شد (۱۴۹ path / ۱۶۲ schema) و `openapi:check` بدون drift است. **باقی‌مانده:** ارزیابی مجموعهٔ فارسی، semantic/voice (گیت‌دار)، پیشنهاد بدنه/سوخت مشابه و ثبت تجمیعی بی‌نتیجه؛ UI همچنان روی MSW تست می‌شود و اتصال واقعی UI↔API تأییدنشده است | کیفیت کشف/جست‌وجوی فارسی در سناریوهای واقعی و قابلیت‌های گیت‌دار 6C هنوز تأیید نشده است | باز (کاهش‌یافته) | بک‌اند/فرانت‌اند / متوسط |
| **دستیار آگهی فروشنده I-20 (کاهش‌یافته در ۲۰۲۶-۱۲-۲۹):** بک‌اند `SellerSubmission` (آگرگیت جدا از `Listing` طبق ADR-006، آپلود تک‌فایلی WebP با SkiaSharp و پاک‌سازی متادیتا، سقف ۲۴ فایل مصرف‌نشده/۲۴ ساعت و پاک‌سازی ساعتی، revision/ETag/`If-Match`، دلیل رد/درخواست تغییر اجباری trimmed ≤۵۰۰، RBAC `SellerSubmission` با مالکیت/ضد IDOR یکنواخت ۴۰۴، `no-store`، audit/outbox، مایگریشن `AddSellerSubmissions`) و فرانت‌اند (`SellerPage` گام‌به‌گام با smart paste صریح، چک‌لیست/اسلات/ترتیب عکس، پیشنهاد کامل‌بودن، پیش‌نمایش کارت، پیش‌نویس سرور `useFormDraft`/`createServerDraftTransport` و fallback حافظه برای مهمان، ارسال idempotent با بازیابی قطع شبکه، withdraw با `If-Match`، صف `#admin-seller-queue` با فیلتر/بازبینی/دلیل رد و بازیابی تعارض) اضافه و با تست محلی (`SellerSubmissionTests`/`SellerSubmissionHandlerTests`/`ResourceAuthorizationTests`، ۶۴۱/۶۴۱ unit، ۱۵/۱۵ architecture، `seller.spec.ts` ۶/۶ و `route-a11y` مسیر `/sell` ۱۲/۱۲) تأیید شد. **به‌روزرسانی ۲۰۲۶-۱۲-۲۹ (روی `9d40198`):** مایگریشن `20261229094022_AddSellerSubmissions` روی PostgreSQL پرتابل ۱۷.۱۲ اعمال شد (`commerce=6`) و `SellerSubmissionApiTests` روی `velora_test` **۳/۳** سبز است: آپلود/ارسال/انصراف مالک با ETag/`If-Match` و ضد IDOR، بازبینی staff (شروع/تأیید/رد/درخواست تغییر با دلیل الزامی و سقف ۵۰۰ نویسه) و تضمین ADR-006 که تأیید هیچ Listing یا خودروی Catalog نمی‌سازد، و حریم عکس خصوصی با رد آپلود نامعتبر/تکراری/بیگانه/مصرف‌شده. **به‌روزرسانی تکمیلی (item 24):** اعلان‌های مالک‌محور Commerce (`SellerNotification`، جدول `commerce.seller_notifications`، مایگریشن `20261229194312_AddSellerNotifications`، endpointهای `GET /api/v1/commerce/seller/notifications`، `POST /notifications/read-all` و `POST /notifications/{notificationId}/read` با `SellerSubmission:read` و ضد IDOR یکنواخت ۴۰۴) در Approve/Reject/RequestChanges به‌صورت اتمیک با ذخیرهٔ بازبینی ساخته می‌شوند (StartReview اعلان ندارد؛ بدنه VIN/تماس/عکس ندارد و index یکتا `(submission_id,event_type)` دارد). فرانت‌اند اعلان‌های Commerce و Catalog را در `NotificationCenter` ادغام می‌کند، ردیف فروشنده را به `/sell#seller-mine` لینک می‌دهد و خواندن تک/همه را source-aware به هر دو endpoint می‌فرستد. ذخیره‌ساز خصوصی عکس نیز انتخاب `Storage:SellerPhotosProvider=Local|S3` با `S3SellerPhotoStore`، گزینه‌های غیرحساس `Storage:SellerPhotosS3:*`، زنجیرهٔ اعتبارنامهٔ پیش‌فرض AWS SDK و fail-closed بدون fallback محلی دارد. شواهد محلی: `Velora.UnitTests` ۶۷۲/۶۷۲ (شامل `SellerPhotoStorageTests` و اعلان‌ها)، `Velora.Architecture.Tests` ۱۵/۱۵، integration هدفمند `SellerSubmissionApiTests` ۳/۳ روی PostgreSQL پرتابل، `seller.spec.ts` ۷/۷ (اعلان ادغام‌شده/لینک/خواندن) و `openapi:export` (۱۵۲ path/۱۶۳ schema). **باقی‌مانده:** سیم‌کشی Terraform/bucket/IAM و runtime واقعی S3 (فقط fake object client/دیسک محلی تست شده)، اتصال UI خارج از MSW به API واقعی، اتصال تأییدشده به گیت انتشار کاتالوگ (طبق ADR-006 تأیید خودکار Listing نمی‌سازد) و تأیید CI/staging | جریان آگهی فروشنده، بازبینی staff و اعلان/ذخیره‌ساز قابل‌تعویض در سطح کد/تست محلی و PostgreSQL واقعی کامل است اما اثبات runtime staging و ذخیره‌سازی ابری ندارد | باز (کاهش‌یافته) | بک‌اند/فرانت‌اند/DevOps / متوسط |
| **نبض بازار و صداقت کنسول ادمین (کاهش‌یافته در ۲۰۲۶-۱۲-۳۰ روی `224e7bf`):** نبض بازار عمومی با پرچم خاموش‌پیش‌فرض `decision.market-pulse` پیاده شد: endpoint `GET /api/v1/catalog/market-pulse` (سمت سرور fail-closed)، `MarketPulseCalculator` قطعی با k=10 برای میانهٔ قیمت تأییدشده، سرکوب نمونهٔ کوچک و complementary suppression، پاسخ با `asOf`/`basis`/`calculationVersion`/`source`/`minimumSample`/`missing`، بدون شناسه/PII/VIN/جمع پنهان؛ UI خانه با جدول جایگزین، حالت صریح کمبود داده/خطا/بارگذاری و حذف Sparkline بدون تاریخچه؛ `MarketPulseCalculatorTests` ۷/۷، `CatalogDecisionApiTests` ۷/۷ روی PostgreSQL پرتابل و `market-pulse.spec.ts` ۷/۷. کنسول ادمین نیز ۴۰۱/۴۰۳ را از خطای سرور جدا کرد (به‌جای صفر/«چیزی برای نمایش» جعلی)، زمان آخرین به‌روزرسانی و بازخوانی دستی اضافه شد و `admin-console.spec.ts` ۲/۲ سبز است. نمای تجمیعی staff نیز اضافه شد: `GET /api/v1/catalog/admin/market-pulse` با احراز هویت + `Catalog:read` + همان پرچم (ناشناس ۴۰۱، نقش بدون مجوز ۴۰۳، `no-store`، همان projection k=10 بدون دادهٔ خام/PII/VIN) و پنل `#admin-market-pulse` با حالت‌های disabled/denied/insufficient/error و بازخوانی دستی؛ `market-pulse.spec.ts` ۱۰/۱۰ و assertionهای RBAC/کش در `CatalogDecisionApiTests`. **باقی‌مانده:** تاریخچهٔ واقعی قیمت برای تغییر هفتگی/Sparkline، دادهٔ تأییدشدهٔ بیرونی برای قیمت‌نگهبان/TCO، گزارش‌های تحلیلی/KPI پایدار، به‌روزرسانی SSE و تأیید Legal/DataReviewer و CI/staging | نمایش عمومی و staff تجمیعی صادقانه و k-محور نبض بازار و خوانش صادقانهٔ خطا در کنسول ادمین آماده است؛ تاریخچه/دادهٔ واقعی و اثبات بیرونی باقی است | باز (کاهش‌یافته) | بک‌اند/فرانت‌اند/محصول / متوسط |
| **تجربهٔ پرمیوم (F4–F6):** در `e1513a8` `defaultPreset='calm'` و `defaultCalm=true` شد و density شامل `comfortable`/`compact`/`spacious` است (گارد کوکی/UI/استوری/CSS هم‌راستا؛ اعمال density روی همهٔ جدول/فرم/کارت و FPS/هیسترزیس runtime همچنان باز است)؛ Reveal/Kinetic Typography/Before-After/ImageReveal عمدتاً در Storybook/آزمایشگاه‌اند؛ Command Palette اکنون Smart Paste و مسیرهای وابسته به پرچم را دارد اما جست‌وجوی محتوای API/اخیرها کامل نیست؛ D3 مقایسهٔ لینک‌پذیر با `ids`/`diff`، خلاصهٔ تفاوت/بهترین مقدار، اعلام دادهٔ نامشخص، کپی لینک و QR را اضافه کرد؛ F6A (کاوشگر TCO با بازه/فرض‌های قابل‌ویرایش، امتیاز وزنی با پوشش و حالت تساوی، پراکندگی قیمت/قدرت با جدول جایگزین، تریم‌یار قیدمحور با دلیل رد، بودجهٔ معکوس با بازهٔ ±۲ واحد درصد، گذرنامهٔ شواهد با «چرا این نشان؟») در بک‌اند و فرانت‌اند پیاده و محلی تست شد؛ UI این ابزارها endpointها را مصرف می‌کند (`TcoExplorer`/`CompareDecisionPanel`/`TrimFinder`/`ReverseBudget`/`EvidencePassport`) و وزن‌ها/قیدها با `dw`/`dt` در URL همگام می‌شوند؛ نبض بازار عمومی و نمای تجمیعی staff با k-حریم ADR-037 پیاده است (پرچم `decision.market-pulse` پیش‌فرض خاموش)؛ F4 سنگین عمداً skip شده (Tilt/Magnetic/Parallax/Horizontal Scroll، Haptic/Device Tilt، Motion Editor، Live Calligraphy، Generative Girih، Viewer 360 کالیبره)؛ F6 باقی‌مانده (DNA نسبی، مدل رویداد/hash-chain و audit گذرنامه، کارت سمت‌سرور، مسیر راهنما، گراف شبکه، نقشهٔ تعاملی، روایت کامل زبان ساده، تاریخچهٔ واقعی قیمت برای Sparkline) نیست یا جزئی است؛ دادهٔ مصرف انرژی و قیمت واقعی کاتالوگ هم هنوز کامل نیست | شکاف بین طراحی/آزمایشگاه و تجربهٔ واقعی محصول؛ F6A قابل استفاده است اما به دادهٔ واقعی قیمت/انرژی وابسته است | باز/تعویق‌شده (F4 سنگین opt-in) | فرانت‌اند/محصول / متوسط |
| **قرارداد پیش‌نویس سرور فرم‌ها و هم‌راستایی تست‌های Quality (رفع‌شده در ۲۰۲۶-۱۲-۲۹ روی `9d40198`):** `AlertsPage`/`SalesPage`/`SellerPage` برای کاربر واردشده از پیش‌نویس سرور روی `/api/v1/platform/drafts/*` (ETag/`If-Match`، TTL ۲۴ساعت، no-store) استفاده می‌کنند و مهمان به کوکی/حافظه محلی برمی‌گردد؛ پس از ذخیرهٔ موفق سرور، نسخهٔ محلی تکراری باقی نمی‌ماند. Privacy Center دستهٔ drafts را در کوکی/حافظه و هر سه کلید سرور (`alert-rule`، `purchase-request`، `seller-submission`) با `Promise.allSettled` پاک می‌کند و در صورت شکست `privacy.clearFailed` با تلاش مجدد نشان می‌دهد. سه تست `forms.spec.ts` با رفتار سرور هم‌راستا و تست‌های پاک‌سازی/شکست/تلاش مجدد اضافه شد؛ `forms.spec.ts` **۱۹/۱۹** و کل مجموعهٔ Quality **۵۴۷/۵۴۷** محلی سبز است. **باقی‌مانده:** مهاجرت سایر فرم‌ها (admin/content) به پیش‌نویس سرور و اتصال UI به API واقعی خارج از MSW | Quality Suite روی HEAD سبز و ادعای پاک‌سازی کامل پیش‌نویس‌ها با سرور هم‌راستا شد | رفع‌شده (محلی)؛ محدودیت‌های اتصال واقعی باز | فرانت‌اند / بالا |
| **کیفیت و انتشار F7 (کاهش‌یافته در ۲۰۲۶-۱۲-۲۷):** فاز Lighthouse محلی روی `0216e69` اجرا و **۲۸/۲۸ PASS** شد (۷ مسیر × fa/en × mobile/desktop؛ Performance ۹۹–۱۰۰، A11y ۱۰۰، BP ۹۶، SEO ۱۰۰؛ LCP ۲۴۲–۲۱۰۴ms، CLS ۰٫۰۰۰–۰٫۰۳۵، TBT ۰–۱۱۱ms) و گزارش در [`reports/2026-12-27-0216e69-local.md`](../quality/reports/2026-12-27-0216e69-local.md) ثبت شد. BP=96 ناشی از ۴۰۱ عمدی `/api/v1/auth/me` است. در `566075f` جاب `web-quality` هر ۱۶ spec مستقل از پلتفرم را اجرا می‌کند، reporterهای HTML/JUnit فقط در CI با پوشه‌های جدا فعال‌اند، آرتیفکت `web-quality-artifacts` آپلود می‌شود و Visual با اسکریپت `pnpm web:quality:visual` گیت محلی Windows/Chromium است؛ محلی مجموعهٔ CI-مانند **۴۵۱/۴۵۱**، Quality کامل **۴۸۵/۴۸۵**، visual **۳۴/۳۴**، Storybook **۳۵/۳۵**، PWA **۳/۳**، `quality:test` **۶۵/۶۵** و reporter/آرتیفکت CI روی `button-state` **۱۵/۱۵** تأیید شد ([گزارش](../quality/reports/2026-12-27-566075f-local.md)). **باقی‌مانده:** اجرای واقعی CI (web-quality/e2e/lighthouse) و گزارش نهایی F7 روی `HEAD`؛ تاریخچهٔ درون‌برنامه‌ای؛ k6 اجرا نشده؛ Lighthouse/e2e/axe روی CI لینوکس و هاست واقعی برای `HEAD` تأییدنشده؛ بیس‌لاین‌های Visual فقط Windows/Chromium؛ بازبینی دستی صفحه‌خوان/کیبورد/Firefox/Safari/موبایل واقعی/PWA روی HTTPS انجام نشده؛ PenTest/ASVS L2، SLO/alertهای firing واقعی، runbookهای incident/on-call و FinOps باقی است؛ G2–G5 بسته نشده‌اند | آمادگی انتشار/Launch اثبات نشده (شواهد محلی Lighthouse و Quality Suite اضافه شد) | باز/مسدود به محیط و اقدام بیرونی | QA/DevOps/محصول / بالا |
| **حاکمیت G0:** ۱۱ تصمیم در `docs/governance/open-decisions.md`؛ `G0-OD-02` (زمان Soft Launch: گزینه A — ۱۶ هفته از بستن G0/G1)، `G0-OD-04` (RACI تیم ۴ نفره) و `G0-OD-11` (تعویق رسمی 3D/AI/LLM تا پس از MVP) تأیید شدند؛ برای `G0-OD-01` ترجیح کاربر (آلمان + یک ایالت آمریکا) ثبت شد اما مشروط به Legal Gate و تعیین ایالت است؛ ۸ قلم باقی‌مانده (بودجه، KPI — تعیین پس از دادهٔ واقعی/Soft Launch، Legal Gate، PSP/Escrow، قرارداد داده/عکاسی، ورود داده/۵۰ Trim Verified — تعویق تا قرارداد تأمین‌کننده، ابر/ریجن/apply — تعویق تا تعیین بودجه و تکمیل `G0-OD-01`) بازند | G0 بسته نیست و تصمیم‌های مالی/حقوقی/داده/زیرساخت معلق‌اند | باز — نیازمند تصمیم کاربر/اقدام بیرونی | Product/PO + ذی‌نفعان بیرونی / بالا |

## کاهش بدهی در دور سخت‌سازی فاز ۲ امنیتی (۲۰۲۶-۱۲-۲۷)

در این دور کد محصول `d03fbd6` (بدون push) شکاف‌های اصلی RBAC/Step-up/AdminBff را رفع کرد:

- **حذف wildcard `SalesManager`:** ردیف `*: read/update` حذف و `Price: read` صریح اضافه شد؛
  `SalesManager` دیگر به `FeatureFlag`، `Outbox`، `Media`، `Catalog`، `Payment`، `Content`
  و `Verification` دسترسی ندارد (`ResourceAuthorizationTests` و `Phase2SecurityApiTests`).
- **Step-up واقعی:** claim `step_up_at` در ورود موفق و `POST /api/v1/auth/step-up` (ورود
  مجدد رمز + TOTP) صادر می‌شود؛ `StepUpAuthorizationHandler` با `TimeProvider` تازگی را
  می‌سنجد (پیش‌فرض ۱۵ دقیقه، پیکربندی `Identity:StepUp:MaxAge` با اعتبارسنجی startup >۰ و
  ≤۲۴ ساعت)؛ claim کهنه ۴۰۳ می‌گیرد. handler با `TryAddEnumerable` ثبت شد تا با
  `IAuthorizationHandler` پیش‌فرض `AddAuthorization` تداخل نکند.
- **نقش کانونیکال + Audit واقعی:** `Roles.Canonicalize`/allowlist در دامنه، خطای
  `role.invalid` (۴۰۰)، و `RoleAssignment.AssignAsync` مشترک بین Identity API و AdminBff
  با Audit موفق/ناموفق و actor/correlation/IP؛ سیاست‌های بی‌استفاده `Velora.Staff`/`Sales`/
  `InventoryManager` حذف شدند.
- **scope `SalesAgent` و محدودیت `Support`:** `SalesActorScope` فهرست/CSV/فعالیت‌ها/ساخت و
  تغییر پیش‌فاکتور و خواندن/گذار/تحویل سفارش را به رکوردهای assign‌شده محدود می‌کند (۴۰۴
  بدون افشای وجود) و الگوهای `ILIKE` را برای `\`، `%` و `_` escape می‌کند. `isStaff` برای
  پیش‌فاکتور `Quotation:read/update` و برای سفارش `Order:read` شد؛ `Support` فقط
  `Lead:read/update` و `Order:read` دارد (بدون پیش‌فاکتور/mutation سفارش).
- **مجوز منبع/مالی:** `GET vehicle-imports/{batchId}` به `Catalog:read` محدود شد؛
  `Payment:confirm` روی آپلود اثبات/تأیید مالی و `Payment:read` روی خواندن اثبات اجرا شد و
  اثبات‌ها خصوصی (`Velora.Finance` + مجوز) ماندند.
- **قرارداد/تست/مستندات:** OpenAPI بازتولید شد (۱۲۶ path / ۱۲۲ schema)؛ تست‌های واحد
  `RoleAssignmentTests`/`StepUpAuthorizationTests`/`SalesActorScopeTests` و تست‌های
  `Phase2SecurityApiTests` (۵ تست یکپارچگی) اضافه شدند؛ run کامل محلی در
  [`docs/quality/reports/2026-12-27-d03fbd6-local.md`](../quality/reports/2026-12-27-d03fbd6-local.md)
  ثبت شد و [`permission-matrix.md`](../security/permission-matrix.md) و
  [`openapi.json`](../api/openapi.json) به‌روز شدند.

باقی‌مانده‌ها (منابع اعلان‌شده بدون endpoint، Step-up روی عملیات حساس دیگر، تست HTTP
AdminBff، تأیید دو‌نفره قیمت و پوشش کامل ماتریس) در ردیف RBAC بالا و بخش ۶ ماتریس مجوز
ثبت‌اند.

## کاهش بدهی در موج ۱.۴ (۲۰۲۶-۱۲-۲۸، محلی و بدون push)

- **تأیید دو‌نفرهٔ قیمت:** `ListingPriceChange` (یک‌به‌یک با `Listing`، index یکتا روی
  `listing_id`، supersede نسخه‌ای، snapshot قیمت/واریانت/درخواست‌کننده) و migration
  `AddListingPriceChanges` اضافه شد. `POST /listings/{id}/price` فقط stage می‌کند؛
  `POST /listings/{id}/price/approve` با `changeId`+`revision` و تأییدکنندهٔ متفاوت
  (۴۰۳ `listing.price_change.two_person_required`؛ ۴۰۹ `stale`/`none`) قیمت را اعمال و
  `PriceBookEntry` را یک‌بار ثبت می‌کند؛ `POST /listings/{id}/price/reject` درخواست را
  بدون تغییر قیمت پاک می‌کند. هر سه با `Price:approve` + policy `Velora.StepUp` +
  Idempotency؛ actor/requester/approver از `ICurrentUser` (نه body). تست‌ها:
  `PriceApprovalApiTests` (۲)، `ListingTests`، `ResourceAuthorizationTests`.
- **پاک‌سازی ماتریس RBAC:** حذف grantهای صرفاً اعلان‌شده از `AuthorizationService.Matrix`
  (فهرست در ردیف RBAC و بخش ۲/۶ `permission-matrix.md`) + تست‌های منفی در
  `ResourceAuthorizationTests` (۵۳/۵۳ سبز).
- **سخت‌سازی AdminBff:** `AntiforgeryValidationMiddleware` به `BuildingBlocks.Api` منتقل شد؛
  `Velora.AdminBff.Program` صریح شد (رفع تعارض `Program` سراسری)؛ `AddBuildingBlocksInfrastructure`،
  `AddVeloraProblemDetails`، Kestrel بدون هدر Server، کوکی امن در غیر Development،
  `UseAntiforgery` + middleware اعتبارسنجی و `GET /admin/antiforgery` (احراز هویت‌شده)
  اضافه شد. تست‌های `AdminBffApiTests` (۲ تست) روی PostgreSQL محلی سبز شدند.
- **گارد پالت سمت سرور:** `scripts/lib/palette-guard.mjs` (allowlist هم‌تراز با کاتالوگ
  کلاینت، کانونیکال‌سازی `?a=&b=&recipe=` با ۳۰۲، انقضای کوکی‌های نامعتبر با `Set-Cookie`،
  استخراج امن `data-theme`)، اتصال به `serve-ssg.mjs` و `prerender.mjs`، کانونیکال‌سازی
  کلاینت در `ThemeStudio.tsx`/`paletteShare.ts`، تست‌های `palette-guard.test.mjs` (۵) و
  سناریوی جدید E2E.
- **مستندات:** `permission-matrix.md` بخش‌های ۲–۷، `reality-matrix.md` ردیف‌های ۳۳/۸۱ و
  این فایل به‌روز شدند؛ شواهد محلی در بخش «تأیید محلی موج ۱.۴» پایین ثبت می‌شود.
- **همچنان باز/مسدود:** VIN lookup/Impersonation/KYC endpoint وجود ندارند؛ تست HTTP
  AdminBff فقط همین endpoint را پوشش می‌دهد؛ گارد پالت در CDN/nginx تولیدی آینه نشده؛
  CI/Staging/ZAP/PenTest اجرا نشده‌اند.

## تأیید محلی موج ۱.۴ (۲۰۲۶-۱۲-۲۸)

- **ساخت/فرمت:** `dotnet build Velora.slnx --no-restore` موفق (۰ هشدار، ۰ خطا)؛
  `dotnet format Velora.slnx --verify-no-changes --no-restore` با کد خروج ۰.
- **تست‌های واحد/معماری (اجرای این دور):** `ResourceAuthorizationTests` ۵۳/۵۳؛
  `ListingTests` + `ResourceAuthorizationTests` ۵۰/۵۰ (قبل از افزودن تست‌های حذف grant)؛
  `Velora.Architecture.Tests` ۱۵/۱۵.
- **تست‌های یکپارچگی روی PostgreSQL پرتابل ۱۷.۱۲ (پورت 55432):**
  `PriceApprovalApiTests` ۲/۲؛ `AdminBffApiTests` ۲/۲ (پس از رفع ثبت `IClock` و
  `appsettings.json` میزبان)؛ `AuthorizationApiTests` ۱۴/۱۴ (اجرای قبلی همین دور، ~۸
  دقیقه).
- **Quality وب:** `palette-guard.test.mjs` ۵/۵؛ `pnpm quality:test` ۷۰/۷۰؛
  `pnpm --dir src/Clients/web run typecheck` تمیز؛ `pnpm lint:i18n` و
  `pnpm lint:forbidden` و `pnpm link-check` (۱۲۱ فایل markdown) موفق؛
  `git diff --check` بدون خطا (خط‌های CRLF چهار فایل تولیدشدهٔ EF/SQL به LF نرمال شد).
- **تأییدنشده/باقی‌مانده:** اجرای E2E جدید `theme.spec.ts` و کل مجموعهٔ web:quality در
  این دور پس از تغییرات گارد/مستندات اجرا نشده؛ CI روی HEAD، staging، ZAP/DAST و
  بازبینی چندمرورگری انجام نشده؛ commit موج ۱.۴ در زمان نگارش این بخش هنوز ثبت نشده بود.

## دور P5 — هم‌گام‌سازی استقرار ابری، StartupPlan و UI آپلود رسانه (۲۰۲۶-۱۲-۳۱، محلی/static و بدون commit)

- **کد/عملیات اضافه‌شده:** `StartupPlan`/`StartupPlanExecutor` در
  `src/Host/Velora.Api/Infrastructure/StartupPlan.cs` (استخراج حالت‌های MigrateOnly/SeedOnly/
  Development/OpenApiOnly با حفظ رفتار قبلی `Program.cs`) + `StartupPlanTests` (۸/۸)؛
  `infra/terraform/migrate.tf` (task definition یک‌بارمصرف `<name>-migrate` با
  `Velora__MigrateOnly=true`؛ نه سرویس/startup اپ)؛ `tools/deploy/ecs-deploy.mjs` و
  `tools/deploy/ecs-migrate.mjs` + `tools/deploy/lib/` با تست‌های
  `tools/quality/lib/deploy-ecs.test.mjs` (digest-pinned، انتظار stability، rollback، انتظار
  exit code صفر migrate در ۹۰۰ ثانیه)؛ `.github/workflows/infra-deploy.yml` (فقط
  `workflow_dispatch` با `environment`/`action`، OIDC بدون کلید ثابت، plan ذخیره‌شده
  `tfplan-<env>` و apply فقط روی همان plan، environment `production` برای prod)؛ مسیر ECS در
  `cd.yml` پشت `vars.DEPLOY_TARGET=ecs` (push به ECR، migrate سپس deploy، مسیر legacy hook دست‌نخورده)؛
  گاردهای `tools/security/check-ci-workflows.mjs` / `ci-guardian.test.mjs` (۱۱/۱۱) به‌روز شدند؛
  `lifecycle.ignore_changes=[desired_count, task_definition]` روی سرویس‌های ECS.
- **UI آپلود رسانه:** `src/Clients/web/src/admin/mediaUploadApi.ts` (اعتبارسنجی فایل/فراداده،
  presign→PUT مستقیم با `credentials: omit`، complete، تشخیص `409 media.presign.unavailable` و
  fallback خودکار multipart با CSRF/Idempotency)؛ `components/AdminMediaUploadPanel.tsx`
  (`#admin-media`، نقش‌محور با `adminCanManageMedia`، datalist خودروها، فیلدهای alt/angle/credit/
  license/sourceUrl/licenseExpiresAt، پیام شفاف transport و قرنطینه)؛ اتصال در
  `AdminConsolePage.tsx`؛ کلیدهای fa/en در `messages.ts`؛ handlerهای MSW
  (presign/PUT/complete/multipart و کوکی‌های خطای `media-presign-unavailable`/`media-upload`)؛
  `sdk.ts` (`postForm` با Idempotency-Key)؛ تست‌های Playwright در `admin-cockpit.spec.ts`
  (**۹/۹** شامل presign مستقیم، fallback multipart، outage/403/اعتبارسنجی و axe).
- **مستندات هم‌گام‌شده:** `docs/operations/runbooks/ci-cd.md`، `cloud-deploy.md`،
  `migration-job.md`، `infra/README.md`، `P5-P6-Deployment-Launch.md`، `launch-readiness.md`،
  `docs/roadmap/reality-matrix.md` (ردیف‌های ۱۰۹/۱۲۴/۱۲۵) و همین فایل.
- **همچنان باز/تأییدنشده (بیرونی):** `terraform plan/apply` واقعی و AWS/ECS/ECR/EFS/RDS/S3/
  CloudFront/ElastiCache runtime، AMP/Alertmanager/SNS/Grafana firing/تحویل، GitHub Actions روی
  HEAD و environment/branch protection/secrets/vars، presign واقعی S3/MinIO + CORS + اسکن/پردازش
  end-to-end در مرورگر واقعی، Docker/WSL compose، تست‌های integration (نیازمند PostgreSQL/`VELORA_TEST_DB`)،
  Stripe Sandbox/قرارداد/حقوقی/PCI، DAST/PenTest، SMTP واقعی، k6/Lighthouse روی staging و
  بازبینی دستی a11y/مرورگر/دستگاه. همهٔ تغییرات این دور در working tree و بدون commit/push است.

## دور P0/P1 — ابزارهای آمادگی انتشار (۲۰۲۶-۱۲-۳۱، محلی/static و بدون commit)

- **گارد سراسری سیاست Terraform:** `tools/security/lib/terraform-policy.mjs` +
  `tools/security/check-terraform-policy.mjs` (تست‌های `terraform-policy.test.mjs` **۵/۵**) —
  RDS/Redis خصوصی و رمزنگاری‌شده با TLS/PITR، S3ها با block-public/SSE/logging و CloudFront
  HTTPS، ECR با IMMUTABLE/scan-on-push، ALB با drop-invalid-headers/logging و redirect HTTP→HTTPS
  و TLS 1.2+، WAF با سه managed rule و association به ALB، ECSها در subnet خصوصی بدون public IP
  با circuit-breaker rollback و ignore_changes، migrate task یک‌بارمصرف با `Velora__MigrateOnly`
  و EFS TLS/secrets، retention همهٔ log groupها، autoscaling هر دو سرویس، secretها فقط container
  (بدون مقدار در Terraform) و پیش‌فرض‌های امن `prod.tfvars.example`. در `security:terraform`،
  job `infra` در CI و CI Guardian سیم‌کشی شد.
- **تشخیص drift بدون apply:** `.github/workflows/drift.yml` با `schedule` هفتگی (دوشنبه ۰۴:۰۰ UTC)
  و `workflow_dispatch` (`staging`/`prod`)، OIDC بدون کلید ثابت، `terraform plan -detailed-exitcode`
  (exit `2` = drift و fail)، آرتیفکت `plan.txt`/`drift-summary.txt` با `if: always()` و retention
  ۱۴ روز، نگاشت `prod` به environment `production` و ممنوعیت کامل apply/destroy/state mutation.
  CI Guardian (`ci-guardian.mjs` + تست منفی؛ **۱۲/۱۲**) این invariantها را ایستا تست می‌کند.
- **Preflight انتشار:** `tools/release/preflight.mjs` + `tools/release/lib/preflight.mjs`
  (`release-preflight.test.mjs` **۶/۶**) — بررسی presence/placeholder متغیرها/secrets مسیر
  `cd.yml` (ecs یا hook)، `infra-deploy.yml` و `drift.yml` برای محیط staging/production بدون چاپ
  یا ذخیرهٔ مقدار secret، بررسی فایل‌های حیاتی repo و پارس مالکان نقش‌های Go/No-Go از
  `launch-readiness.md`؛ `--strict-owners` برای گیت نهایی. اسکریپت `release:preflight` اضافه شد.
- **همگام‌سازی مستندات و شمارش‌ها:** `docs/operations/runbooks/ci-cd.md`، `cloud-deploy.md`،
  `infra/README.md`، `docs/operations/P5-P6-Deployment-Launch.md`، `docs/security/quality-gates.md`،
  `docs/operations/launch-readiness.md`، `docs/roadmap/reality-matrix.md` (شمارش مستقیم جدول:
  **۳۵ موجود / ۳۸ جزئی / ۲۹ نیست / ۱۸ تعویق / ۷ نامنطبق**؛ ردیف ۱۲۵ با `drift.yml`/preflight/
  گارد سیاست و `quality:test` **۱۴۴/۱۴۴** به‌روز شد).
- **تأیید این دور:** `pnpm run quality:test` **۱۴۴/۱۴۴**؛ `security:terraform` OK (هر شش گارد)؛
  `security:ci` OK؛ CI Guardian **۱۲/۱۲**؛ تست‌های سیاست **۵/۵**؛ تست‌های preflight **۶/۶**.
- **همچنان باز/تأییدنشده (بیرونی):** اجرای واقعی GitHub Actions روی HEAD، `terraform plan/apply`
  و drift هفتگی روی AWS با remote state/OIDC، تأیید نقش‌ها و محیط‌های GitHub، مالکان Security/
  Legal/Finance (unassigned)، قرارداد/حقوقی/PCI و Stripe Sandbox واقعی، DAST/PenTest، داده/عکس
  واقعی، SMTP واقعی، k6/Lighthouse روی staging، integration (نیازمند PostgreSQL/`VELORA_TEST_DB`)،
  Docker/WSL compose و بازبینی دستی صفحه‌خوان/مرورگر/دستگاه. گارد سیاست یک اسکن متنی داخلی است و
  جای checkov/tfsec/OPA یا plan واقعی را نمی‌گیرد. همهٔ تغییرات بدون commit/push باقی مانده‌اند.
