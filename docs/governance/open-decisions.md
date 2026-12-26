# رجیستر تصمیم‌های باز G0 — Open Decisions Log

> **وضعیت:** سند زندهٔ تصمیم‌های باز G0 — تاریخ ایجاد: ۲۰۲۶-۱۲-۲۶ (پس از `def18b3`).
> **مبنا:** [`decisions.md`](../discovery/decisions.md)، [`g0-decision-pack.md`](../discovery/g0-decision-pack.md)
> و [`kpi.md`](../discovery/kpi.md). این رجیستر **هیچ تصمیمی را تأییدشده اعلام نمی‌کند** مگر
> شاهد صریح تأیید کاربر یا اقدام بیرونی (قرارداد، پاسخ حقوقی، Sandbox و...) ثبت شده باشد.
> مقادیر «پیشنهادی» در این سند تعهد یا تصمیم نهایی نیستند.

## ۱. دامنه و قواعد به‌روزرسانی

- **دامنه:** تصمیم‌های باز **G0 (Discovery)** طبق `development-plan.md` و چک‌لیست §۵
  `g0-decision-pack.md` که برای بستن G0 به تأیید کاربر یا اقدام بیرونی نیاز دارند.
- **۹ قلم باز چک‌لیست §۵** به شناسه‌های `G0-OD-01` تا `G0-OD-08` و `G0-OD-10` نگاشت شده‌اند؛
  دو تصمیم مکمل `G0-OD-09` (ورود دادهٔ واقعی/۵۰ Trim Verified) و `G0-OD-11` (تعویق رسمی
  3D/AI/LLM) نیز برای کامل‌بودن ثبت شده‌اند. جمع دامنه: **۱۱ تصمیم**؛ در وضعیت فعلی
  **۲ مورد تأییدشده** (`G0-OD-02` و `G0-OD-04`) و **۹ مورد باز**.
- **قاعدهٔ ثبت تغییر:** هر تغییر وضعیت باید با تاریخ، شاهد (لینک/سند/پیام تأیید) و به‌روزرسانی
  ADR یا سند مرجع ثبت شود. تصمیم‌های تأییدشده از جدول باز به بخش «تصمیم‌های بسته» منتقل
  می‌شوند و ADR مربوط (در صورت وجود) به‌روزرسانی می‌شود.
- **قاعدهٔ صداقت:** تا پیش از دریافت شاهد بیرونی، عبارت‌هایی مثل «تأیید حقوقی»، «Sandbox فعال»،
  «قرارداد امضا شد» یا «apply شد» در هیچ ستونی نوشته نمی‌شود. «پیشنهاد» هرگز «تأیید» نیست.
- **مالکین:** با تأیید RACI در `G0-OD-04` (۲۰۲۶-۱۲-۲۶)، مالکین جدول بر مبنای نقش‌های RACI
  نهایی‌اند؛ نقش‌های بیرونی (مشاور حقوقی US/EU، حسابدار/مالیات، عکاس/ویراستار، PSP/Escrow،
  Helpdesk) طبق §۲.۴ `g0-decision-pack.md` هستند.
- **خارج از دامنه:** وظایف اجرایی/فنی مانند اجرای CI روی `HEAD`، `docker compose up`،
  apply ابری، SMTP واقعی و اصلاحات RBAC در [`g1-readiness.md`](../dod/g1-readiness.md)،
  [`tech-debt.md`](../engineering/tech-debt.md) و [`permission-matrix.md`](../security/permission-matrix.md)
  پیگیری می‌شوند؛ مگر جایی که به یک تصمیم G0 وابسته‌اند.

## ۲. خلاصهٔ وضعیت

| دسته | تعداد | شناسه‌ها |
|---|---:|---|
| نیازمند تأیید/تصمیم کاربر | ۴ | `03`، `05`، `10`، `11` |
| نیازمند اقدام بیرونی یا وابسته به آن | ۵ | `01`، `06`، `07`، `08`، `09` |
| تأییدشده (در این رجیستر) | ۲ | `02`، `04` |
| **جمع باز** | **۹** | `G0-OD-01`، `03`، `05`، `06`، `07`، `08`، `09`، `10`، `11` |

