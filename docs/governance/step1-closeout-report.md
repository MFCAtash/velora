# گزارش بستن گام ۱ (Step 1) — بستن F0 و همگام‌سازی حاکمیت

> **تاریخ:** ۲۰۲۶-۱۲-۲۶ · **شاخه:** `main` (بدون push) · **مبنای کد محصول:** `a468200`
> **آخرین کامیت مستندات پیش از این گزارش:** `f9bb2bf` (رجیستر تصمیم‌های باز G0)
> **دامنه:** فقط مستندات و حاکمیت (F0/Step 1)؛ هیچ کد محصول، تست، پیکربندی runtime یا
> آستانه‌ی کیفیت در این گام تغییر نکرده است. این گزارش ادعای CI، staging یا production ندارد.

## ۱. خلاصهٔ اجرایی

گام ۱ (بستن F0 و همگام‌سازی حاکمیت) در چند کامیت مستنداتی روی `main` انجام شد:

| قلم | خروجی | کامیت | وضعیت |
|---|---|---|---|
| ADRهای F0 | ADR-033 تا ADR-039 (۷ سند با وضعیت/مالک/تاریخ) | `0868322` | پیاده‌شده (مستندات) |
| ماتریس واقعیت | `reality-matrix.md` — ۱۲۷ قابلیت + ۲۰ ایده (I-01..I-20) | `b5335eb` | پیاده‌شده (مستندات) |
| قالب و نمونهٔ Quality Report | `docs/quality/README.md`، `quality-report-template.md`، گزارش نمونهٔ محلی `a468200` | `29881a7` | پیاده‌شده (مستندات) + تأیید محلی نمونه |
| هم‌ترازی ماتریس مجوز | بازنویسی `docs/security/permission-matrix.md` بر مبنای کد `a468200` | `def18b3` | پیاده‌شده (مستندات؛ شکاف‌ها ثبت‌شده) |
| رجیستر تصمیم‌های باز G0 | `docs/governance/open-decisions.md` — ۱۱ تصمیم باز با گزینه/مالک/موعد/وضعیت | `f9bb2bf` | پیاده‌شده (مستندات؛ هیچ تصمیمی تأییدشده اعلام نشد) |
| به‌روزرسانی اسناد | `development-plan.md`، `g1-readiness.md`، `reality-matrix.md`، `decisions.md`، `docs/README.md`، `tech-debt.md`، راهنمای پیاده‌سازی پرمیوم و همین گزارش | `f9bb2bf` + کامیت همین گزارش | پیاده‌شده (مستندات) |

**نتیجه:** خروجی‌های مستنداتی F0 کامل و به هم لینک شده‌اند؛ اما **G0 بسته نشده** (۱۱ تصمیم باز)،
**بازبینی انسانی هنوز انجام نشده** و **هیچ تأیید CI/staging/production برای `HEAD` وجود ندارد**.
گام بعدی، تصمیم‌گیری پرسش‌محور برای بستن اقلام G0 و سپس رفع مسدودیت‌های G1 است.

## ۲. تفکیک صریح سطح ادعا

| سطح | وضعیت | شاهد / یادداشت |
|---|---|---|
| **پیاده‌شده** | بله (مستندات) | ADRهای ۰۳۳–۰۳۹، ماتریس واقعیت ۱۲۷+۲۰، قالب/نمونهٔ Quality Report، ماتریس مجوز هم‌تراز با کد، رجیستر ۱۱ تصمیم باز G0، به‌روزرسانی اسناد مرتبط |
| **تأیید محلی** | بله (محدود به ابزارهای محلی) | `pnpm link-check` روی همهٔ فایل‌های Markdown و `git diff --check`؛ بررسی UTF-8 بدون BOM و LF؛ گزارش محلی `a468200` در `docs/quality/reports/2026-12-26-a468200-local.md` (خارج از این گام مستنداتی) |
| **جزئی** | بله | F0 در سطح حاکمیت/مستندات کامل است، اما بازبینی انسانی و اتصال گزارش‌ها به تاریخچهٔ CI/داشبورد باقی است؛ backend چند قابلیت (Feature Flags/Content/Media F5B) آماده است ولی مصرف UI/اعمال کامل پرچم‌ها باقی است |
| **تأییدنشده** | بله | CI روی `HEAD` فعلی؛ اجرای `e2e` روی GitHub؛ Lighthouse/axe/visual روی CI لینوکس برای `HEAD`؛ staging/production؛ S3/CloudFront واقعی؛ SMTP واقعی؛ Terraform apply؛ PITR/restore واقعی؛ DAST/ZAP روی staging؛ k6؛ بازبینی دستی صفحه‌خوان/کیبورد/Firefox/Safari/دستگاه واقعی |
| **مسدود** | بله | Docker/WSL در محیط محلی؛ حساب/بودجه و apply ابری؛ مشاورهٔ حقوقی US/EU (Legal Gate)؛ PSP/Escrow Sandbox و قرارداد؛ قرارداد داده/عکاسی و مجوز رسانه؛ تأیید KPI/زمان Soft Launch/بودجه/RACI توسط کاربر؛ قابلیت‌های 6C تا تحقق گیت‌های ADR/داده/مجوز/بودجه/ارزیابی/fallback/kill-switch |

