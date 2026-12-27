# VELORA — نقشه‌راه زمانی به‌روز و کامل (شماره‌بندی، مرتب، منظم، کلین‌کد + معماری ماژولار مدرن)

**مبنا:** `docs/roadmap/VELORA-Roadmap-v4.2.txt` v4.2 + §۳۷ + §۳۴.۰ + **ADR-018** + §۳۵ + §۳۶ + وضعیت repo + انتخاب‌های کاربر. **خلاصه:** `PRQ → G0 → [0–30] → [31–60] → [61–90] → MVP-0 → فاز۴–۷ → MVP-1 → Launch → C1..C8` + **XC**.

## ۰. اصول کدنویسی کلین + ماژولار (در همه گام‌ها)
۱ Modular Monolith سه‌ردیفه (ADR-013); ۲ مالکیت §۱۰.۱/ADR-006 + no cross-table + Contracts + Outbox/Inbox; ۳ CQRS + Dispatcher داخلی (ADR-002); ۴ DDD + Result + private ctor + factory + behavioral + allowed transitions + atomic + concurrency + history + events; ۵ BuildingBlocks کامل; ۶ کلین‌کد SOLID + no magic + no hardcoded + no raw HEX + no unsafe localStorage + no-leak + no secret + no card + immutable + nullable + records + CancellationToken + async + `Result` + `Guard`; ۷ OpenAPI + version + Pagination Cursor + `Idempotency-Key` + ETag + `Accept-Language` + `X-Correlation-Id` + `Retry-After` + RFC9457 + generated SDK + MSW; ۸ Idempotency + eventual + Saga + Replay/Race/Retry/DLQ; ۹ EF per-module schema + no-downtime + expand/contract + rollback + restore; ۱۰ امنیت ASVS L2 + least + RBAC/object + no PII + headers + CSP + antiforgery + rate + secrets + VIN + no card + SAST/DAST + IDOR; ۱۱ تست §۳۰ + DoD §۴۰; ۱۲ OTel + SLO; ۱۳ ADR + OpenAPI/Storybook/Runbook + دمو + Risk + tech-debt + Change Control + no scope creep + **link-check**.

## PRQ. پیش‌شرط‌ها
PRQ-1 G0 نهایی. PRQ-2 Docker/WSL + `docker compose up` + CTYPE غیر-C + `pg_trgm/unaccent` + integration + `--profile app` + CI. PRQ-3 CI سبز + security + **link-check (§۴۳.۷)** + format + data. PRQ-4 Secret + IaC + cloud/region: **Terraform AWS آماده و `fmt`/`validate` شده (شامل key ring Data Protection روی EFS/KMS با تزریق متغیرها و static check)؛ apply/حساب/بودجه هنوز باز است.** PRQ-5 Redis + Hangfire(PG) + MinIO + Mailpit + Nginx + OTel.

## G0. Discovery (§۳۴.۱ §۳ ۲–۴w) → G0
(۱) مصاحبه ۸–۱۲ + Persona + ۵ رقیب + Value Prop. (۲) بازار **US+EU/USD + region**. (۳) KPI عدد + موفقیت MVP + G5. (۴) Data Strategy + منبع + مجوز + ~۵۰ Trim + عکاسی اختصاصی + مهاجرت. (۵) مشورت حقوقی + US/EU + متخصص + Legal Gate. (۶) پرداخت MVP-0 bank/MVP-1 PSP/C1 Escrow + ۲ PSP + Legal + PCI + webhook + recon + PSP. (۷) لجستیک + تحویل‌گیرنده + گمرک + تحریم + گارانتی + مالی + اعلان. (۸) تیم۴. (۹) معماری + تعویق 3D/AI + MoSCoW. (۱۰) PoCهای §۳ ۶ + ADR P0 + خروجی. **G0.** وضعیت فعلی و پیشنهادهای عددی/زمانی/بودجه: [`docs/discovery/g0-decision-pack.md`](../discovery/g0-decision-pack.md)؛ رجیستر زندهٔ تصمیم‌های باز: [`docs/governance/open-decisions.md`](../governance/open-decisions.md)؛ Legal Gate: [`docs/compliance/legal-gate-brief.md`](../compliance/legal-gate-brief.md). موارد «پیشنهادی» تا تأیید صریح کاربر G0 را نمی‌بندند. گزارش بستن Step 1 (تفکیک صریح سطح ادعا): [`docs/governance/step1-closeout-report.md`](../governance/step1-closeout-report.md).

## [0–30] (§۳۷.۱)
1 §۴۲. 2 مصاحبه/رقیب/بازار/KPI. 3 Data + مجوز + عکاسی. 4 حقوقی. 5 PoC جستجو (۱M+۳۰+CTYPE+P95+sync). 6 PoC SEO + Lighthouse. 7 PoC داده ۳ + ۲ پرداخت + لجستیک + ADR-006. 8 ADR P0 + secret + cloud + Docker. 9 `docker compose up` + CI. 10 ۳ برند.

## [31–60] (§۳۷.۲ فاز۰+فاز۱) → G1
**فاز۰ runtime:** Solution+BB+مرجع+CI/CD+Docker+`compose up`; Observability+Secret+IaC; **Hangfire+Redis+OTel+SLO+relay**; actual SAST+DAST+SBOM+gitleaks+NU1902+signed+Preview+CD+rollback; no-PII+no-leak+CSP. **فاز۱ موازی:** DS+۱۵+Vehicle/Brand+Layout+i18n+OpenAPI SDK+MSW+CSP/Cookie+Lighthouse+RTL/LTR+WCAG+Playwright+Storybook+Figma+user test+size-limit+404+Delight-C4; i18n+Money+no-hardcoded; **link-check**; SDK; ۳ برند; PSP. → G1.

## [61–90] (§۳۷.۳ فاز۲+۳) → G2
فاز۲ Identity+STRIDE+DAST+IDOR/Brute+coverage; Catalog+Media+Import+SEO+Source; برند/خودرو+Sitemap+JSON-LD+Schema; نهایی Vehicle/Listing/Inventory/Option+ERD+State; ~۵۰ Trim+۸+منبع/مجوز+SLA; لجستیک; دمو. → G2.

## MVP-0 (ADR-018 ۶–۸w تیم۴) — پس G0+فاز۰–۴
کاتالوگ ۳–۵×۸–۱۰; جستجو/فیلتر/مرتب+خودرو+Source; مقایسه ۲–۴; favorites+garage; Lead+notify+CRM; پیش‌فاکتور دستی PDF+snapshot; **bank+proof+manual**; admin min; SEO+i18n fa/en; security+audit+obs. **non-goals.**

## فاز۴ Search+Compare+Engagement (۴–۶w)
ISearchService+ADR-005+ADR-016+facet+histogram+filters+autocomplete+typo+saved+recent+compare+fair+favorites+collection+garage+note+rule+alerts+URL+drawer+skeleton/empty+grid/list+quickview+rate+scraping+IDOR+**P95<300+E2E+PoC+fallback+sync+no-double**.

## فاز۵ Inventory+Pricing (۳–۴w) MVP-1
وضعیت+location+StockMovement+history+**ADR-015 soft/hard+TTL+expiry+unique partial+capacity+concurrency+no double+snapshot**+PriceBook+base/final/additional+history+approval+two-person+audit+**FX+snapshot+tax+Cost Estimator+no price w/o currency+label**+front.

## فاز۶ Commerce+Payments MVP (۶–۸w) **G3** MVP-1
PurchaseRequest+Idempotency+inventory+Quotation+snapshot+expiry+accept/reject+Order+allowed+StatusHistory+**VEL-2026-000001**+**Saga+comp**+**bank+proof+finance+CSV+IPaymentMethod+(user bank)**+PDF+hash+signed+Delivery+Timeline+notify+KYC/sanction+QuoteStepper+SSE+proof+**IDOR+replay+race+step-up+E2E+concurrency+no-leak+no-card**+ADR-007.

## فاز۷ Admin+CRM+Reporting (۴–۶w) MVP-0min+MVP-1full+**Reporting ۵**
admin.*+allowlist+MFA+BFF+KPI+manage+RBAC+step-up+impersonation+audit+CRM pipeline+assign+activity+followup+lost+reports+Audit monthly+CSV/Excel+KB+Helpdesk+tested+real+**Reporting ۵+rebuild**+§۴۴.۵.

## MVP-1 Commerce (ADR-018 ۱۰–۱۴w پس MVP-0) Must §۳۵
Identity full; Inventory physical; reservation two-level; Pricing; Quotation versioned; Order+SM; Saga; **Hosted Checkout+deposit+PSP**; recon; Reporting ۵; Search indep+fallback.

## Launch (۴–۶w هم‌پوشان ۷) **G4+G5**
PenTest+ASVS L2; Legal; **PITR+restore+RTO/RPO**; SLO+alerts+runbooks+incident+on-call; k6+FinOps; Soft Launch+KPI; §۴۴.۵+§۴۱+§۴۰+traceability+permission+**link-check**.

## C1..C8 (G5 داده ۹۰روز)
C1 Payments+Escrow+webhook+recon+refund+chargeback; C2 Journal/CMS+Analytics+SEO; C3 lang/currency/market+Cost Estimator; C4 Delight; C5 Configurator+3D/AR; C6 AI+pgvector+NL+Concierge+Gate; C7 logistics/finance/insurance+trade-in+finance; C8 scale. **Won't→ADR+Change.**

## XC. چپ‌به‌جلو هر فاز
XC-1 امنیت; XC-2 §۴۰ ۱۰; XC-3 §۴۱+ADR+DoR/DoD+SLO+runbook+permission+Risk+traceability+**link-check**; XC-4 OTel+SLO+noPII; XC-5 IaC+Secret+PG+no-secret+restore; XC-6 CI/CD+`compose up`+PR-green+format+vuln+SBOM+secret+`dotnet format`+`pnpm lint`+`data:*`+contract+rollback+signed+**link-check**; XC-7 §۴۴.۵+۴۴.۸+۴۴.۹+۴۳; XC-8 بدهی ۱۰-۲۰٪+Risk+no-scope+Change+دمو.

## چک‌لیست کامل‌بودن هر گام
مرز+مالک+no-cross+Contracts+event; لایه+arch-test; invariants+factory+behavioral+allowed+concurrency+history+event+Result+no-setter; OpenAPI+contract+version+Pagination+Idempotency+ETag+no-leak+RFC9457+SDK+test; migration+schema+no-downtime+rollback+restore+no-conflict; tests; security+no-PII+no-leak+no-unsafe+no-HEX+no-localStorage+no-hardcoded; obs; ADR+DoD+Risk+runbook+demo+**link-check**+docs; no-scope+Won't+Change+debt+**no unverified claims**.