> **تغییرات ثبت‌شده (۲۰۲۶-۱۲-۲۶):**
> - `G0-OD-01`: کاربر گزینهٔ «آلمان + یک ایالت آمریکا» را انتخاب کرد؛ این یک **ترجیح ثبت‌شده** است
>   و به‌دلیل وابستگی به Legal Gate (`G0-OD-06`) و تعیین ایالت توسط مشاور حقوقی، همچنان در
>   دستهٔ «نیازمند اقدام بیرونی/وابسته» و در جدول باز می‌ماند.
> - `G0-OD-02`: کاربر گزینهٔ **A — ۱۶ هفته از بستن G0/G1** را انتخاب کرد؛ به بخش «تصمیم‌های
>   بسته» منتقل شد (بدون تاریخ تقویمی قطعی؛ وابسته به بستن G0/G1).
> - `G0-OD-03`: کاربر روش **تعیین پس از Pricing Calculator رسمی** را انتخاب کرد؛ عدد سقف
>   بودجه همچنان باز است و تا تعیین آن فقط Staging (~۱۱۰–۱۸۰ دلار) فعال می‌ماند.
> - `G0-OD-04`: کاربر **RACI پیشنهادی §۲.۴** را تأیید کرد؛ به بخش «تصمیم‌های بسته» منتقل شد و
>   مالکین جدول بر مبنای نقش‌های تأییدشده نهایی شدند.
> - `G0-OD-05`: کاربر گزینهٔ **تعیین پس از دادهٔ واقعی/Soft Launch** را انتخاب کرد؛ اهداف
>   `kpi.md` مقدماتی می‌مانند و این قلم باز است.
> - `G0-OD-06`: کاربر گزینهٔ **باز نگه‌داشتن Legal Gate و ادامهٔ کارهای غیروابسته** را انتخاب
>   کرد؛ مشاورهٔ حقوقی انجام نشده و Go/No-Go/Soft Launch تا دریافت نظر حقوقی مجاز نیست.
> - `G0-OD-07`: کاربر روش **ارزیابی موازی دو گزینه + ماتریس وزن‌دار** را انتخاب کرد؛ دریافت
>   Sandbox/نرخ‌نامه و انتخاب نهایی ارائه‌دهنده همچنان باز است.
> - `G0-OD-08`: کاربر گزینهٔ **تعویق برنامه تا قرارداد تأمین‌کننده** را انتخاب کرد؛ قرارداد و
>   برنامهٔ دقیق عکاسی/مجوز همچنان باز است.

## ۳. جدول رجیستر