> **آخرین CI سبز مستندشده:** `c5f12d2` (run `48981884915`). این اجرا به `HEAD` فعلی مربوط نیست و
> کامیت‌های بعدی (از جمله `a468200` و کامیت‌های مستنداتی این گام) روی GitHub تأییدنشده‌اند.

## ۳. شواهد اقلام تحویلی

### ۳.۱ ADRهای ۰۳۳–۰۳۹

- **۰۳۳–۰۳۶:** «پذیرفته‌شده» با یادداشت صریح وضعیت پیاده‌سازی (backend پیاده؛ مصرف UI/اعمال/تأیید runtime باقی).
- **۰۳۷:** «پذیرفته‌شده به‌عنوان سیاست داده/حریم F6A» با حداقل k=5 برای تجمیع عمومی و k=10 برای نبض بازار عمومی؛ تجمیع F6A هنوز پیاده نشده است.
- **۰۳۸/۰۳۹ (Realtime/SSE و Passkey/WebAuthn):** «پیشنهادی/معوق تا F6C» و پیش‌فرض خاموش؛ بدون ADR/داده/ارزیابی/بودجه فعال نمی‌شوند.
- فهرست: [`docs/adr/README.md`](../adr/README.md).

### ۳.۲ ماتریس واقعیت

- مبنا: کد محصول `a468200`؛ شامل ۱۲۷ قابلیت و ۲۰ ایده.
- توزیع ۱۲۷ قابلیت: **موجود ۲۵، جزئی ۴۳، نیست ۳۴، تعویق ۱۸، نامنطبق ۷**.
- توزیع ۲۰ ایده: **موجود ۱، جزئی ۶، نیست ۱۳**.
- هیچ ادعای CI/staging در آن ثبت نشده و ستون‌های شاهد/شکاف/فاز هدف/پرچم دارد.
- سند: [`docs/roadmap/reality-matrix.md`](../roadmap/reality-matrix.md).

### ۳.۳ Quality Report

- ساختار: `commit`، `environment`، `commands`، `results`، `limitations`، `artifacts`، `decisions`.
- گزارش نمونهٔ محلی `a468200`: همهٔ اجراهای ثبت‌شده موفق، بدون کاهش آستانه؛ محدودیت‌ها صریح
  (بدون CI/staging/production/S3 واقعی/compose/بازبینی دستی).
- سندها: [`docs/quality/README.md`](../quality/README.md) ·
  [`quality-report-template.md`](../quality/quality-report-template.md) ·
  [`2026-12-26-a468200-local.md`](../quality/reports/2026-12-26-a468200-local.md).
- **هشدار شواهد:** لاگ‌های خام قدیمی در `artifacts/` (و `artifacts/coverage/summary.json`) مربوط به
  اجراهای قدیمی‌ترند و نباید به‌عنوان شاهد تازهٔ `a468200` استناد شوند.

### ۳.۴ ماتریس مجوز

- بازنویسی مستنداتی بر مبنای ۱۰ نقش کانونی، `AuthorizationService.Matrix`، سیاست‌های نام‌دار،
  نگاشت endpointها و قواعد ضد IDOR/CSRF/Idempotency/Audit.
- شکاف‌های باز ثبت‌شده (بدون تغییر کد): wildcard بیش‌ازحد `SalesManager`، endpoint گزارش ایمپورت
  بدون مجوز منبع، `isStaff` مبتنی بر `Lead:read`، Step-up بدون تازگی/چالش، AdminBff stub،
  نبود allowlist نقش، سیاست‌های بی‌استفاده، منابع اعلان‌شده بدون endpoint، و نبود enforce مستقل
  `Payment:confirm`.
- سند: [`docs/security/permission-matrix.md`](../security/permission-matrix.md).

### ۳.۵ رجیستر تصمیم‌های باز G0

- ۱۱ تصمیم باز (`G0-OD-01` تا `G0-OD-11`) با گزینه‌ها/پیشنهاد تأییدنشده، مالک پیشنهادی، موعد/وابستگی،
  وضعیت و مرجع؛ خلاصهٔ وضعیت: ۷ نیازمند تصمیم کاربر، ۴ نیازمند اقدام بیرونی یا وابسته به آن،
  ۰ تأییدشده در این رجیستر.
- هیچ تصمیمی در این گام «تأییدشده» اعلام نشد؛ Legal Gate، PSP/Escrow، داده/عکاسی، بودجه/ابر،
  KPI، RACI، زمان Soft Launch و تعویق رسمی 3D/AI همچنان بازند.