## وضعیت
این برنامه commit می‌شود. repo الان G0(انتخاب‌ها+ADR007/8/9)+G1(BB+Catalog+sec+infra+docs)+PoC partial. **G0 نهایی + G1 runtime + فازها + ماژول‌ها + Launch/C + runtime externals (Docker/CI/PSP/Legal/cloud/data) باقی.** انتخاب‌های کاربر رعایت.

### پیشرفت G1 (۲۰۲۶-۱۲-۰۵)
- **Durable messaging:** Outbox با `FOR UPDATE SKIP LOCKED` + lease + backoff + dead-letter؛ Inbox یکتا
  `(consumer, message_id)` با `ON CONFLICT DO NOTHING`؛ relay hosted service؛ health/ready و متریک‌ها.
  (ADR-017، runbook: `docs/operations/runbooks/outbox-relay.md`)
- **Observability:** OTel SDK 1.21 + OTLP + meter/activity؛ Serilog با correlation و بدون PII.
- **Config/Health:** `StartupConfigurationGuard` (fail-fast تولیدی)، `/health/live` و `/health/ready` JSON.
- **DB provisioning:** locale غیر-C (`C.UTF-8`) + `pg_trgm/unaccent/citext/pgcrypto` + schemaها در
  `docker/initdb`؛ CI هم همان را اعمال می‌کند.
- **CI:** build/test/format/vulnerable/gitleaks/SBOM/CodeQL/OpenAPI artifact/size-budget/link-check.
- **Backup/restore:** `tools/db/{backup,restore,verify}.mjs` + runbook (PITR طراحی‌شده، provision نشده).
- **فرانت:** i18n fa/en با RTL/LTR، `lang` switch، و lint ضد متن hardcoded.
- **وضعیت صادقانه‌ی کامل:** [`docs/dod/g1-readiness.md`](../dod/g1-readiness.md). موارد مسدود:
  Docker daemon/WSL (compose up)، GitHub CI اجرا، Secret Manager/IaC apply، PITR، DAST، داده‌ی واقعی.

### پیشرفت G1 — تحویل ایمیل تراکنشی Identity (۲۰۲۶-۱۲-۱۸)
- **صف دوام‌آور:** `identity.email_outbox` (migration ‏`AddEmailOutbox`) با body محافظت‌شده،
  `FOR UPDATE SKIP LOCKED` + lease + backoff + dead-letter، `SmtpEmailSender` با `NotConfigured`
  صادقانه، hosted service و health check آماده‌باش `identity-email`.
- **جریان‌ها:** ثبت‌نام `verificationEmailQueued` برمی‌گرداند؛ `auth/email/resend` یکنواخت؛
  forgot-password صف ایمیل؛ حذف مسیر ناامن `email/verify-token` (توکن dev فقط Development).
- **UI/مستندات/استقرار:** RegisterPage با وضعیت صادقانه‌ی صف و ارسال دوباره؛
  `docs/operations/email-delivery.md`؛ guard سخت‌گیرانه‌ی production؛ Terraform رمز SMTP را
  فقط از Secrets Manager تزریق می‌کند (نه در state/tfvars).
- **وضعیت صادقانه:** کد + unit tests + integration ‏`TransactionalEmailApiTests` (۳/۳) و
  `AuthWebTests` (۲/۲) روی PG محلی سبز؛ SMTP/‏Mailpit واقعی، key ring مشترک چند instance و
  CI پس از push هنوز تأیید نشده.

### پیشرفت فرانت‌اند، برند، تم و کامپوننت‌ها (۲۰۲۶-۱۲-۲۱)
- **دامنهٔ تحویل‌شده:** tranche انتخاب‌شدهٔ فرانت‌اند شامل شخصی‌سازی تم، دارایی‌های برند،
  کامپوننت‌های خرید/اعتماد/عملیات و اتصال آن‌ها به صفحات موجود پیاده‌سازی و مستند شد؛ جزئیات در
  [`docs/brand/brand-book.md`](../brand/brand-book.md)، [`themes.md`](../brand/themes.md)،
  [`logo.md`](../brand/logo.md)، [`components.md`](../brand/components.md) و
  [`design-tokens.md`](../brand/design-tokens.md).
- **تم و شخصی‌سازی:** کاتالوگ **۲۳ تم**؛ کنترل شدت نور (`soft`/`balanced`/`cinematic`)؛
  تم خودکار روز/شب (`hour >= 7 && hour < 19 ? solar : sapphire`) با خروج خودکار از حالت
  خودکار هنگام انتخاب دستی؛ پیش‌نمایش زنده با hover/focus و بازگردانی با Escape/blur؛
  `CurrencySwitcher`/`MoneyText` فقط برای تبدیل نمایشی تقریبی (`USD 1`, `EUR 0.92`,
  `AED 3.6725`) بدون تغییر مبلغ منبع یا ادعای نرخ ارز/تسویه.
- **برند:** کانسپت‌های برداری D (`Aperture V`) و E (`Velocity V`) در کنار A/B/C؛ تولید آیکن‌های
  `icon-192.png`، `icon-512.png`، `maskable-512.png`، `apple-touch-icon.png`، `og-image.png`؛
  `manifest.webmanifest`، `velora-watermark.svg` و ارجاع‌های Shell/SEO؛ کتاب برند و به‌روزرسانی
  اسناد برند.
- **کامپوننت‌ها و اتصال:** `VehicleGalleryPro`، `MoneyText`/`PriceTag`، `ProvenanceBadge`،
  `CompareDock`، `StepProgress`، `UploadDropzone`، `CurrencySwitcher`، `DataGrid`،
  `KpiCard`/`Sparkline`، `StepUpDialog` (فقط گیت تأیید UI، بدون MFA سمت سرور)،
  `NotificationCenter`، `CommandPalette`/`SiteCommandPalette`، `PreferencePanel`؛ سلکتورها و
  رفتار E2E موجود حفظ شد. اسناد و کلیدهای fa/en هم‌گام‌اند و هیچ Web Storage یا متن hardcoded
  خارج از `messages.ts` اضافه نشد.
- **تست‌های اجراشده در این محیط (۲۰۲۶-۱۲-۲۱):**
  - Playwright کامل روی **API واقعی** (`VITE_ENABLE_MOCKS=false`) و PostgreSQL پرتابل **17.12**
    روی `127.0.0.1:55432`: **۵۳ / ۵۳ PASSED** (شامل theme، ui-components، command-palette،
    gallery-pro، listing-detail، phase4-discovery، notifications، auth، sales، admin/crm
    authorization و order-tracking).
  - `pnpm quality:test` (**۲۱/۲۱** شامل برابری/کنتراست ۲۳ تم، تم خودکار، شدت نور، raw-color guard
    و دارایی‌های برند)؛ `typecheck`، `web:lint`، `web:build`، `web:size` (در بودجه)،
    `lint:i18n`، `lint:forbidden` و `link-check`.
  - runtime محلی API: `/health/live` = 200؛ `/health/ready` = 200 با وضعیت **Degraded** فقط برای
    `identity-email` (یک dead-letter قبلی؛ SMTP/Mailpit در این محیط در دسترس نیست).
- **صادقانه تحویل‌نشده یا تأییدنشده در این tranche:**
  - Storybook/Histoire نصب/اجرا نشده؛ Visual Regression تصویری پایه (baseline screenshot diff)
    اضافه نشده و تست‌های Playwright رفتاری‌اند؛ قانون رنگ خام به‌صورت تست کیفیت است نه بستهٔ
    Stylelint؛ Service Worker/کش offline وجود ندارد (فقط مانیفست/آیکن‌ها)؛ رفتار View Transitions
    در مرورگر واقعی به‌صورت بصری تأیید نشده؛ قالب PDF رسمی/مهر تأییدنشده است.
  - suiteهای backend (unit/architecture/integration/OpenAPI/prerender SSR) در این نوبت دوباره
    اجرا نشدند؛ آخرین اجرای ثبت‌شدهٔ CI روی `c5f12d2` است، نه HEAD فعلی.
  - G0، G1، G2، G3، G4 و G5 بسته نشدند: Docker compose، Secret Manager/IaC apply، PITR،
    Redis/MinIO/Mailpit/Hangfire runtime، ZAP روی staging، SMTP واقعی/کلید مشترک Data Protection،
    CI روی HEAD فعلی، دادهٔ واقعی/حقوقی، PSP/Escrow، KPI و Soft Launch همچنان باز یا خارج از این
    tranche هستند. (جزئیات در [`docs/dod/g1-readiness.md`](../dod/g1-readiness.md).)

### پیشرفت دور کیفیت فرانت‌اند/UI (۲۰۲۶-۱۲-۲۱)
- **تحویل‌شده:** Storybook 11 (Vite) با axe؛ Visual Regression Playwright برای ۹ مسیر با دادهٔ
  mock و بیس‌لاین‌های Windows؛ axe روی ۶ مسیر (صفر serious/critical)؛ Stylelint + پلاگین
  `velora/no-raw-colors` با مهاجرت همهٔ ۷۱ رنگ خام غیرتوکنی `styles.css`؛ View Transitions در
  SPA با پیش‌بارگذاری چانک و احترام به reduced motion؛ Service Worker تولیدی با پیش‌کش پوسته،
  ناوبری network-first و fallback آفلاین (بدون کش هرگونه `/api/*` یا دادهٔ کاربر)؛ تست‌های
  Playwright/PWA/Storybook و گاردهای `quality:test`؛ اتصال CI (`web` و جاب جدید `web-quality`)
  و مستندات [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md).
- **اجراشده در همین محیط:** `test:quality` ۱۸/۱۸، `test:storybook` ۱/۱، `test:pwa` ۳/۳،
  `quality:test` ۲۹/۲۹، `typecheck`/`lint`/`lint:css`/`build`/`build-storybook`/`web:size`/
  `lint:i18n`/`lint:forbidden`/`link-check` سبز.
- **تأییدنشده/محدود:** بیس‌لاین تصویری فقط Windows/Chromium است و در CI لینوکس اجرا نمی‌شود؛
  Firefox/Safari، موبایل واقعی، صفحه‌خوان، PWA روی HTTPS/دامنهٔ production و اجرای CI روی
  GitHub برای HEAD فعلی تأیید نشده‌اند؛ `build:ssg` در این دور دوباره اجرا نشد. Gateهای
  G0–G5 و کارهای backend/cloud بدون تغییر باز هستند.

### پیشرفت تم، استودیوی تم و خانوادهٔ برند (۲۰۲۶-۱۲-۲۱)
- **کاتالوگ تم:** **۳۵ تم** (۲۳ تم قبلی بدون تغییر شناسه/ترتیب + ۱۰ تیره + ۲ روشن
  `pearl-daylight` و `ivory-sand`) در `themes.ts`، `theme-init.js`، `styles.css`،
  `themeLabels.ts` و `messages.ts`؛ تم‌های روشن بازنویسی کامل توکن معنایی، `color-scheme: light`
  و کاشی لوگوی تیره دارند. پالت‌ها WCAG AA را پاس می‌کنند.
