# گیت‌های کیفیت فاز ۰ — پوشش تست، هدرهای امنیتی و DAST-lite

این سند سه گیت ماشینی را تعریف می‌کند که شکاف‌های شناسایی‌شده در بررسی فاز ۰ (گزارش
تحلیل پروژه و بازبینی DoD) را می‌بندند:

1. **گیت پوشش تست** روی اجتماع تست‌های Unit + Architecture + Integration
2. **گیت هدرهای امنیتی** روی API زنده و پیش‌نمایش SSG (آینهٔ nginx)
3. **DAST-lite** برای بررسی‌های امنیتی قطعی و بدون احراز هویت

هر سه بدون سرویس خارجی اجرا می‌شوند و در CI (`.github/workflows/ci.yml`) به‌صورت گیت
مسدودکننده (fail-closed) وصل‌اند. این‌ها جای اسکن کامل ZAP روی staging را نمی‌گیرند؛
محدودیت‌ها در بخش ۶ آمده است.

> **گزارش کیفیت:** قالب و نمونهٔ واقعی گزارش کیفیت (با تفکیک «تست محلی» از «CI/staging» و
> ثبت محدودیت‌ها/Artifacts) در [`docs/quality/`](../quality/README.md) و
> [`reports/2026-12-26-a468200-local.md`](../quality/reports/2026-12-26-a468200-local.md) است.

## ۱) گیت پوشش تست (Coverage Gate)

**منبع:** `tools/quality/coverage-gate.mjs` و منطق خالص/تست‌شده در
`tools/quality/lib/coverage.mjs` (+ `coverage.test.mjs`).

### چرا ادغام‌شده؟

Coverlet برای هر پروژهٔ تست یک فایل Cobertura جدا می‌سازد. تست‌های Unit بخشی از
مسیرها، تست‌های Integration (روی PostgreSQL واقعی) بخش دیگری را پوشش می‌دهند؛ اگر فقط
Unit اندازه‌گیری شود، عدد پوشش به‌شدت کمتر از واقعیت است و اگر فایل‌ها جمع نشوند،
پوشش مشترک دوباره‌شماری می‌شود. اسکریپت، خطوط یکسان را بر اساس `(file, line)` ادغام
می‌کند (بیشترین hit و بیشترین branch پوشیده‌شده) و سپس آستانه‌ها را اعمال می‌کند.

### کد تولیدشده حذف می‌شود

مسیرهای زیر از مخرج کسر حذف می‌شوند تا پوشش کد دست‌نویس سنجیده شود:

- `**/obj/**` و `**/bin/**` (از جمله فایل تولیدی OpenAPI XML comment)
- `**/Migrations/**` (کد تولیدی EF Core)
- `*.g.cs`، `*.Designer.cs`، `*ModelSnapshot.cs`، `AssemblyInfo.cs`

### آستانه‌ها (Ratchet)

| اندازه‌گیری | خط | شاخه |
|---|---|---|
| Unit-only (قبل از ادغام، بدون کد تولیدی) | ۳۷.۱۵٪ | ۳۴.۰۵٪ |
| **ادغام Unit + Architecture + Integration (مبنا)** | **۸۲.۷۸٪** (۱۳۲۹۳/۱۶۰۵۸) | **۶۳.۸۸٪** (۲۶۱۷/۴۰۹۷) |
| **آستانهٔ گیت** (`--min-line` / `--min-branch`) | **۸۱٪** | **۶۲٪** |

قاعده: آستانه‌ها فقط بالا می‌روند و هرگز بی‌سروصدا پایین آورده نمی‌شوند. اگر تغییری
پوشش را زیر آستانه برد، باید تست اضافه شود یا کاهش در PR توضیح داده شود.

> اندازه‌گیری محلی تازه در ۲۰۲۶-۱۲-۲۵ با سه گزارش Cobertura تازه (unit/architecture/integration،
> بدون گزارش‌های قدیمی): **۸۱٫۷۵٪** خط (۱۲۲۰۷/۱۴۹۳۳) و **۶۵٫۵۵٪** شاخه (۳۰۷۸/۴۶۹۶)؛ آستانه‌ها
> بدون تغییر ۸۱٪/۶۲٪ است و این عدد جایگزین ردیف تاریخی بالا نمی‌شود.

### اجرا