- سند: [`docs/governance/open-decisions.md`](open-decisions.md).
- **به‌روزرسانی پس از این گزارش:** `G0-OD-01` (ترجیح آلمان + یک ایالت آمریکا؛ باز تا Legal Gate) در `f028c23` ثبت شد و `G0-OD-02` (گزینه A — ۱۶ هفته از بستن G0/G1) در کامیت پس از آن تأیید شد؛ وضعیت زنده در رجیستر است.

## ۴. کارهای انجام‌شده در اسناد مرتبط

- `docs/roadmap/development-plan.md`: لینک به رجیستر تصمیم‌های باز G0.
- `docs/dod/g1-readiness.md`: لینک به رجیستر تصمیم‌های باز G0 (بدون بستن هیچ قلم G1).
- `docs/roadmap/reality-matrix.md`: ارجاع به رجیستر باز و تصمیم‌های ثبت‌شده.
- `docs/discovery/decisions.md`: لینک به رجیستر باز.
- `docs/README.md`: افزودن رجیستر باز G0 و این گزارش به فهرست مستندات.
- `docs/engineering/tech-debt.md`: افزودن بخش بدهی‌های باز پس از Step 1 (شکاف‌های محصولی/امنیتی/کیفیت).
- `docs/roadmap/premium-web-experience-implementation-guide.md`: به‌روزرسانی هدر/مبنا/وضعیت F0 و
  لینک به خروجی‌های F0.

## ۵. محدودیت‌ها و مسدودیت‌های باقی‌مانده

1. **بازبینی انسانی Step 1:** انجام نشده؛ گیت پذیرش Step 1 علاوه بر `link-check` و
   `git diff --check` به تأیید انسانی نیاز دارد.
2. **G0:** ۱۱ تصمیم باز؛ بدون تأیید کاربر/اقدام بیرونی (حقوقی، PSP، داده، بودجه، KPI، RACI) G0 بسته نمی‌شود.
3. **CI/CD:** `HEAD` فعلی روی GitHub اجرا نشده؛ `e2e` هرگز روی GitHub اجرا نشده است.
4. **زیرساخت واقعی:** Docker/WSL در محیط محلی در دسترس نیست؛ compose runtime، Terraform apply،
   PITR/restore واقعی، SMTP واقعی/SPF/DKIM/DMARC، S3/CloudFront واقعی و DAST/ZAP روی staging
   تأییدنشده/مسدودند.
5. **محصول:** مصرف Feature Flags در فرانت‌اند، اعمال پرچم‌های Content، UI/SEO مقاله، بستهٔ آفلاین
   opt-in، مصرف placeholder/accent مدیا، اصلاح شکاف‌های RBAC/StepUp/AdminBff، تکمیل Commerce/PSP/
   Reporting/KB/CRM، F6 و F7 باقی‌اند (جزئیات در `tech-debt.md` و `reality-matrix.md`).
6. **6C:** SSE/Passkey/Hybrid Search/AI/RAG/3D/AR/Configurator/Analytics حریم‌محور پیش‌فرض خاموش و
   معوق‌اند تا گیت‌های ADR/داده/مجوز/بودجه/ارزیابی/fallback/kill-switch محقق شوند.
7. **آستانه‌ها:** هیچ آستانه‌ای (Lighthouse، coverage، axe، visual، JS ≤۳۸۰KiB، CSS ≤۶۰KiB،
   largest asset ≤۲۲۰KiB) کاهش نیافته است.

## ۶. گام بعدی پیشنهادی

1. تأیید انسانی این گزارش و سپس push (فقط با اجازهٔ صریح) برای اجرای CI روی `HEAD`.
2. تصمیم‌گیری پرسش‌محور برای بستن `G0-OD-01` تا `G0-OD-11` (شروع از بازار/کشور، زمان، بودجه، RACI، KPI، Legal، PSP، داده، ابر و تعویق 3D/AI).
3. رفع مسدودیت‌های G1 (compose runtime، staging/Terraform/PITR، SMTP، S3 واقعی، DAST) و سپس
   شکاف‌های محصولی/امنیتی اولویت‌دار.

## ۷. پیوندهای مرتبط

- [`open-decisions.md`](open-decisions.md) — رجیستر تصمیم‌های باز G0
- [`reality-matrix.md`](../roadmap/reality-matrix.md) — ماتریس واقعیت ۱۲۷+۲۰
- [`permission-matrix.md`](../security/permission-matrix.md) — ماتریس مجوز هم‌تراز با کد
- [`quality/README.md`](../quality/README.md) — قواعد و فهرست گزارش‌های کیفیت
- [`tech-debt.md`](../engineering/tech-debt.md) — بدهی‌های فنی باز
- [`g1-readiness.md`](../dod/g1-readiness.md) — آمادگی G1
- [`development-plan.md`](../roadmap/development-plan.md) — نقشه‌راه زمانی