- **کنترل‌های جدید:** جلای سطح (`matte`/`glass`/`chrome`، `velora_finish`)، سرعت هالهٔ نشان
  (`off`/`slow`/`normal`/`fast`، `velora_halo`)، زاویهٔ بازتاب (۰–۳۴۵ با گام ۱۵،
  `velora_angle`) و پیروی از حالت سیستم (`velora_auto_theme=system` با نگاشت روشن →
  `pearl-daylight` و تیره → `obsidian`)؛ همگی کوکی‌محور، پیش از رنگ‌آمیزی در `theme-init.js` و
  بدون per-frame JS.
- **Theme Studio:** در `/styleguide` — انتخاب دو پالت، مقایسهٔ کنار هم، سنجش زندهٔ WCAG
  AA/AAA از توکن‌های محاسبه‌شده، Reduce Effects/High Contrast محلی، لینک اشتراک `?a=&b=` و کپی
  توکن‌های CSS.
- **خانوادهٔ برند:** Aurelia V نشان اصلی می‌ماند؛ `BrandRibbon` (C)، `BrandLockup`
  (افقی/عمودی/تک‌رنگ با واردمارک فارسی و لاتین)، Brand Playground در `/styleguide`، و دارایی‌های
  `favicon.svg` تطبیقی + `favicon-light/dark.svg`، `monogram.svg`/`monogram-512.png`،
  `logo-horizontal/vertical/mono.svg` و `email-header.png`.
- **تست‌ها/گیت‌های اجراشده:** `quality:test` (۳۴/۳۴) شامل برابری ۳۵ تم، کنتراست AA، کنترل‌ها،
  نگاشت سیستم و دارایی‌های برند؛ `typecheck`، `lint`، `lint:css`، `build`، `build-storybook`،
  `web:size`، `lint:i18n`، `lint:forbidden`، `link-check` و `test:pwa`. تست‌های
  `e2e/theme.spec.ts` و `e2e/ui-components.spec.ts` به‌روزرسانی شدند و اجرای محدود آن‌ها روی
  mock محلی انجام شد؛ اجرای کامل E2E با API واقعی و CI روی HEAD فعلی تأییدنشده است.
- **مستندات:** `docs/brand/{themes,logo,brand-book,design-tokens,components}.md`،
  `docs/engineering/frontend-quality.md` و `docs/README.md`.
- **تأییدنشده/باز:** مرورگرهای غیر Chromium، سنجش دستی WCAG فراتر از جفت‌های معنایی، اتصال
  هدر ایمیل به SMTP واقعی، و همهٔ Gateها/کارهای backend/cloud بدون تغییر باز هستند.

### پیشرفت تثبیت بصری تم‌های روشن (۲۰۲۶-۱۲-۲۱)
- **بیس‌لاین و axe:** ۱۰ بیس‌لاین تصویری Windows برای `pearl-daylight` و `ivory-sand` روی پنج
  مسیر کلیدی (`home-fa`، `catalog-en`، `vehicle-detail`، `styleguide`، `cart`) اضافه شد؛ مجموع
  بیس‌لاین‌ها ۱۹ و مسیرهای axe از ۶ به ۱۸ رسید (هر دو تم روشن روی هر شش مسیر).
- **نقص واقعی رفع‌شده:** axe نشان داد `--footer-text` تم‌های روشن روی فوتر تیرهٔ
  `--brand-900` نسبت ۲٫۲۴:۱ داشت؛ مقدار آن به `#c8ced8` و `#d6c8b4` اصلاح شد (نسبت ۱۱٫۴۴ و
  ۱۱٫۲۶) و گارد ایستای جفت فوتر به `theme.test.mjs` اضافه شد.
- **ممیزی کنتراست مرورگری:** `quality-tests/contrast.spec.ts` مقادیر محاسبه‌شدهٔ همهٔ ۳۵ تم را با
  `getComputedStyle` می‌خواند؛ همهٔ جفت‌های معنایی و توقف‌های CTA ≥ ۴٫۵:۱ و تم‌های روشن
  `color-scheme: light` هستند.
- **تثبیت تست‌ها:** `applyFixedTheme` حالا هر شش کوکی (تم، تم خودکار، شدت نور، فینیش، هاله،
  زاویه) را صریح ست می‌کند؛ CI جاب `web-quality` تست `contrast` را هم اجرا می‌کند.
- **اجراشده در همین محیط:** `test:quality` **۴۲/۴۲** (۱۹ visual، ۱۸ axe، ۲ کنتراست، ۳ View
  Transitions)، `quality:test` **۳۵/۳۵**، `typecheck`/`lint`/`lint:css`/`lint:i18n`/
  `lint:forbidden`/`link-check` سبز.
- **تأییدنشده/محدود:** بیس‌لاین‌ها فقط Windows/Chromium هستند و در CI لینوکس اجرا نمی‌شوند؛
  CI روی HEAD فعلی و مرورگرهای غیر Chromium تأییدنشده‌اند.

### پیشرفت قالب ایمیل و راهنمای برند (۲۰۲۶-۱۲-۲۱)
- **قالب ایمیل تراکنشی:** `EmailTemplates.cs` برای تأیید ایمیل و بازیابی رمز، قالب HTML جدولی
  با هدر `email-header.png` از `PublicBaseUrl` مطلق (یا مبدأ لینک)، preheader، متن جایگزین،
  بخش فارسی RTL و انگلیسی LTR، رنگ‌های ثابت برند با کنتراست AA، کدگذاری HTML لینک و fallback
  واردمارک متنی می‌سازد؛ `IdentityEmailNotifier` نشانی `PublicBaseUrl` را عبور می‌دهد.
- **تست‌های بک‌اند:** `EmailDeliveryTests` به ۹ تست رسید (هدر، ابعاد، preheader، ساختار
  دسترس‌پذیر/جدولی، کدگذاری لینک، fallback، اعتبارسنجی پیام) و سبز است.
- **راهنمای برند:** [`docs/brand/usage-guide.md`](../brand/usage-guide.md) — جدول انتخاب دارایی
  بر اساس کانال (محصول، فاوآیکن، PWA، OG، مونوگرام، لاک‌آپ، چاپ، واترمارک، ایمیل)، اندازه/فضای
  امن، نبایدها، قالب ایمیل، محدودیت‌ها و چک‌لیست انتشار؛ از `docs/README.md`، `logo.md`،
  `brand-book.md` و `design-tokens.md` لینک شده است.
- **Brand Playground:** گالری پنج دارایی برداری + پیش‌نمایش `email-header.png` + خلاصهٔ کاربرد
  محصول/چاپ/ایمیل اضافه شد؛ e2e بارگذاری واقعی هر شش تصویر را بررسی می‌کند و گارد ایستای
  `brand.test.mjs` توسعه یافت. بیس‌لاین‌های تصویری `/styleguide` در صورت تغییر بصری بازتولید
  شدند.
- **تأییدنشده/محدود:** ارسال واقعی SMTP/Mailpit و رندر دستی قالب در Gmail/Outlook/Apple Mail
  اجرا نشده است؛ حداقل‌های چاپی «پیشنهاد عملیاتی» و نیازمند تأیید چاپخانه‌اند؛ CI روی HEAD
  فعلی تأییدنشده است.

### پیشرفت سیستم چاپ اسناد و کیت چاپ برند (۲۰۲۶-۱۲-۲۲)
- **سیستم چاپ اسناد:** `src/Clients/web/src/print/printDocument.ts` صفت `data-print-target` را
  روی `<html>` پیش از `window.print()` می‌گذارد و پس از `afterprint` پاک می‌کند؛ برگه‌های
  `.print-sheet` در `BrochureSection.tsx` (`brochure`، پیش‌فرض)، `InspectionReport.tsx`
  (`inspection`، با `shareUrl`) و `BrandPlayground.tsx` (`brand-sheet`، پیش‌فرض) فقط برگهٔ هدف
  را چاپ می‌کنند. CSS چاپ در `styles.css` تجمیع شد: `@page { size: A4; margin: 14mm 12mm 16mm; }`،
  یک بلوک `@media print`، جداسازی شاخه‌های غیرمرتبط DOM و بازنشانی ظرف‌های والد،
  `content-visibility: visible`، حذف ترنزیشن/انیمیشن، `print-color-adjust: exact` و
  صفحه‌بندی (`break-after`/`break-inside`).
- **هویت چاپی:** سربرگ چاپی با لاک‌آپ تک‌رنگ `logo-mono.svg`، واترمارک کم‌رنگ
  `velora-watermark.svg` و فوتر با یادداشت منشأ/مرجع و `shareUrl`؛ توکن‌های کاغذ روشن
  (`--paper-*`، `--print-paper`) مستقل از تم فعال و نگاشت AA-safe گزارش بازرسی از تم تیره به
  پالت کاغذ.
- **کیت چاپ Brand Playground:** پیش‌نمایش A4 و دکمهٔ چاپ سربرگ نمونه در `/styleguide`
  (`[data-brand-print-kit]`، `.brand-print-sheet`).
- **تست و مستندات:** `quality-tests/print.spec.ts` (۳ تست با `emulateMedia({ media: 'print' })`)،
  `tools/quality/lib/print.test.mjs` (۳ گارد ایستا)، به‌روزرسانی e2e بروشور/بازرسی/تم، افزودن
  فیلتر `print` به جاب `web-quality` در CI و مستند جدید
  [`docs/brand/print.md`](../brand/print.md) به‌همراه به‌روزرسانی `usage-guide.md`، `logo.md`،
  `brand-book.md`، `design-tokens.md`، `components.md` و `docs/engineering/frontend-quality.md`.
- **اجراهای محلی:** `quality:test` **۳۹/۳۹**، `test:quality` **۴۵/۴۵**، `typecheck`، `lint`،
  `lint:css`، `build`، `lint:i18n`، `lint:forbidden` و `link-check` سبز؛ e2e هدفمند روی mock
  محلی اجرا شد. خروجی PDF سه سند با `page.pdf` تولید و با رندر MuPDF بازبینی شد (هر سه یک‌صفحه
  A4 با متن داخل حاشیهٔ ۱۲mm؛ بررسی دستی، نه تست خودکار).
- **تأییدنشده/محدود:** خروجی چاپ فقط از موتور چاپ مرورگر (پنجرهٔ چاپ/`Save as PDF`) است؛ تولید
  PDF سمت سرور، امضای دیجیتال/PDF-A، آماده‌سازی چاپخانه‌ای (CMYK/ICC/bleed/crop mark) و تأیید
  چاپخانه وجود ندارد؛ رفتار Firefox/Safari و چاپگر واقعی تأییدنشده؛ بیس‌لاین‌های تصویری فقط
  Windows/Chromium؛ CI روی HEAD فعلی تأییدنشده و سایر محدودیت‌های باز G0/G1/backend/cloud بدون
  تغییر است.