| شناسه | موضوع | گزینه‌ها / پیشنهاد (تأییدنشده) | مالک پیشنهادی | موعد / وابستگی | وضعیت | مرجع |
|---|---|---|---|---|---|---|
| `G0-OD-01` | کشور/ایالت عملیاتی اول (ADR-008) | **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** آلمان برای EU + یک ایالت آمریکا به انتخاب مشاور حقوقی آمریکا؛ بقیهٔ US/EU در فازهای بعد. گزینه‌های جایگزین ثبت‌شده: کشور/ایالت دیگر یا بازار گسترده US/EU از ابتدا | Product/PO + مشاور حقوقی US/EU | پیش از بستن G0 و پیش از طراحی مالیات/قرارداد؛ مشروط به `G0-OD-06` و تعیین ایالت توسط مشاور | **ترجیح کاربر ثبت شد — باز تا Legal Gate و تعیین ایالت/تأیید حقوقی** | [`ADR-008`](../adr/ADR-008-market-currency.md) · [`g0 §۲.۱`](../discovery/g0-decision-pack.md) · [`legal-gate-brief`](../compliance/legal-gate-brief.md) · [`market-selection`](../discovery/market-selection.md) |
| `G0-OD-03` | سقف بودجهٔ ماهانهٔ زیرساخت (ADR-009) | **روش انتخاب‌شده کاربر (۲۰۲۶-۱۲-۲۶):** تعیین عدد پس از Pricing Calculator رسمی AWS؛ تا آن زمان فقط Staging (~۱۱۰–۱۸۰ دلار) فعال باشد و dev روی compose محلی بماند. گزینه‌های ثبت‌شده: سقف ≤۵۰۰ دلار برای Production HA + Staging؛ یا سقف کمتر/بودجهٔ جدا | Tech Lead/DevOps + مالی | پیش از بستن G0 و پیش از اقدام ابری؛ وابسته به `G0-OD-10` و Pricing Calculator رسمی | **باز — روش ثبت شد؛ عدد سقف پس از Pricing Calculator رسمی تعیین می‌شود** | [`ADR-009`](../adr/ADR-009-hosting-budget.md) · [`g0 §۲.۳`](../discovery/g0-decision-pack.md) |
| `G0-OD-05` | اهداف عددی KPI ۹۰ روزه | **روش انتخاب‌شده کاربر (۲۰۲۶-۱۲-۲۶):** اهداف پیشنهادی فعلی فقط «مقدماتی» بمانند و پس از ورود دادهٔ واقعی و ۹۰ روز Soft Launch بازنگری/تثبیت شوند؛ تا آن زمان تعهد رسمی نیست. اهداف پیشنهادی ثبت‌شده: ≥۳۰ لید واجد شرایط، ≥۱۲ پیش‌فاکتور، ≥۳ سفارش/بیعانه، نرخ ثبت درخواست ≥۱.۵٪، میانهٔ لید→پیش‌فاکتور ≤۲ روز کاری، تبدیل ≥۱۵٪، NPS ≥۴۰ با ≥۱۰ پاسخ، ≥۵۰ Trim Verified، P95 جستجو <۳۰۰ms، LCP موبایل ≤۲.۵s | Product/PO + Data | پس از دادهٔ واقعی/Soft Launch؛ وابسته به `G0-OD-09` و راه‌اندازی/دادهٔ G5 | **باز — تعویق به پس از دادهٔ واقعی/Soft Launch** | [`kpi.md`](../discovery/kpi.md) · [`g0 §۲.۷`](../discovery/g0-decision-pack.md) |
| `G0-OD-06` | Legal Gate US/EU (G4) | **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** Legal Gate باز بماند و توسعهٔ بخش‌های غیروابسته ادامه یابد؛ Go/No-Go و Soft Launch تا دریافت نظر حقوقی مجاز نیست. گزینه‌های ثبت‌شده: ارسال بریف به مشاور US/EU و دریافت پاسخ مکتوب؛ یا محدودکردن دامنهٔ MVP تا پاسخ Legal | Product/PO + مشاور حقوقی بیرونی | پیش از G4/Soft Launch؛ وابسته به `G0-OD-01` و انتخاب/بودجهٔ مشاور | **باز — اقدام بیرونی (مشاوره انجام نشده)؛ ادامهٔ کارهای غیروابسته** | [`legal-gate-brief`](../compliance/legal-gate-brief.md) · [`g0 §۴`](../discovery/g0-decision-pack.md) |
| `G0-OD-07` | PSP/Escrow و ارائه‌دهندهٔ پرداخت (ADR-007) | **روش انتخاب‌شده کاربر (۲۰۲۶-۱۲-۲۶):** ارزیابی موازی هر دو گزینه + درخواست Sandbox/نرخ‌نامه از ≥۲ ارائه‌دهنده و تکمیل ماتریس وزن‌دار پیش از فاز ۶/MVP-1. گزینه‌ها: ۱) PSP بین‌المللی با Hosted Checkout (کاندیداهای بررسی: Stripe، Adyen — بدون تأیید/قرارداد) + Escrow جدا؛ ۲) PSP محلی/منطقه‌ای (کاندیداهای بررسی: Mollie، Adyen، Airwallex و...) + Escrow/بانک دستی | Tech Lead/Backend + مالی/حقوقی | پیش از فاز ۶/MVP-1؛ MVP-0 حوالهٔ دستی از قبل تأیید شده؛ وابسته به Sandbox/نرخ‌نامه/قرارداد بیرونی | **باز — روش ثبت شد؛ نیازمند Sandbox/نرخ‌نامه و انتخاب نهایی** | [`ADR-007`](../adr/ADR-007-payments.md) · [`g0 §۲.۵`](../discovery/g0-decision-pack.md) |
| `G0-OD-08` | قرارداد تأمین داده و برنامهٔ عکاسی/مجوز رسانه (ADR-011) | **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** تعویق برنامهٔ دقیق تا امضای قرارداد تأمین‌کننده/عکاس؛ برنامهٔ پیشنهادی ثبت‌شده برای مرجع: ۳ برند × ۸–۱۰ مدل و ~۵۰ Trim؛ ۱۵ Trim عکاسی اختصاصی (≥۸ فریم؛ حداقل Hero ≥۱۶۰۰px طبق انتخاب کاربر، پیشنهاد g0: ≥۲۰۰۰px) و ۳۵ Trim با مجوز کتبی/Press یا الحاق به عکاسی؛ هیچ تصویری بدون ثبت مجوز منتشر نشود | PO/Data + تأمین‌کننده و عکاس | پیش از MVP-0/ورود دادهٔ واقعی؛ وابسته به `G0-OD-09` و قرارداد بیرونی | **باز — تعویق برنامه تا قرارداد تأمین‌کننده/عکاس** | [`ADR-011`](../adr/ADR-011-media-licensing.md) · [`g0 §۲.۶`](../discovery/g0-decision-pack.md) · [`media-licensing`](../data/media-licensing.md) · [`VELORA-03`](../analysis/VELORA-03-Vehicle-Data-Intake.md) |
| `G0-OD-09` | ورود دادهٔ واقعی، ≥۵۰ Trim Verified و رجیستر مجوز | ۱) ورود داده از CSV/JSON با pipeline موجود، تأیید ویراستار دوم، تکمیل رجیستر مجوز و رسیدن به ≥۵۰ Trim Verified پیش از Soft Launch (پیشنهاد)؛ ۲) دامنه/زمان‌بندی دیگر | PO/Data + ویراستار دوم | پیش از Soft Launch/بستن داده G0؛ وابسته به `G0-OD-08` | باز — دادهٔ فعلی نمونه است (۲۹ خودرو/۱۳ برند) و مجوز نهایی ثبت نشده | [`g0 §۱ و §۲.۶`](../discovery/g0-decision-pack.md) · [`readiness`](../data/readiness.md) · [`media-licensing`](../data/media-licensing.md) · [`kpi.md`](../discovery/kpi.md) |
| `G0-OD-10` | ابر/ریجن و اعمال IaC در staging | ۱) AWS `eu-central-1` (فرانکفورت) + CloudFront `PriceClass_100` + Terraform موجود (پیشنهاد)؛ ۲) ارائه‌دهنده/ریجن دیگر؛ اقدامات لازم: تأیید حساب/بودجه، apply در staging و تأیید runtime واقعی EFS/KMS (UID 1654/TLS)، S3/CloudFront/IAM، ElastiCache Redis، RDS/PITR و OTel collector | Tech Lead/DevOps + مالی | پیش از G1/استقرار staging؛ وابسته به `G0-OD-03` | باز — تصمیم کاربر + اقدام ابری (apply انجام نشده) | [`ADR-009`](../adr/ADR-009-hosting-budget.md) · [`g0 §۳`](../discovery/g0-decision-pack.md) · [`cloud-deploy`](../operations/runbooks/cloud-deploy.md) · [`g1-readiness`](../dod/g1-readiness.md) |
| `G0-OD-11` | تعویق رسمی 3D/AI/LLM (ADR-010/ADR-011) | ۱) تعویق تا پس از MVP و بازکردن در C5/C6 فقط با تحقق گیت‌های ADR/داده/مجوز/بودجه/ارزیابی/fallback/kill-switch (پیشنهاد)؛ ۲) فعال‌سازی محدود زودتر با همان گیت‌ها | Product/PO + Tech Lead | پیش از بستن G0 | باز — تصمیم کاربر (تعویق 3D/AI در `decisions.md` رسماً ثبت نشده) | [`ADR-010`](../adr/ADR-010-llm-provider.md) · [`ADR-011`](../adr/ADR-011-media-licensing.md) · [`decisions.md`](../discovery/decisions.md) |