```bash
# CI (job backend) این کار را خودکار انجام می‌دهد:
dotnet test tests/Velora.UnitTests --collect:"XPlat Code Coverage" --results-directory artifacts/coverage/unit
dotnet test tests/Velora.Architecture.Tests --collect:"XPlat Code Coverage" --results-directory artifacts/coverage/architecture
VELORA_TEST_DB="Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev" \
  dotnet test tests/Velora.IntegrationTests --collect:"XPlat Code Coverage" --results-directory artifacts/test-results

node tools/quality/coverage-gate.mjs \
  --root artifacts/coverage --root artifacts/test-results \
  --json artifacts/coverage/summary.json

# تست‌های خود اسکریپت:
pnpm quality:test
```

خروجی شامل درصد کل، ریزپوشش بزرگ‌ترین نواحی (هر ماژول/لایه) و در صورت شکست، دلیل دقیق
است. اگر هیچ فایل Cobertura پیدا نشود گیت با خطا می‌بندد (تا اجرای ناقص سبز نشود).

## ۲) گیت هدرهای امنیتی

**منبع:** `tools/security/check-headers.mjs` و `tools/security/lib/headers.mjs`
(+ `headers.test.mjs`).

سیاست‌ها در سه لایه باید هم‌خوان باشند: `SecurityHeadersMiddleware` در API،
`docker/nginx/nginx.conf` در لبهٔ تولید، و `src/Clients/web/scripts/serve-ssg.mjs`
برای پیش‌نمایش محلی/CI (که پیش از این هدر امنیتی نداشت و اکنون آینهٔ nginx است).

| هدر | API | وب (nginx / preview) |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | `nosniff` |
| `X-Frame-Options` | `DENY` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | شامل `geolocation=()` | شامل `geolocation=()` |
| `Strict-Transport-Security` | `max-age ≥ 63072000` (فقط خارج از Development) | `max-age ≥ 63072000` |
| `Content-Security-Policy` | `default-src 'none'`، `frame-ancestors 'none'`، `base-uri 'none'`، بدون `unsafe-inline`/`unsafe-eval` در script | `default-src 'self'`، `script-src 'self'`، `object-src 'none'`، `base-uri 'none'`، `frame-ancestors 'none'`، `form-action 'self'` |
| `Cross-Origin-Opener-Policy` | — | `same-origin` |
| `Cross-Origin-Resource-Policy` | — | `same-site` |
| `Server` / `X-Powered-By` | نباید ارسال شود | نباید ارسال شود |

### اجرا

```bash
# API در CI/محلی با محیط Development بالا می‌آید و HSTS عمداً ارسال نمی‌کند.
node tools/security/check-headers.mjs --api http://127.0.0.1:5080 --web http://127.0.0.1:4173 --api-env development
# برای بررسی HSTS، API را در Production بالا بیاورید و --api-env را حذف کنید (پیش‌فرض production).
```

`Server: Kestrel` با `AddServerHeader = false` در Kestrel خاموش شده است؛ حذف هدر در
میدل‌ور کافی نبود چون Kestrel آن را پس از میدل‌ور اضافه می‌کرد. مسیرهای ناشناختهٔ API هم
با `UseStatusCodePages()` و ProblemDetails به ۴۰۴ با `application/problem+json` تبدیل
می‌شوند.

در CI در job `lighthouse` (که API و `preview:ssg` را هم‌زمان بالا دارد) پس از
`build:ssg` و پیش از `verify-ssr` اجرا می‌شود. بررسی وب برای `/` و `/en` و API برای
`/health/live` و یک مسیر عمومی JSON انجام می‌شود.

فاز Lighthouse همان جاب سپس `node tools/perf/lighthouse/run.mjs` را اجرا می‌کند: ۷ مسیر عمومی
(خانه، کاتالوگ، جزئیات خودرو، مقایسه، فهرست مقالات، خوانندهٔ مقاله، بستهٔ آفلاین) × fa/en ×
mobile/desktop = ۲۸ اجرا با آستانه‌های غیرقابل‌کاهش Performance ≥ 0.90، Accessibility ≥ 0.95،
Best Practices ≥ 0.95، SEO ≥ 0.95 و بودجه‌های LCP ≤ 2.5s، CLS ≤ 0.1، TBT ≤ 200ms؛ آرتیفکت
`.lighthouseci` آپلود می‌شود. اجرای محلی ۲۰۲۶-۱۲-۲۷ روی `0216e69` **۲۸/۲۸ PASS** بود
([گزارش](../quality/reports/2026-12-27-0216e69-local.md))؛ این جاب روی GitHub هنوز اجرا نشده
است.