### پیشرفت کیت چاپ نمایشگاهی (۲۰۲۶-۱۲-۲۳)
- **برگه‌های جدید:** `VehicleLabelSheet` (برچسب نمایشگاهی A5 با QR واقعی و مشخصات/قیمت خودرو)،
  `BusinessCardSheet` (کارت ویزیت ۸۵×۴۸mm با فیلدهای خالی) و `EnvelopeSheet` (پاکت‌نامه/سربرگ A4
  با فیلدهای خالی) در `src/Clients/web/src/components/print/`؛ `PrintSheet` در
  `printDocument.ts` سه هدف `vehicle-label`، `business-card` و `envelope` را پشتیبانی می‌کند.
- **اتصال به محصول:** `VehicleLabelSection` در صفحهٔ جزئیات خودرو برچسب را از دادهٔ واقعی
  (`brochureTitle`، `brochureSpecs`، قیمت/`priceIsReference` و `shareUrl` متعارف) می‌سازد؛
  Brand Playground در `/styleguide` کیت `[data-brand-exhibition-kit]` را با سه نمونهٔ
  `[data-brand-exhibition="vehicle-label|business-card|envelope"]` و چاپ مستقل هر برگه نشان
  می‌دهد. کارت و پاکت‌نامه هیچ اطلاعات تماس/نشانی ساختگی ندارند.
- **QR واقعی و آفلاین:** `QrCode.tsx` با وابستگی runtime `qrcode-generator@2.0.4` (MIT) ماتریس
  سطح تصحیح خطای `M` و ناحیهٔ آرام ۴ ماژول را به SVG درون‌خطی (`<rect>`، `role="img"`،
  `aria-label`) تبدیل می‌کند؛ بدون سرویس خارجی، `innerHTML` یا `dangerouslySetInnerHTML`. رنگ‌ها
  از توکن‌های `--print-paper`/`--paper-ink` می‌آیند.
- **صفحه‌های نام‌دار چاپ:** `@page label { size: A5; margin: 10mm; }` و
  `@page card { size: 85mm 48mm; margin: 0; }`؛ نام صفحه (`page: label`/`page: card`) روی ریشهٔ
  `html[data-print-target='…']` اعمال می‌شود چون در Chromium انتساب نام فقط به برگه، صفحهٔ
  خودکار A4 خالی پیش/پس از آن تولید می‌کرد. برچسب `min-height: 186mm` با بدنهٔ وسط‌چین، کارت
  ابعاد ثابت `85mm × 48mm` با `padding: 4mm` و `overflow: hidden` و پاکت‌نامه `min-height:
  258mm` دارد.
- **تست و بازبینی:** `quality-tests/print.spec.ts` به ۵ تست رسید (افزودن برچسب واقعی صفحهٔ خودرو
  با QR/جداسازی هدف/پاک‌شدن `afterprint` و چاپ مستقل سه برگهٔ کیت نمایشگاهی) و
  `tools/quality/lib/print.test.mjs` صفحه‌های نام‌دار، انتساب به ریشه، QR بدون سرویس خارجی و
  کلیدهای ترجمه را گارد می‌کند. اجراشده در این محیط: `quality:test` **۳۹/۳۹**، `test:quality`
  **۴۷/۴۷** (۱۹ visual، ۱۸ axe، ۲ contrast، ۳ View Transitions، ۵ print)، `typecheck`، `lint`،
  `lint:css`، `build` (خروجی `dist/sw.js`)، `lint:i18n`، `lint:forbidden`، `link-check` (۱۰۱ فایل
  Markdown) و `e2e/theme.spec.ts` **۱۱/۱۱** روی mock محلی. خروجی PDF هر سه برگهٔ جدید با
  `page.pdf` و رندر MuPDF بازبینی شد (برچسب یک‌صفحه A5 ۱۴۸٫۲×۲۰۹٫۹mm، کارت یک‌صفحه ۸۵×۴۸mm،
  پاکت‌نامه یک‌صفحه A4 ۲۰۹٫۹×۲۹۷mm) و QR برچسب خودرو و نمونهٔ نمایشگاهی با `zxing-cpp` از رندر
  PDF خوانده شد.
- **مستندات:** بازنویسی `docs/brand/print.md` و به‌روزرسانی `usage-guide.md`، `components.md`،
  `logo.md`، `brand-book.md`، `docs/engineering/frontend-quality.md`، `docs/dod/g1-readiness.md`
  و `docs/README.md`.
- **تأییدنشده/محدود:** پشتیبانی صفحه‌های نام‌دار در Firefox/Safari، چاپگر واقعی و اسکن فیزیکی QR،
  آماده‌سازی چاپخانه‌ای (CMYK/ICC/bleed/crop mark)، تولید PDF سمت سرور، بیس‌لاین‌های غیر
  Windows/Chromium و CI روی HEAD فعلی تأییدنشده؛ همهٔ محدودیت‌های باز G0/G1/backend/cloud بدون
  تغییر است.

### پیشرفت رفع بدهی‌های فرانت‌اند (۲۰۲۶-۱۲-۲۳)
- **دسترس‌پذیری:** `SkipLink` (کلاس `.skip-link`، فقط با `:focus-visible` نمایان) در
  `SiteLayout` و `AuthLayout` پیش از هدر؛ همهٔ ۳۳ `<main>` دارای `id="main-content"
  tabIndex={-1}`؛ `AuthLayout` پس از mount صفت `data-hydrated="true"` را روی `<html>` می‌گذارد.
  `SalesPage` به‌جای `window.prompt` از `TextPromptDialog` دسترس‌پذیر (برچسب فیلد،
  `role="dialog"`/`aria-modal`، تلهٔ فوکوس، Escape و بازگرداندن فوکوس) استفاده می‌کند؛ هیچ
  `window.prompt` یا `toLocale*` بدون زبان در `src` نمانده است.
- **بومی‌سازی:** `NotFound`، `ErrorBoundary` (با `DefaultErrorFallback` داخل `I18nProvider`) و
  `public/offline.html` (دوزبانهٔ فارسی RTL/انگلیسی LTR، بدون اسکریپت درون‌خطی) بومی شدند؛
  کلیدهای جدید `a11y.skipToContent`، `notFound.*`، `error.*` و `sales.*PromptTitle` در fa/en
  اضافه شد. `formatDate`/`formatDateTime` بر پایهٔ `Intl.DateTimeFormat('fa-IR'|'en-US')` به
  `I18nContext`/`I18nProvider` اضافه و همهٔ تاریخ‌های `OrderTimeline`، `AlertsPage`،
  `NotificationCenter`، `CrmPipelinePage`، `SalesPage` و `OrderTrackingPage` به آن منتقل شد.
- **Storybook:** استوری‌ها از ۲ فایل/۵ استوری به **۴ فایل/۱۴ استوری** رسیدند
  (`Primitives.stories.tsx` گسترش‌یافته با KPI، Sparkline، DataGrid، StepUpDialog و
  TextPromptDialog؛ `BrandMark.stories.tsx`؛ `OrderTimeline.stories.tsx`).
- **axe و E2E:** `quality-tests/route-a11y.spec.ts` به **۲۲ مسیر × ۳ تم = ۶۶ تست** گسترش یافت
  (عمومی/نمایشی، ۶ مسیر احراز هویت و ۶ مسیر خصوصی در حالت خارج‌شده)؛
  `e2e/a11y.spec.ts` اسکیپ‌لینک/فوکوس و ۴۰۴ فارسی/انگلیسی را روی API واقعی می‌سنجد. جاب جدید
  `e2e` در `.github/workflows/ci.yml` (PostgreSQL 17 + بوت API + Playwright Chromium +
  `test:e2e` با `VITE_ENABLE_MOCKS=false` + آپلود artifact) اضافه شد.
- **اجراهای محلی (۲۰۲۶-۱۲-۲۳):** `quality:test` **۴۳/۴۳** (شامل ۴ گارد جدید در
  `frontend.test.mjs`)؛ `test:quality` **۹۵/۹۵** (۱۹ visual با بیس‌لاین‌های بدون تغییر، ۶۶ axe،
  ۲ contrast، ۳ View Transitions، ۵ print)؛ `test:storybook` **۱/۱** (۱۴ استوری، صفر
  serious/critical)؛ `test:pwa` **۳/۳**؛ E2E کامل روی API محلی + PostgreSQL پرتابل ۱۷.۱۲
  **۶۰/۶۰**؛ `typecheck`، `lint`، `lint:css`، `build` (خروجی `dist/sw.js`)، `web:size` (در
  بودجه)، `lint:i18n`، `lint:forbidden` و `link-check` (۱۰۱ فایل Markdown) سبز.
- **مستندات:** به‌روزرسانی `docs/engineering/frontend-quality.md` (بخش جدید دسترس‌پذیری/بومی‌سازی،
  آمار جدید axe/Storybook/CI)، `docs/roadmap/development-plan.md`،
  `docs/dod/g1-readiness.md` و `docs/engineering/tech-debt.md`.
- **تأییدنشده/محدود (در آن دور):** جاب `e2e` در CI هنوز روی GitHub اجرا نشده (CI روی HEAD
  فعلی تأییدنشده)؛ بیس‌لاین‌های تصویری فقط Windows/Chromium؛ `index.html` پیش‌فرض و
  `manifest.webmanifest` در آن دور فقط فارسی‌اند (در بخش بعدی دوزبانه شدند)؛ بازبینی دستی
  صفحه‌خوان/کیبورد در همهٔ سناریوها و مرورگرهای غیر Chromium انجام نشده؛ همهٔ محدودیت‌های
  G0/G1/backend/cloud بدون تغییر باز است.

### پیشرفت تکمیلی بدهی‌های فرانت‌اند — پوستهٔ دوزبانه، Storybook و SSR (۲۰۲۶-۱۲-۲۳)
- **پوسته/مانیفست دوزبانه:** `<title>`، `meta description`، `og:title`، `og:description` و
  `<noscript>` در `src/Clients/web/index.html` هر دو زبان فارسی/انگلیسی را دارند؛
  `public/manifest.webmanifest` با `name` و `description` دوزبانه، `lang="fa"`، `dir="rtl"` و
  `id="/"` به‌روزرسانی شد. مسیرهای prerenderشدهٔ fa/en همچنان head یک‌زبانهٔ خود را از
  `seo.ts` می‌گیرند (قالب ایستا پیش از تزریق strip می‌شود).