## ۴. جزئیات گزینه‌های کلیدی (بدون تغییر نسبت به اسناد مرجع)

### ۴.۱. زمان Soft Launch — `G0-OD-02` (تأییدشده: گزینه A)

> **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** گزینهٔ **A — ۱۶ هفته از بستن G0/G1** ثبت شد؛ هیچ تاریخ
> تقویمی قطعی اعلام نمی‌شود و وابستگی به `G0-OD-04`، `G0-OD-06` و `G0-OD-08` باقی است.

| گزینه | زمان از بستن G0/G1 | مفروضات | ارزیابی |
|---|---|---|---|
| A — واقع‌بینانه (پیشنهاد) | ۱۶ هفته | فاز ۲–۳ (~۶ هفته) + فاز ۴ (~۴ هفته) + MVP-0 (~۶ هفته) با تیم ۴ نفره و موازی‌سازی فاز ۱ | تعادل دامنه/ریسک |
| B — فشرده | ۱۲ هفته | محدودکردن دامنه به کاتالوگ + درخواست + پیش‌فاکتور دستی | ریسک بالا برای تیم ۴ نفره و ورودی حقوقی/داده |
| C — محافظه‌کارانه | ۲۴ هفته | تأخیر داده/حقوقی/PSP و تعطیلات | ریسک از دست دادن پنجرهٔ بازار |