## ۳) DAST-lite

**منبع:** `tools/security/dast-lite.mjs`.

بررسی‌های قطعی و بی‌خطر (بدون احراز هویت، فقط GET و یک POST با بدنهٔ نامعتبر):

- مسیرهای خصوصی بدون توکن باید ۴۰۱/۴۰۳ بدهند: `/api/v1/auth/me`،
  `/api/v1/audit/events`، `/api/v1/commerce/sales/leads/export.csv`،
  `/api/v1/catalog/me/collections`
- مسیر ناشناختهٔ API باید ۴۰۴ با `application/problem+json` باشد (RFC 9457)
- JSON نامعتبر نباید ۵xx بدهد
- بازتاب XSS در پیشنهادهای جستجو نباید `<script>` خام برگرداند
- CORS نباید `*` یا Origin دلخواه را بازتاب دهد
- Path traversal در API و در ریشهٔ استاتیک وب نباید فایل خارج از محدوده بدهد
- پاسخ‌ها نباید `Exception`/`StackTrace`/`Npgsql`/`ConnectionStrings`/رمز DB را افشا کنند
- مسیر ناشناختهٔ وب باید پوستهٔ SPA را بدهد، نه لیست‌گیری پوشه

```bash
node tools/security/dast-lite.mjs --api http://127.0.0.1:5080 --web http://127.0.0.1:4173
```

## ۴) اجرای کامل محلی

```powershell
pnpm db:pg:start
$env:Seo__BaseUrl = 'https://velora.example'
powershell -NoProfile -ExecutionPolicy Bypass -File tools/dev/up.ps1 -SkipStart   # API روی 5080
$env:SITE_ORIGIN = 'https://velora.example'
pnpm --dir src/Clients/web run build:ssg
pnpm --dir src/Clients/web run preview:ssg                                          # 4173
node tools/security/check-headers.mjs --api http://127.0.0.1:5080 --web http://127.0.0.1:4173 --api-env development
node tools/security/dast-lite.mjs --api http://127.0.0.1:5080 --web http://127.0.0.1:4173
```

نکته: API در حالت Development برای تست‌های خودکار به `Seo__BaseUrl` بالا نیاز دارد
(`prerender.mjs` در غیر این صورت mismatch می‌دهد). پیش‌نمایش SSG فایل‌ها را در حافظه
کش می‌کند؛ پس از هر `build:ssg` باید ری‌استارت شود.

## ۵) اتصال CI

- `backend`: نصب Node 22، جمع‌آوری Cobertura در هر سه پروژهٔ تست، اجرای
  `coverage-gate.mjs` پس از integration، آپلود گزارش‌ها در آرتیفکت `test-results`.
- `web`: اجرای `pnpm quality:test` (تست‌های خالص Node برای منطق گیت‌ها)، `security:ci`
  (گارد ایستای workflowها: پین‌بودن action به SHA، timeout، permissions حداقلی، هم‌ترازی
  specهای ci/nightly، ترتیب migration، گیت‌های انتشار/rollback و Dependabot)، `lint`، `lint:css`،
  `lint:i18n`، `lint:forbidden`، `typecheck`، `build` و `web:size`.
- `web-quality`: همهٔ ۲۲ spec مستقل از پلتفرم Quality Suite روی دادهٔ mock — axe مسیرها
  (شامل پنج تم روشن و پنل باز تم/دستورهای نور)، View Transitions، ممیزی کنتراست محاسبه‌شدهٔ
  ۴۲ تم و تعامل هفت Light Recipe، کیبورد، چاپ، فرم‌ها/skeleton/toast/button-state/experience،
  `experience-primitives`، `identity`، `search-command`، `compare-share`، `content-flags` و
  `admin-publication` — سپس axe استوری‌های Storybook و تست PWA روی build تولیدی +
  `vite preview`. در CI، پیکربندی‌های quality/storybook/pwa گزارش `html` و `junit` با
  پوشه‌های جدا تولید می‌کنند و آرتیفکت `web-quality-artifacts` (`test-results` و
  `playwright-report`) با `if: always()` آپلود می‌شود. Visual Regression (۳۴ بیس‌لاین Windows،
  شامل ۲۵ بیس‌لاین پنج تم روشن) در CI لینوکس اجرا نمی‌شود تا گیت با تفاوت رندر پلتفرم قرمز
  نشود؛ بیس‌لاین‌ها با پسوند پلتفرم (`-chromium-win32.png`) تفکیک شده‌اند و گیت محلی
  `pnpm web:quality:visual` است.