- **Storybook:** `DefaultErrorFallback` به `src/components/ui/DefaultErrorFallback.tsx`
  استخراج شد و استوری‌ها به **۷ فایل/۱۸ استوری** رسیدند: افزودن `NotFound.stories.tsx`،
  `ErrorFallback.stories.tsx`، `PreferencePanel.stories.tsx` و استوری
  `FieldsAndPickers` (FocusField، CurrencySwitcher، UploadDropzone) در `Primitives`.
- **E2E و گاردها:** `e2e/a11y.spec.ts` به ۳ تست رسید (افزودن اسکیپ‌لینک در `AuthLayout` روی
  `/en/login` با انتظار `data-hydrated`). تست جدید در `tools/quality/lib/frontend.test.mjs`
  دوزبانگی پوسته/مانیفست را گارد می‌کند و انتظار استوری‌ها به ≥۱۸ و ۷ فایل به‌روز شد.
- **اجراهای محلی (۲۰۲۶-۱۲-۲۳):** `quality:test` **۴۴/۴۴**؛ `test:quality` **۹۵/۹۵** (۱۹
  visual بدون تغییر، ۶۶ axe، ۲ contrast، ۳ View Transitions، ۵ print)؛ `test:storybook`
  **۱/۱** (۱۸ استوری)؛ `test:pwa` **۳/۳**؛ E2E کامل روی API محلی + PostgreSQL پرتابل ۱۷.۱۲
  **۶۱/۶۱**؛ `typecheck`، `lint`، `lint:css`، `lint:i18n`، `lint:forbidden` و `link-check`
  سبز. `build:ssg` روی API محلی با `Seo__BaseUrl=https://velora.example` **۱۲۲ مسیر** را
  prerender کرد، `ssr:check` سبز بود (**۱۲۲ URL**، ۲۳۸ بلوک JSON-LD) و `verify-ssr.mjs` روی
  `preview:ssg` نتیجهٔ **`verify-ssr: OK`** داد؛ خروجی‌های بازتولیدشدهٔ `docs/poc/results` پس از
  تأیید به حالت قبل برگردانده شدند.
- **مستندات:** به‌روزرسانی `docs/engineering/frontend-quality.md`،
  `docs/engineering/tech-debt.md`، `docs/dod/g1-readiness.md` و همین بخش.
- **تأییدنشده/محدود:** `lang`/`dir` سند ایستای `index.html` پیش از اجرای برنامه `fa`/`rtl`
  است (صفحه‌های prerenderشدهٔ `/en` از ابتدا `en`/`ltr` هستند)؛ جاب `e2e` در CI هنوز روی
  GitHub اجرا نشده و CI روی HEAD فعلی تأییدنشده است؛ `build:ssg`/`verify-ssr` فقط محلی اجرا
  شدند؛ بازبینی دستی صفحه‌خوان/کیبورد و Firefox/Safari انجام نشده؛ G0/G1/backend/cloud بدون
  تغییر باز است.

### پیشرفت تکمیلی ۲ — زبان/جهت پیش از هیدریشن و Storybook (۲۰۲۶-۱۲-۲۳)
- **زبان/جهت پیش از هیدریشن:** `public/theme-init.js` بر اساس مسیر `/en`/`/en/...` صفت‌های
  `lang`/`dir` را پیش از رنگ‌آمیزی روی `<html>` تنظیم می‌کند (`en`/`ltr` برای انگلیسی و
  `fa`/`rtl` برای بقیه)، هم‌راستا با قاعدهٔ `I18nProvider`؛ تست E2E با مسدودکردن موقت
  `/src/main.tsx` این رفتار را بدون هیدریشن روی `/en/login` و `/` بررسی می‌کند.
- **Storybook:** استوری‌های `I18n/LanguageSwitch` و `Theme/ThemeStudio` اضافه شدند؛ مجموع
  **۹ فایل/۲۰ استوری**. گارد `tools/quality/lib/frontend.test.mjs` انتظار ≥۹ فایل/≥۲۰ استوری،
  قاعدهٔ `theme-init.js` و تست E2E را بررسی می‌کند.
- **اجراهای محلی (۲۰۲۶-۱۲-۲۳):** `quality:test` **۴۴/۴۴**؛ `test:quality` **۹۵/۹۵** (۱۹
  visual بدون تغییر، ۶۶ axe، ۲ contrast، ۳ View Transitions، ۵ print)؛ `test:storybook`
  **۱/۱** (۲۰ استوری)؛ `test:pwa` **۳/۳**؛ E2E کامل روی API محلی + PostgreSQL پرتابل ۱۷.۱۲
  **۶۲/۶۲**؛ `typecheck`، `lint`، `lint:css`، `lint:i18n`، `lint:forbidden`، `build`،
  `web:size` و `link-check` سبز.
- **تأییدنشده/محدود:** بدون JavaScript، سند ایستای `index.html` برای مسیرهای `/en` همچنان
  `fa`/`rtl` است (صفحه‌های prerenderشده مستثنا هستند)؛ جاب `e2e` در CI هنوز روی GitHub اجرا
  نشده و CI روی HEAD فعلی تأییدنشده است؛ بازبینی دستی صفحه‌خوان/کیبورد و Firefox/Safari
  انجام نشده؛ G0/G1/backend/cloud بدون تغییر باز است.

### پیشرفت بک‌اند و اجرای محلی — Mailpit پرتابل و key ring مشترک Data Protection (۲۰۲۶-۱۲-۲۳)
- **key ring مشترک:** `IdentityDataProtection` مسیر `DataProtection:KeysPath` و نام
  `DataProtection:ApplicationName` را از configuration می‌خواند؛ `AddIdentityModule` از آن
  استفاده می‌کند. پیش‌فرض توسعه همان `bin/dp-keys` است تا داده‌های محلی قدیمی نخوانده نشوند،
  ولی `dev:up` مسیر پایدار `artifacts/dev/dp-keys` (git-ignored) را ست می‌کند و compose حجم
  نام‌دار `dpkeys` را در `/var/velora/dp-keys` mount می‌کند.
- **guard تولیدی:** `StartupConfigurationGuard` مسیر مطلق `DataProtection:KeysPath` و
  `DataProtection:ApplicationName` غیرخالی را در production الزامی می‌کند؛ تست‌های واحد
  `StartupConfigurationGuardTests` و `IdentityDataProtectionTests` (پایداری key ring بین دو
  provider و جداسازی purpose با نام متفاوت) اضافه شدند.
- **Mailpit بدون Docker:** `tools/dev/setup-native-mailpit.ps1` (نسخهٔ pin `v1.35.1` با بررسی
  SHA-256 pinشده؛ release فایل checksums ندارد) و `tools/dev/mailpit.ps1` (`start`/`stop`/`status`/`log` روی localhost)؛
  `pnpm mailpit:setup|start|stop|status` و `pnpm dev:up -- -WithMailpit`.
- **تأیید runtime محلی:** ثبت‌نام از API محلی یک ردیف outbox ساخت که با `attempts=0` به
  `sent` رسید و Mailpit پیام دارای لینک `/verify-email?token=…` را دریافت کرد؛ در آزمون
  restart، ردیف `pending` ساخته‌شده توسط process اول با delivery خاموش، توسط process دوم با
  همان key ring رمزگشایی و ارسال شد (`sent`، Mailpit total=2).
- **اصلاح دو تست integration هم‌راستا با قرارداد فعلی:** `HostAllowlistPipelineTests` در محیط
  Production تنظیمات جدید guard (SMTP/PublicBaseUrl و `DataProtection:KeysPath`/`ApplicationName`)
  را هم تزریق می‌کند؛ `CatalogVehicleImportApiTests` تغییر فیلدهای CSV را از DB می‌خواند و
  خواندن عمومی را پس از اتصال تصویر کاور بررسی می‌کند، چون apply ایمپورت CSV فهرست media را با
  snapshot خالی جایگزین می‌کند و خواندن عمومی طبق ADR-027 کاور می‌خواهد.
- **گیت‌ها (این محیط):** build ‏Release 0 warning/0 error؛ unit tests ‏**۴۱۳/۴۱۳**؛
  architecture **۸/۸**؛ integration tests روی PostgreSQL پرتابل ۱۷.۱۲ (`127.0.0.1:55432`,
  `velora_test`) **۱۱۳/۱۱۳** (۱۹m31s، بدون skip)؛ `pnpm lint:forbidden`/`lint:i18n` و
  `link-check` سبز.
- **تأییدنشده/محدود:** Docker/WSL در دسترس نیست و compose اجرا نشده؛ Redis/MinIO/Hangfire در
  کد اپ adapter/مصرف‌کننده ندارند و runtime آن‌ها تأیید نشد؛ (شکاف Terraform storage/key ring در
  دور بعد پوشش داده شد؛ بخش Terraform Data Protection پایین)؛ SMTP بیرونی/SPF/DKIM/DMARC و
  رندر کلاینت‌های واقعی تأیید نشده؛ CI روی HEAD فعلی اجرا نشده و G0/G1/cloud باز است.

### پیشرفت زیرساخت — Data Protection key ring در Terraform (۲۰۲۶-۱۲-۲۳)
- **پیاده‌سازی:** `infra/terraform/data_protection.tf` یک EFS اختصاصی با رمزنگاری at-rest توسط
  KMS CMK (rotation فعال، پنجره‌ی حذف ۷–۳۰ روز، سیاست کلید محدود به EFS با `kms:ViaService` و
  `kms:CallerAccount`)، mount target در private-data هر AZ، SG با NFS/2049 فقط از SG تسک‌های ECS،
  سیاست file system برای deny اتصال بدون TLS، backup خودکار و access point با UID/GID `1654` و
  ریشه‌ی `/dp-keys` با مجوز `0700` تعریف می‌کند.
- **اتصال ECS:** `compute.tf` volume ‏`dp-keys` را با `transit_encryption=ENABLED` و
  `authorization_config.iam=ENABLED` در `/var/velora/dp-keys` به API task mount می‌کند؛ task role
  فقط `elasticfilesystem:ClientMount`/`ClientWrite` روی همان file system/access point را دارد؛
  `DataProtection__KeysPath` و `DataProtection__ApplicationName` از متغیرهای غیرحساس
  `data_protection_keys_path`/`data_protection_application_name` تزریق می‌شوند. tfvars نمونه‌ها
  و outputهای مربوطه اضافه شدند.
- **گیت‌ها:** `terraform fmt -check -recursive` و `terraform validate` (root و bootstrap،
  Terraform 1.17.3) سبز؛ `node tools/security/check-terraform-data-protection.mjs` سبز؛ تست‌های
  `tools/security/lib/terraform-data-protection.test.mjs` **۵/۵** سبز (در `quality:test` هم
  اجرا می‌شوند)؛ job ‏`infra` در CI یک مرحله‌ی static check هم دارد. `pnpm lint:forbidden`،
  `lint:i18n` و `link-check` پس از به‌روزرسانی مستندات اجرا و ثبت شدند.