### ۴.۲. پله‌های بودجهٔ ماهانه — `G0-OD-03`

> **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** عدد سقف پس از Pricing Calculator رسمی AWS تعیین می‌شود؛
> تا آن زمان فقط Staging (~۱۱۰–۱۸۰ دلار) فعال باشد و dev روی compose محلی بماند. این قلم
> همچنان «باز» است.

برآورد AWS `eu-central-1`، on-demand و بدون WAF/مانیتورینگ SaaS/ایمیل تراکنشی/حقوقی/PSP/عکاسی/مالیات؛ تخمین مهندسی و نیازمند Pricing Calculator رسمی:

| پله | ترکیب | تخمین ماهانه (USD) |
|---|---|---:|
| پایه/آزمایشی (dev) | ۱ API + ۱ Web Fargate، RDS `db.t4g.micro` تک‌AZ، Redis ۱ نود، ۱ NAT، ALB، S3/CloudFront کم‌ترافیک | ۷۰–۱۲۰ |
| Staging (پیشنهادی برای MVP) | مشابه بالا با `db.t4g.micro`، بکاپ ۷ روز، مسیر `staging.` | ۱۱۰–۱۸۰ |
| Production HA (پیشنهاد Soft Launch) | ۲ API + ۲ Web، RDS `db.t4g.small` Multi-AZ + ۱۴ روز بکاپ، Redis ۲ نود، ۲ NAT، ALB، CloudFront `PriceClass_100`، Secrets Manager، Container Insights | ۲۸۰–۵۰۰ |

پیشنهاد: سقف ماهانهٔ زیرساخت MVP ≤۵۰۰ دلار آمریکا (Production HA + Staging)؛ تا قبل از Soft Launch فقط Staging فعال باشد.

### ۴.۳. RACI تیم ۴ نفره — `G0-OD-04` (تأییدشده ۲۰۲۶-۱۲-۲۶)

> **تأیید کاربر (۲۰۲۶-۱۲-۲۶):** RACI پیشنهادی §۲.۴ تأیید شد؛ مالکین جدول/تصمیم‌های باز بر
> مبنای همین نقش‌ها نهایی شده‌اند.

| نقش | مسئولیت اصلی | جایگزین/Bus Factor |
|---|---|---|
| Product/PO + Data & Content | نیازمندی، KPI، هماهنگی حقوقی/تأمین‌کننده، ورود و تأیید داده/مجوز | مستندسازی تصمیم‌ها در `decisions.md` |
| Tech Lead / Backend | معماری ماژولار، دامنه/DB/امنیت، بازبینی کد، ADR | Backend دوم در صورت افزودن نیرو |
| Frontend / Full-stack | React/TS، SSR/SSG، Design System، RTL/LTR، a11y | مستندات کامپوننت |
| QA / DevOps / Platform | CI/CD، IaC، تست‌ها، پایش، انتشار، امنیت عملیاتی | Runbookها + CI به‌عنوان منبع حقیقت |
| خارج از تیم | مشاور حقوقی US/EU، حسابدار/مالیات، عکاس/ویراستار، PSP/Escrow، پشتیبانی Helpdesk | قرارداد/NDA/توافق‌نامه سطح خدمات |

### ۴.۴. اهداف پیشنهادی KPI — `G0-OD-05` (تعویق به پس از دادهٔ واقعی/Soft Launch)

