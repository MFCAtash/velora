# بدهی فنی (§۴۰.۹)

- **۱۰–۲۰٪ ظرفیت Sprint** برای بدهی؛ ثبت (موضوع/تأثیر/مالک/اولویت/موعد); refactor؛ بدون scope creep. → Risk Register + PR.

## ثبت بدهی‌های فرانت‌اند (۲۰۲۶-۱۲-۲۳)

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| `lang`/`dir` سند ایستای `index.html` بدون JavaScript برای مسیرهای `/en` همچنان `fa`/`rtl` است (با JavaScript، `theme-init.js` پیش از رنگ‌آمیزی اصلاح می‌کند) | فقط در حالت بدون JavaScript برای مسیرهای SPA انگلیسی | باز (جزئی) | تیم فرانت‌اند / پایین |
| بیس‌لاین‌های Visual Regression فقط Windows/Chromium هستند و در CI لینوکس اجرا نمی‌شوند | تفاوت رندر پلتفرم‌ها پوشش خودکار ندارد | باز (محدودیت آگاهانه) | تیم فرانت‌اند / پایین |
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