- **تأییدنشده/محدود:** apply ابری انجام نشده؛ mount واقعی EFS روی Fargate با IAM/TLS، نوشتن
  `key-*.xml` توسط UID 1654، رمزگشایی متقابل دو API task و restore از backup EFS/AWS Backup
  تأیید نشده؛ هزینه‌ی EFS/KMS CMK باید در بودجه لحاظ شود؛ تغییر `data_protection_application_name`
  یا حذف/غیرفعال‌کردن EFS/KMS ردیف‌های رمزنگاری‌شده‌ی قبلی را غیرقابل‌بازگشایی می‌کند.

### پیشرفت زیرساخت و بک‌اند — آداپتور S3 رسانه (۲۰۲۶-۱۲-۲۳)
- **کد:** `Media:Provider` (`Local` پیش‌فرض، `S3` تولید) + `Media:S3:*` بدون credential؛
  `S3MediaFileStore` (AWS SDK 4.1.100.2) برای quarantine خصوصی و processed با URL عمومی
  PublicBaseUrl/CloudFront؛ ثبت lazy در DI؛ عدم سرو استاتیک `/media/processed` در حالت S3؛
  حفظ قرارداد `/media/processed/{name}` در حالت Local؛ `StartupConfigurationGuard` تولیدی
  الزام `Media:Provider=S3`، bucket و PublicBaseUrl https عمومی را دارد.
- **Terraform:** سیاست bucket فقط CloudFront → `<prefix>/processed/*` + deny بدون TLS؛ task role
  فقط Get/Put/Delete روی `<prefix>/quarantine/*` و `<prefix>/processed/*`؛ تزریق
  `Media__Provider=S3` و `Media__S3__*`؛ حذف قاعده‌ی ALB `/media/*`؛ متغیر `media_key_prefix` و
  output `media_public_base_url`.
- **گیت‌ها:** `terraform fmt -check -recursive`/`validate` (root+bootstrap) سبز؛
  `check-terraform-data-protection.mjs` و `check-terraform-media.mjs` سبز؛
  `tools/security/lib/terraform-media.test.mjs` **۳/۳** و `quality:test` **۵۲/۵۲**؛
  `lint:forbidden`/`lint:i18n`/`link-check` سبز؛ build Release **۰ warning/۰ error**؛ unit
  **۴۲۲/۴۲۲**؛ architecture **۸/۸**؛ تست‌های integration رسانه (Local/S3) و
  `HostAllowlistPipelineTests` **۸/۸** و کل suite integration **۱۱۴/۱۱۴** (بدون skip)؛
  جزئیات کامل در `docs/dod/g1-readiness.md`.
- **تأییدنشده/باز:** apply ابری و runtime واقعی S3/CloudFront/IAM/OAC/CORP؛ اتصال compose/MinIO
  به API؛ CI روی HEAD فعلی.

### پیشرفت — آماده‌سازی runtime محلی/ابری (۲۰۲۶-۱۲-۲۳)

- **compose/MinIO/nginx:** سرویس one-shot ‏`minio-init` با ایمیج pin‌شده bucket ‏`velora-media` را
  می‌سازد و سیاست `docker/minio/processed-anonymous.json` را اعمال می‌کند (فقط
  `s3:GetObject` ناشناس روی `processed/*`؛ quarantine خصوصی). API در compose با
  `Media__Provider=S3`، `ServiceUrl=http://minio:9000`، `ForcePathStyle=true`، prefix خالی و
  `PublicBaseUrl=http://localhost:8080/media` به `minio-init` و Redis سالم وابسته است. nginx
  مسیر `/media/processed/` را با `rewrite` صریح به `/velora-media/processed/$1` پروکسی می‌کند
  (نام فایل حفظ می‌شود؛ quarantine سرو نمی‌شود؛ `add_header` در location نیست تا هدرهای امنیتی
  ارثی حذف نشوند).
- **Redis cart:** `CartStorage`/`CartRedisOptions`/`ICartSessionStore` async، پیاده‌سازی
  `StackExchangeRedisCartBackend` (Lua اتمیک add/remove، TTL ۳۰روزه) و `RedisCartSessionStore`
  با fallback in-process و warning throttled؛ `CartHealthCheck` (tag `ready`) در قطعی Redis
  `Degraded` می‌دهد؛ `StartupConfigurationGuard` در غیر Development الزام `Cart:Provider=Redis`،
  connection string غیر-localhost و `ssl=true` دارد. compose از Redis و Terraform از
  ElastiCache (متغیرهای `Cart__Provider`/`Cart__Redis__ConnectionString` با TLS، بدون secret در
  state) استفاده می‌کند.
- **PITR/بکاپ:** Terraform رترنشن ۱–۳۵ روزه (پیش‌فرض ۱۴، اعتبارسنجی)، `storage_encrypted=true`،
  `delete_automated_backups=false` فقط در prod و output ‏`db_backup_retention_days` را دارد.
  ابزار `tools/db/restore-pitr.mjs` (dry-run پیش‌فرض؛ `--execute`؛ guardهای target/time/retention؛
  بدون secret) و wrapper/قالب بدون credential ‏pgBackRest (`infra/backup/pgbackrest.conf.example`)
  اضافه شدند.
- **Observability:** `docker/otel/config.yaml` exporter ‏Prometheus روی `:8889` با
  `resource_to_telemetry_conversion` دارد؛ compose ‏Prometheus (scrape ‏collector:8889 + blackbox
  probe ‏`/health/ready` + بارگذاری `infra/observability/alert-rules.yaml` + route به
  Alertmanager)، Alertmanager (sink محلی) و blackbox-exporter را اضافه می‌کند. ruleهای
  `VeloraTelemetryPipelineDown`، `VeloraProbeExporterDown` و `VeloraReadinessUnhealthy` روی
  targetهای واقعی اصلاح شدند و rule مرده‌ی `VeloraApiInstanceDown` حذف شد.
- **گیت‌ها:** `tools/security/check-runtime-wiring.mjs` + تست‌های **۷/۷** (در
  `pnpm quality:test` **۵۹/۵۹** و job ‏`infra` CI)؛ `security:runtime` اضافه شد؛ build Release
  **۰ warning/۰ error**؛ unit **۴۳۱/۴۳۱**؛ architecture **۸/۸**؛
  `CartRedisFallbackTests` + `HostAllowlistPipelineTests` **۵/۵**؛ کل suite integration روی
  PostgreSQL پرتابل محلی **۱۱۵/۱۱۵** (۰ failed، ۰ skipped، ۲۳m۴۵s)؛
  `tools/db/lib/*.test.mjs` **۲۴/۲۴**؛ `check-sql` سبز (catalog 16، commerce 4، inventory 3، identity 5)؛
  `terraform fmt -check -recursive`/`validate` (root+bootstrap، Terraform 1.17.3) و هر سه
  static check سبز؛ `lint:forbidden`/`lint:i18n`/`link-check` (۱۰۱ فایل) سبز.
- **تأییدنشده/باز:** Docker/WSL در این محیط نیست و `compose up`/runtime واقعی MinIO/Redis/
  Prometheus/Alertmanager/blackbox/collector و nginx تأیید نشده؛ tag ایمیج `minio/mc` از
  registry بررسی نشده؛ apply ابری، PITR/WAL واقعی RDS، اجرای `restore-pitr.mjs --execute`/
  `pgbackrest.mjs --execute` و restore drill واقعی انجام نشده؛ auth token/RBAC الستیکی در صورت
  نیاز سیم‌کشی نشده؛ scrape/firing واقعی و نام متریک‌ها تأیید نشده و Alertmanager receiver
  واقعی ندارد؛ alert اختصاصی برای `Degraded` cart نیست؛ CI روی HEAD فعلی اجرا نشده است.

### پیشرفت — پوشش E2E/دسترس‌پذیری فرانت‌اند (۲۰۲۶-۱۲-۲۳)

- **axe مسیرها:** ۲۲ مسیر × ۳ تم × ۲ زبان (**۱۳۲ تست**) + ۱۲ تست reflow موبایل ۳۲۰px؛ گارد
  ایستا همهٔ مسیرهای `App.tsx` را با فهرست axe تطبیق می‌دهد.
- **axe استوری‌ها:** سه سناریوی تم/زبان (فارسی/Obsidian، انگلیسی/Pearl Daylight، فارسی/Ivory Sand)
  روی ۲۳ استوری در ۱۰ فایل (**۳ تست، ۶۹ بررسی استوری×سناریو**). استوری‌های جدید
  `CommandPalette` (باز/خالی) و `DataGrid` خالی یک نقض واقعی ARIA (`aria-controls` معلق در حالت
  خالی) را آشکار کردند که در `CommandPalette.tsx` رفع شد.
- **کیبورد/فوکوس/دیالوگ:** `quality-tests/keyboard-a11y.spec.ts` (**۷ تست**، mock) برای اسکیپ‌لینک
  `en`/`fa`، پالت فرمان (`Ctrl+K`، تلهٔ فوکوس، `aria-activedescendant`، حالت خالی، `Escape` و
  بازگشت فوکوس)، axe روی پالت باز در دو پالت روشن/زبان و `StepUpDialog` (تلهٔ فوکوس، axe،
  `Escape` و بازگشت فوکوس)؛ به `test:quality` و گام `web-quality` CI اضافه شد.
- **گیت‌ها/مستندات:** `frontend.test.mjs` گسترش یافت (پوشش مسیرها/زبان/پالت/reflow/کیبورد/
  Storybook/CI)؛ `frontend-quality.md`، `tech-debt.md` و `g1-readiness.md` به‌روز شدند.
- **اجراهای محلی:** `quality:test` **۶۰/۶۰**؛ `test:quality` **۱۸۰/۱۸۰** (۱۹ visual بدون تغییر،
  ۱۴۴ axe/reflow، ۷ keyboard، ۲ contrast، ۳ View Transitions، ۵ print)؛ `test:storybook` **۳/۳**
  (۲۳ استوری × ۳ سناریو)؛ E2E کامل روی API محلی + PostgreSQL پرتابل **۶۲/۶۲** (۳۸٫۸s)؛
  `typecheck`/`lint`/`lint:css`/`build`/`web:size` و `lint:i18n`/`lint:forbidden`/`link-check` سبز.
- **تأییدنشده/باز:** CI روی HEAD فعلی و جاب `e2e` روی GitHub اجرا نشده؛ بازبینی دستی
  صفحه‌خوان/Firefox/Safari و پوشش کامل همهٔ صفحات/حالت‌ها در Storybook باز است؛ سایر اقلام باز
  دورهای قبل بدون تغییر.

### پیشرفت — آداپتور Hangfire برای Outbox (۲۰۲۶-۱۲-۲۴)