> **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** اهداف زیر فقط **مقدماتی** می‌مانند و پس از ورود دادهٔ واقعی و
> ۹۰ روز Soft Launch بازنگری/تثبیت می‌شوند؛ تا آن زمان هیچ عددی تعهد رسمی نیست.

جدول کامل و تعریف‌های عملیاتی در [`kpi.md`](../discovery/kpi.md) است. خلاصهٔ اهداف ۹۰ روزهٔ MVP-0: ≥۳۰ لید واجد شرایط، ≥۱۲ پیش‌فاکتور، ≥۳ سفارش/بیعانه، نرخ ثبت درخواست ≥۱.۵٪، میانهٔ زمان تا پیش‌فاکتور ≤۲ روز کاری، تبدیل پیش‌فاکتور→سفارش ≥۱۵٪، NPS ≥۴۰ (≥۱۰ پاسخ)، ≥۵۰ Trim Verified، P95 جستجو <۳۰۰ms، LCP موبایل ≤۲.۵s، Lighthouse A11y/SEO ≥۹۵.

### ۴.۵. ماتریس ارزیابی PSP/Escrow — `G0-OD-07`

> **انتخاب کاربر (۲۰۲۶-۱۲-۲۶):** ارزیابی موازی هر دو گزینه + درخواست Sandbox/نرخ‌نامه از
> حداقل دو ارائه‌دهنده و تکمیل ماتریس وزن‌دار پیش از فاز ۶/MVP-1. هیچ ارائه‌دهنده‌ای هنوز
> تأیید/قرارداد نشده است.

وزن‌های پیشنهادی: پوشش US+EU/USD (۲۰٪)، Hosted Checkout/no card data (۱۵٪)، Escrow/بیعانه/استرداد (۲۰٪)، Webhook امضاشده/Idempotency/Replay (۱۵٪)، تطبیق و گزارش (۱۰٪)، هزینه/زمان ادغام (۱۰٪)، SLA/پشتیبانی/مجوز/تحریم (۱۰٪). پرکردن ماتریس نیازمند دریافت Sandbox و نرخ‌نامه از حداقل دو ارائه‌دهنده است؛ هیچ ارائه‌دهنده‌ای در این سند تأییدنشده است.

## ۵. تصمیم‌های بسته/تأییدشدهٔ G0 (زمینه)

این موارد قبلاً ثبت شده‌اند و در جدول باز نیستند؛ جزئیات در [`decisions.md`](../discovery/decisions.md) و ADRهای مربوط است:

| موضوع | وضعیت ثبت‌شده | مرجع |
|---|---|---|
| زمان Soft Launch (`G0-OD-02`) | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): گزینه A — ۱۶ هفته از بستن G0/G1؛ بدون تاریخ تقویمی قطعی؛ بودجه/ریجن همچنان باز (`G0-OD-03`/`G0-OD-10`) | [`ADR-009`](../adr/ADR-009-hosting-budget.md) · [`g0 §۲.۲`](../discovery/g0-decision-pack.md) |
| RACI تیم ۴ نفره (`G0-OD-04`) | تأیید کاربر (۲۰۲۶-۱۲-۲۶): RACI پیشنهادی §۲.۴ (Product/PO + Data & Content؛ Tech Lead/Backend؛ Frontend/Full-stack؛ QA/DevOps/Platform + نقش‌های بیرونی) | [`g0 §۲.۴`](../discovery/g0-decision-pack.md) · [`decisions.md`](../discovery/decisions.md) |
| نو یا کارکرده | فقط نو برای MVP-0/1 | [`ADR-014`](../adr/ADR-014-new-vs-used.md) |
| بازار و ارز پایه | US+EU با قیمت‌گذاری USD (کشور/ایالت عملیاتی: `G0-OD-01`) | [`ADR-008`](../adr/ADR-008-market-currency.md) · [`market-selection`](../discovery/market-selection.md) |
| مدل فروش و موجودی | Direct Sales + مالکیت موجودی | [`ADR-006`](../adr/ADR-006-domain-ownership.md) |
| رویکرد داده/رسانه | CSV/JSON + pipeline داخلی + عکاسی اختصاصی + ≥۸ تصویر/≥۱۶۰۰px + ثبت مجوز + ~۵۰ Trim Verified (اجرا/قرارداد: `G0-OD-08` و `G0-OD-09`) | [`ADR-011`](../adr/ADR-011-media-licensing.md) · [`VELORA-03`](../analysis/VELORA-03-Vehicle-Data-Intake.md) |
| MVP-0/MVP-1 و معیار خروج | تأییدشده | [`ADR-018`](../adr/ADR-018-mvp-split.md) |
| معماری | Modular Monolith سه‌ردیفه (تعویق 3D/AI: `G0-OD-11`) | [`ADR-013`](../adr/ADR-013-modular-monolith.md) · [`decisions.md`](../discovery/decisions.md) |
| SEO/SSR | گزینه A: React Router + Prerender ایستا | [`ADR-003`](../adr/ADR-003-seo-ssr.md) |
| BFF ادمین | BFF `admin.*` + Host-only + MFA | [`ADR-004`](../adr/ADR-004-session-boundaries.md) |
| Search/Reporting Read Model | Read Model مستقل | [`ADR-016`](../adr/ADR-016-search-reporting-read-models.md) |
| مدل تیم | تیم ۴ نفره (RACI: `G0-OD-04`) | [`g0 §۲.۴`](../discovery/g0-decision-pack.md) |
| پرداخت MVP-0 | حوالهٔ بانکی دستی + اثبات + تأیید مالی (PSP/Escrow: `G0-OD-07`) | [`ADR-007`](../adr/ADR-007-payments.md) |
| الزام IaC/Secret Manager | انتخاب Terraform/Pulumi + Secret Manager؛ region/بودجه/apply: `G0-OD-10` | [`ADR-009`](../adr/ADR-009-hosting-budget.md) |