- `lighthouse`: اجرای `check-headers.mjs` و `dast-lite.mjs` پس از بالا آمدن API و
  `preview:ssg` و پیش از `verify-ssr`، سپس `build:ssg`/`ssr:check`، `verify-ssr` و فاز
  ۲۸ اجرایی Lighthouse (`tools/perf/lighthouse/run.mjs`) با آستانه‌های بالا.

گاردهای Terraform و انتشار (بدون credential):
`pnpm run security:terraform` همهٔ گاردهای ایستای Terraform شامل
`check-terraform-policy.mjs` (RDS/Redis خصوصی/رمزنگاری‌شده، S3 block-public/SSE/logging،
ECR IMMUTABLE/scan-on-push، TLS/WAF، ECS خصوصی با circuit-breaker، migrate task یک‌بارمصرف،
retention لاگ، autoscaling، secret container و پیش‌فرض‌های prod tfvars) را اجرا می‌کند؛
`pnpm run security:ci` علاوه بر `ci`/`nightly`/`cd`/`infra-deploy`، invariantهای
`drift.yml` (schedule/dispatch، OIDC، `-detailed-exitcode`، آپلود `if: always()`، ممنوعیت
apply/destroy/state mutation و نگاشت `prod` به `production`) را تست می‌کند.
`pnpm run release:preflight -- --environment staging --deploy-target ecs` (یا `hook`) نام
متغیرها/secrets لازم، فایل‌های حیاتی و مالکان Go/No-Go را بدون چاپ مقدار بررسی می‌کند؛ تست‌های
آن در `tools/quality/lib/release-preflight.test.mjs` و بخشی از `pnpm quality:test` هستند.
`drift.yml` و preflight فقط static/unit-tested هستند و جای اجرای واقعی GitHub/AWS یا
`terraform plan/apply` را نمی‌گیرند.

جزئیات ابزارهای کیفیت فرانت‌اند در
[`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md) آمده است.
جزئیات pipeline انتشار، پیکربندی branch protection/environments/secrets و رویهٔ rollout/rollback
در [`docs/operations/runbooks/ci-cd.md`](../operations/runbooks/ci-cd.md) آمده است. گیت ایستای
`pnpm run security:ci` (اجرا در jobهای `web`/`infra` و `cd.yml verify`) و تست‌های Node آن محلی
پاس شده‌اند و SHA اکشن‌ها از GitHub API تأیید شده، اما این تغییرات CI هنوز روی GitHub اجرا
نشده‌اند (نیازمند push/دسترسی خارجی و پیکربندی Settings)؛ صحت محلی اسکریپت‌ها و اجرای گیت‌ها
در همین محیط تأیید شده است.

## ۶) محدودیت‌ها و کارهای باقی‌مانده

- **ZAP کامل روی staging** (بند ۲۳ DoD/G1) هنوز انجام نشده؛ staging و تصمیم میزبانی
  (ADR-009) باز است. DAST-lite جای اسکن فعال، fuzzing و تست‌های احراز هویت‌شده را نمی‌گیرد.
- **IDOR با کاربر واردشده** در تست‌های Integration پوشش داده می‌شود، نه در DAST-lite
  (که عمداً بدون اعتبارنامه است).
- **گزارش‌گیری CSP (report-to/report-uri)** و پایش تخلفات در تولید نیازمند تصمیم
  میزبانی/جمع‌آوری لاگ است.
- آستانهٔ پوشش فعلی یک کف واقع‌بینانه از وضع موجود است، نه هدف نهایی؛ با افزودن تست
  باید بالا برود (ratchet). پوشش frontend (Vitest/Playwright coverage) در این گیت
  نیست و e2e فعلی نقش تست رفتاری دارد.