- **کد:** `Outbox:RelayMode` (`HostedService` پیش‌فرض، `Hangfire`) با `Outbox:RelayMode=Hangfire`
  یک job تکرارشونده‌ی واحد `outbox-dispatcher` (cron پنج‌فیلدی UTC، پیش‌فرض `* * * * *`) روی
  صف اختصاصی `outbox` با storage پستگرس (`Hangfire.PostgreSql`، schema `hangfire`) ثبت می‌کند؛
  هیچ job به‌ازای هر پیام outbox ساخته نمی‌شود. `OutboxRelayRunner` مشترک با تایمر in-process هر
  batch را در scope تازه با همان claim اتمیک (`FOR UPDATE SKIP LOCKED` + lease) پردازش می‌کند؛
  `WorkerCount=1`، `MaxBatchesPerPass=100` (کلامپ ۱–۱۰۰۰)، `[AutomaticRetry(Attempts = 3)]`،
  بدون dashboard؛ `Outbox:Enabled=false` هر دو حالت را خاموش می‌کند و حالت/صف/schema نامعتبر
  خطا می‌دهد.
- **رفع باگ و health:** health check `hangfire` (tagهای `ready`/`hangfire`،
  `MinimumAvailableServers=1`) به readiness اضافه شد؛ برای رفع ناسازگاری
  `Hangfire.PostgreSql 1.21.1`، هم صف صریح job و هم `RecurringJobOptions.QueueName` تنظیم
  می‌شود تا فیلد `Queue` hash تکرارشونده به‌جای `default` مقدار `outbox` بگیرد.
- **Wiring:** `appsettings.json` پیش‌فرض Development/legacy را حفظ می‌کند؛ `compose.yaml` و API
  task در `infra/terraform/compute.tf` مقدار `Outbox__RelayMode=Hangfire` را تزریق می‌کنند؛
  `tools/security/lib/runtime-wiring.mjs` (چک دهم) + تست منفی آن (**۸/۸** در
  `runtime-wiring.test.mjs`) و `tools/db/reset-test-db.ps1` (drop schema `hangfire`) اضافه/به‌روز
  شدند.
- **اجرای محلی API:** API با `ASPNETCORE_ENVIRONMENT=Development`، دیتابیس محلی `velora` و
  `Outbox__RelayMode=Hangfire` اجرا شد؛ schema `hangfire` ساخته شد، سرور روی صف `outbox` بالا
  آمد، hash شغل تکرارشونده `Queue=outbox` داشت و یک اجرا با وضعیت `Succeeded` ثبت شد؛
  `/health/ready` پاسخ ۲۰۰ با checkهای سالم `hangfire`/`outbox` داد (وضعیت کلی به‌دلیل
  dead-letterهای قبلی صندوق ایمیل `Degraded` بود)؛ Docker/compose دخیل نبود.
- **گیت‌ها/اجراهای محلی:** build Release **۰ warning/۰ error**؛ unit **۴۵۱/۴۵۱** (شامل
  `OutboxHangfireTests`)؛ architecture **۸/۸**؛ `HangfireOutboxRelayTests` روی PostgreSQL
  پرتابل ۱۷.۱۲ واقعی **۱/۱**؛ کل suite integration **۱۱۶/۱۱۶** (۰ failed، ۰ skipped؛ شامل
  ساخت schema، تک‌شغل تکرارشونده، drain پنج ردیف واقعی بدون job به‌ازای هر پیام، terminal شدن
  ردیف‌ها و readiness سالم با `hangfire`؛ ۳۲m۵۸s)؛ `pnpm quality:test` **۶۱/۶۱**؛
  `check-runtime-wiring.mjs`/`check-terraform-data-protection.mjs`/`check-terraform-media.mjs`/
  `check-sql.mjs` سبز؛ `terraform fmt -check -recursive`/`validate` (root+bootstrap، Terraform
  1.17.3، AWS 6.75.0) سبز؛ `lint:forbidden`/`lint:i18n`/`link-check` سبز؛
  `dotnet format --verify-no-changes` روی فایل‌های تغییر‌یافته/جدید این دور سبز است (چک کل
  solution روی Windows روی ۲۴ فایل خارج از این دور از دورهای قبلی پس از آخرین CI سبز fail
  می‌شود: `WHITESPACE` در ۳ فایل تست، `CHARSET`/`ENDOFLINE` در migrationها و `FINALNEWLINE` در
  ۱۰ فایل؛ پاکسازی جداگانه باز است).
- **مستندات:** `docs/operations/runbooks/outbox-relay.md`،
  `docs/operations/runbooks/local-postgres-native.md`، `docs/adr/ADR-017-centralized-outbox.md`،
  `docs/discovery/decisions.md`، `infra/README.md`، `docs/dod/g1-readiness.md` و
  `docs/engineering/tech-debt.md` به‌روزرسانی شدند.
- **تأییدنشده/باز:** Docker/WSL در این محیط نیست و `compose up`/runtime واقعی
  Redis/MinIO/observability/Hangfire در compose و ECS تأیید نشده؛ schema `hangfire` توسط
  `Hangfire.PostgreSql` در runtime ساخته می‌شود (آماده‌سازی/مجوز `CREATE` در ops باز است)؛
  worker جدا، dashboard، retention/purge تاریخچه‌ی job و alert عملیاتی Hangfire وجود ندارد؛
  apply ابری، PITR واقعی، ZAP روی staging، CI روی HEAD فعلی (آخرین run سبز
  `48981884915` روی `c5f12d2`، job `e2e` اجرا نشده) و بقیهٔ اقلام باز G0–G5 بدون تغییر
  باقی است.

### پیشرفت — مشاهده‌پذیری fallback سبد و آماده‌سازی schema Hangfire (۲۰۲۶-۱۲-۲۵)

- **کد:** gauge ‏`velora.cart.redis_fallback_active` (بدون unit تا نام Prometheus بدون پسوند
  واحد بماند) روی meter ‏`Velora` اضافه شد و `RedisCartSessionStore` آن را در constructor،
  `MarkFallback`، عملیات موفق Redis و `CheckHealthAsync` به‌روزرسانی می‌کند؛ مقدار ۱ یعنی
  سبد از fallback درون‌processی استفاده می‌کند و ۰ یعنی Redis سالم/بازیابی‌شده است.
- **Alert/static wiring:** alert ‏`VeloraCartRedisFallback` (گروه `velora-slo-availability`،
  `max(velora_cart_redis_fallback_active) == 1`، `for: 1m`، شدت `ticket`) به
  `infra/observability/alert-rules.yaml` اضافه شد؛ `check-runtime-wiring.mjs`/`runtime-wiring.mjs`
  وجود gauge، به‌روزرسانی آن و rule را تضمین می‌کنند و تست منفی جدید در
  `runtime-wiring.test.mjs` اضافه شد.
- **Hangfire ops:** اسکریپت idempotent ‏`tools/db/prepare-hangfire-schema.sql` برای ساخت
  schema ‏`hangfire` و انتقال مالکیت به نقش app اضافه شد تا نقش app بدون `CREATE` روی
  database بتواند جدول‌های Hangfire را بسازد؛ روی PostgreSQL پرتابل محلی دو بار اجرا و تأیید
  شد و runbookهای `outbox-relay.md` و `local-postgres-native.md` به آن ارجاع می‌دهند.
- **گیت‌ها/اجراهای محلی:** build ‏Release **۰ warning/۰ error**؛ unit **۴۵۲/۴۵۲** (شامل تست
  جدید gauge در `CartStoreTests`)؛ architecture **۸/۸**؛ `CartRedisFallbackTests` روی
  PostgreSQL پرتابل ۱۷.۱۲ واقعی **۱/۱** (readiness با HTTP 200/`Degraded` و gauge برابر ۱)؛
  `pnpm quality:test` **۶۲/۶۲** (شامل `runtime-wiring.test.mjs` **۹/۹**)؛
  `check-runtime-wiring.mjs`/`check-terraform-data-protection.mjs`/`check-terraform-media.mjs`/
  `check-sql.mjs` سبز؛ `lint:forbidden`/`lint:i18n`/`link-check` (۱۰۱ فایل) سبز؛
  `git diff --check` و `dotnet format --verify-no-changes` روی چهار فایل C# تغییر‌یافته سبز.
  کل suite integration دوباره اجرا نشد (آخرین اجرای کامل روی `3f5fe49`: ۱۱۶/۱۱۶).
- **تأییدنشده/باز:** Docker/WSL در این محیط نیست؛ scrape واقعی Prometheus، نام خروجی gauge و
  firing ‏`VeloraCartRedisFallback` (و تیون آستانه با baseline) تأییدنشده است؛ retention/purge
  تاریخچه‌ی job ‏Hangfire، dashboard، جداسازی worker و اجرای اسکریپت schema روی محیط واقعی باز
  است؛ CI روی HEAD فعلی (آخرین run سبز `48981884915` روی `c5f12d2`، job `e2e` اجرا نشده) و
  بقیهٔ اقلام باز G0–G5 بدون تغییر باقی است.

### پیشرفت — پاک‌سازی فرمت و هم‌ترازی محلی CI (۲۰۲۶-۱۲-۲۵)

- **فرمت:** ۲۴ فایل C# باقی‌مانده با `dotnet format Velora.slnx` تمیز شدند (۱۲ migration با حذف
  BOM، ۹ فایل با newline پایانی و ۳ فایل تست با اصلاح تورفتگی)؛ diff فقط encoding/newline/whitespace
  است (`+۹۳/−۹۳`) و `dotnet format Velora.slnx --verify-no-changes --no-restore` کل solution
  اکنون exit 0 است.
- **رفع drift مهاجرت/داده:** انتظارهای strict verify در `tools/db/lib/inspect.mjs` از ۳۰/۸۴/۳۰/۸۴
  به ۲۹/۱۰۵/۲۹/۱۰۵ (مطابق seed/listings فعلی از commit ‏`03711f7`) اصلاح شد؛ تست جدید
  `tools/db/lib/inspect.test.mjs` (۳ تست) drift را نسبت به داده‌ی commit‌شده می‌گیرد،
  `smoke.ps1 -RequireSeed` و مثال counts در runbook مهاجرت به‌روز شدند. بدون این رفع، اجرای
  محلی `verify.mjs --strict` با ۴ اختلاف شکست می‌خورد.