## ۶. خارج از دامنهٔ این رجیستر (پیگیری در اسناد دیگر)

- **اجرای G1/زیرساخت واقعی:** `docker compose up`، CI روی `HEAD` فعلی (آخرین CI سبز مستند `c5f12d2` است و `HEAD` تأییدنشده)، جاب `e2e` روی GitHub، Terraform apply، PITR/restore drill، SMTP واقعی/SPF/DKIM/DMARC، S3 واقعی/CloudFront و DAST/ZAP روی staging → [`g1-readiness.md`](../dod/g1-readiness.md) و [`tech-debt.md`](../engineering/tech-debt.md).
- **شکاف‌های محصولی/امنیتی باز:** مصرف Feature Flags در UI، اعمال پرچم‌های Content، UI/SEO/آفلاین Content، مصرف placeholder/accent مدیا، شکاف‌های RBAC/StepUp/AdminBff و قابلیت‌های 6C گیت‌دار → [`permission-matrix.md`](../security/permission-matrix.md)، [`reality-matrix.md`](../roadmap/reality-matrix.md) و [`premium-web-experience-master-roadmap.md`](../roadmap/premium-web-experience-master-roadmap.md).
- **تصمیم‌های باز فنی/امنیتی پس از G0** (مثل محدودکردن wildcard `SalesManager`، سیاست `isStaff` و allowlist نقش‌ها) در رجیستر تصمیم‌های مهندسی جداگانه یا ADR آینده ثبت شوند؛ در این رجیستر فقط به‌عنوان وابستگی/شکاف پیوند داده می‌شوند.

## ۷. پیوندهای مرتبط

- [`docs/discovery/decisions.md`](../discovery/decisions.md) — تصمیم‌های ثبت‌شده و انتخاب‌های کاربر
- [`docs/discovery/g0-decision-pack.md`](../discovery/g0-decision-pack.md) — بستهٔ اجرایی و چک‌لیست G0
- [`docs/discovery/kpi.md`](../discovery/kpi.md) — KPI پیشنهادی
- [`docs/roadmap/development-plan.md`](../roadmap/development-plan.md) — نقشه‌راه زمانی G0/G1/فازها
- [`docs/dod/g1-readiness.md`](../dod/g1-readiness.md) — آمادگی واقعی G1
- [`docs/engineering/tech-debt.md`](../engineering/tech-debt.md) — بدهی‌های فنی
- [`docs/security/permission-matrix.md`](../security/permission-matrix.md) — ماتریس مجوز هم‌تراز با کد
- [`docs/quality/README.md`](../quality/README.md) — ساختار Quality Report