- **اجرای محلی CI:** build ‏Release ۰/۰؛ unit ۴۵۲/۴۵۲؛ architecture ۸/۸؛ integration ۱۱۶/۱۱۶
  (۱۴m۲۰s)؛ coverage gate ۸۱٫۷۵٪ خط/۶۵٫۵۵٪ شاخه با سه گزارش تازه (سبز)؛ `web` (lint/lint:css/
  typecheck/build/web:size/lint:i18n/lint:forbidden/quality:test ۶۲/۶۲/link-check ۱۰۱ فایل)
  سبز؛ `web-quality` (۱۶۱ + Storybook ۳ + PWA ۳) سبز؛ `data` (validate/normalize/build) سبز؛
  `infra` (Terraform 1.17.3 fmt/validate root+bootstrap با AWS 6.75.0 و static checkها) سبز؛
  security (vulnerable ندارد، gitleaks 8.30.1 تمیز روی ۱۵۸ commit)؛ migrations معادل PowerShell
  شامل apply+seed+strict verify+marker (۲۹ خودرو/۲۹ listing/۱۰۵ رسانه و Catalog 16/Commerce 4/
  Inventory 3/Identity 5 migration)، backup/restore با checksum OK و strict verify روی
  `velora_ci_restore` و smoke ‏`-RequireSeed` سبز؛ OpenAPI بدون drift (۹۸ path)؛ هدر/DAST سطح
  API سبز؛ `docker compose config -q` سبز. دیتابیس‌های scratch حذف شدند.
- **تأییدنشده/باز:** Docker daemon/WSL/Git Bash در این محیط نیست (`nginx -t`/docker build و
  اجرای `apply-migrations.sh` محلی تأیید نشد)؛ jobهای lighthouse/e2e و بررسی هدر/DAST وب با
  `preview:ssg` در این دور اجرا نشد؛ SBOM action محلی اجرا نشد؛ CodeQL فقط public. CI روی GitHub
  برای HEAD فعلی اجرا نشده (آخرین run سبز `48981884915` روی `c5f12d2`، job `e2e` هرگز روی
  GitHub اجرا نشده) و بقیهٔ اقلام باز G0–G5 بدون تغییر باز است.

### پیشرفت — داده/انتشار/ایمیل/مشاهده‌پذیری (۲۰۲۶-۱۲-۲۵)

- **ایمیل/مشاهده‌پذیری:** در `VeloraDiagnostics` شمارنده‌های
  `velora.email.outbox.sent/.failed/.dead_lettered/.not_configured` و gaugeهای
  `velora.email.outbox.pending`، `velora.email.outbox.dead_lettered` و
  `velora.email.outbox.oldest_pending_age` (ثانیه) اضافه شدند. `EmailOutboxProcessor` شمارنده‌ها را
  در هر پیامد تحویل افزایش می‌دهد و `EmailOutboxHealthCheck` با یک snapshot واحد و یک `now`،
  gaugeها را از طریق `VeloraDiagnostics.SetEmailOutboxBacklog` به‌روزرسانی می‌کند و همان
  snapshot نتیجهٔ readiness را می‌سازد. گروه هشدار `velora-slo-email` در
  `infra/observability/alert-rules.yaml` شامل `VeloraEmailOutboxDeadLettered` (page)،
  `VeloraEmailOutboxFailureRateHigh`، `VeloraEmailOutboxNotConfigured` و
  `VeloraEmailOutboxBacklogOld` (ticket) است؛ wiring در `runtime-wiring.mjs`/تست منفی آن
  تضمین می‌شود.
- **انتشار خودرو (ADR-027):** چک‌لیست انتشار از دسترس ناشناس خارج شد و اکنون
  `RequireAuthorization()` + `RequireAccess("Catalog","read")` دارد (ناشناس ۴۰۱، نقش بدون
  `Catalog:read` مانند مشتری/پشتیبانی ۴۰۳). endpoint جدید کارکنان
  `GET /api/v1/catalog/vehicles/publication-queue` همهٔ وضعیت‌های انتشار را با
  `canPublish`/تعداد بلاکر و هشدار/`unsatisfiedBlockers` برمی‌گرداند و قواعد بلاکر/هشدار آن
  دقیقاً همان `GetChecklistAsync` است (کوئری دسته‌ای واحد؛ تست برابری صف/چک‌لیست). UI پنل ادمین
  بخش `#admin-publication` با جدول صف، پنل چک‌لیست ۷ قلمی و دکمه‌های گذار بر اساس وضعیت/نقش
  اضافه شد؛ نوشتن‌ها از `api.post` با CSRF/`Idempotency-Key` عبور می‌کنند و خطای ۴۰۰/۴۰۳/۴۰۹
  به‌صورت پیام محلی نشان داده می‌شود.
- **کارایی/داده:** `ListListingsHandler` به `IVehicleInfoLookup.GetManyAsync` دسته‌ای
  (یک `WHERE id IN (...)`) منتقل شد؛ ۱۲ درخواست هم‌زمان listing در محلی همه ۲۰۰ برگرداندند.
- **گیت‌ها/اجراهای محلی:** build ‏Release **۰ warning/۰ error**؛ unit **۴۵۴/۴۵۴** (شامل
  `EmailOutboxMetricsTests` ۲ تست)؛ architecture **۸/۸**؛ integration هدفمند
  `TransactionalEmailApiTests` + `CatalogVehiclePublicationApiTests` **۱۱/۱۱** (۲m۱۹s)؛
  `dotnet format --verify-no-changes --no-restore` سبز؛ `quality:test` **۶۳/۶۳** (شامل `runtime-wiring.test.mjs` ۱۰/۱۰ و
  `frontend.test.mjs` ۱۰/۱۰)؛ `check-runtime-wiring.mjs`/`lint:i18n`/`lint:forbidden` سبز؛
  `web` ‏`typecheck`/`lint`/`lint:css` سبز؛ تست MSW جدید
  `quality-tests/admin-publication.spec.ts` **۲/۲** (۶٫۷s، شامل axe روی بخش)؛ OpenAPI بدون
  drift (**۹۹ path**)؛ E2E کامل روی دیتابیس تازه **۶۲/۶۲** (۳۲٫۴s) و `admin-console` جدا
  **۲/۲** (۱۰٫۴s)؛ تحویل ایمیل E2E از outbox به Mailpit محلی تأیید شد (`sent=8`،
  `pending=0`، `dead=0`؛ مجموع Mailpit ۱۰).
- **تأییدنشده/باز:** scrape/firing واقعی هشدارهای ایمیل/`velora-slo-email` روی
  Prometheus/Alertmanager (Docker/WSL در این محیط نیست) و تأیید نام خروجی هم‌خانواده‌ی
  `dead_lettered` (counter/gauge) در اولین scrape؛ تست E2E واقعی جریان انتشار با نقش کارمند
  ممکن نشد چون مسیر bootstrap نقش کارمند در E2E وجود ندارد (نقش‌دهی نیازمند Admin + StepUp
  است) و پوشش آن در سطح integration + تست MSW است؛ CI روی GitHub برای HEAD فعلی اجرا نشده
  (آخرین run سبز `48981884915` روی `c5f12d2`، job `e2e` هرگز روی GitHub اجرا نشده) و بقیهٔ
  اقلام باز G0–G5 بدون تغییر است.

### پیشرفت — بستهٔ بصری: پالت‌ها، Light Recipes و استودیوی تم (۲۰۲۶-۱۲-۲۷)

- **پالت‌ها:** هفت پالت جدید (چهار تیرهٔ `orosi-night`، `abnus-silver`، `anar-yalda`،
  `sahar-baran` و سه روشن `zarrin-qalam`، `mah-kavir`، `firouzeh-dawn`) در `themes.ts`،
  `theme-init.js`، `themeLabels.ts`، `styles.css` و پیام‌های fa/en اضافه شدند؛ مجموع به
  **۴۲ تم** (۱۴ تیره + ۵ روشن جدید در کنار ۲۳ تم قبلی) رسید و `--footer-text` و توقف‌های CTA
  سه تم روشن جدید برای AA تنظیم شدند.
- **Light Recipes:** هفت دستور در `src/Clients/web/src/theme/lightRecipes.ts` تعریف شدند
  (`orosi-night`: glass/balanced/135/slow؛ `zarrin-qalam`: matte/soft/105/off؛ `abnus-silver`:
  chrome/balanced/135/normal؛ `anar-yalda`: glass/balanced/150/normal؛ `mah-kavir`:
  glass/soft/135/off؛ `sahar-baran`: glass/cinematic/120/slow؛ `firouzeh-dawn`:
  glass/balanced/135/slow). `themeStore` کنش اتمیک `applyLightRecipe` و تشخیص دستور فعال را
  گرفت (پالت + چهار ترجیح با هم، پاک‌کردن حالت خودکار/سیستم و نوشتن همان کوکی‌های موجود؛
  بدون Web Storage). `ThemeSwitcher` فهرست سریع دستورها را کنار ۴۲ پالت نشان می‌دهد و
  `ThemeStudio` کارت‌های دستور با پیش‌نمایش جلوه‌ها، اعمال اتمیک، اشتراک `?a=&b=&recipe=`،
  نشان «فعال» و override گزینهٔ Reduce Effects را دارد؛ کنترل‌های مستقل همچنان قابل تغییرند.
  دامنهٔ انتخاب‌شده محدود ماند و موارد انتخاب‌نشده (FeatureFlagGate، OfflineShelf،
  MediaAccentProvider، ContrastLens، ThemeGallery، Mvp0PaymentTimeline و لوگوی پیشنهادی)
  اضافه نشدند؛ 6C همچنان پیش‌فرض-خاموش/معوق است.
- **گیت‌ها/اجراهای محلی:** `pnpm quality:test` **۶۴/۶۴** (شامل گاردهای theme/brand/frontend)؛
  `pnpm lint:i18n` و `pnpm lint:forbidden` سبز؛ `web` ‏`typecheck`/`lint`/`lint:css`/`build`
  سبز؛ `pnpm web:size` سبز (JS **۲۴۸٫۴/۳۸۰**، CSS **۳۵٫۴/۶۰**، بزرگ‌ترین asset
  **۱۵۶٫۳/۲۲۰** KiB gzip)؛ `pnpm web:quality` **۴۳۰/۴۳۰** (۲٫۱m؛ شامل visual **۳۴/۳۴**،
  route-a11y **۲۸۸/۲۸۸** و contrast **۳/۳**)؛ `pnpm web:quality:storybook` **۳۵/۳۵** و
  `pnpm web:quality:pwa` **۳/۳**؛ E2E تم با mock محلی **۱۳/۱۳** (شامل اعمال اتمیک/ماندگاری
  دستور و استودیو)؛ `pnpm link-check` (۱۱۸ فایل) و `git diff --check` سبز.
- **تأییدنشده/محدود:** بیس‌لاین‌های Visual جدید (۱۵ فایل) فقط Windows/Chromium هستند و در
  CI لینوکس اجرا نمی‌شوند؛ CI روی GitHub برای HEAD این دور اجرا نشده (commit بدون push است)؛
  E2E واقعی با backend/PG، Lighthouse و بازبینی دستی صفحه‌خوان/مرورگرها در این دور اجرا
  نشدند؛ Docker/WSL در این محیط نیست و بقیهٔ اقلام باز G0–G5 بدون تغییر است.
