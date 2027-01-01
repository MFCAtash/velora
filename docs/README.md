# VELORA Documentation / مستندات VELORA

<div align="center">

<img loading="eager" fetchpriority="high" decoding="async" src="covers/velora-home-showcase.webp" alt="VELORA Persian-first home page on desktop and mobile" width="100%">

</div>

## English

| Document | Description |
|---|---|
| [Roadmap v4.2](roadmap/VELORA-Roadmap-v4.2.txt) | Product, architecture and phase reference (revised) |
| [Premium Web Experience analysis and upgrade](roadmap/premium-web-experience-upgrade.md) | Analysis of the 127 capabilities in the Premium Web Experience document, VELORA mapping, prioritised catalogue, additional ideas and E0–E9 roadmap |
| [Master development and visual roadmap](roadmap/premium-web-experience-master-roadmap.md) | Executable F0–F7 roadmap based on 127 capabilities + 20 ideas: MVP+, full allocation matrix, architecture/API, quality, risk and delivery sequence |
| [Premium Web Experience implementation guide](roadmap/premium-web-experience-implementation-guide.md) | Technical implementation details: architecture, shared patterns, F0–F7 phases, engineering actions and tests for all sections and 20 ideas, data/API/security |
| [Project analysis](analysis/VELORA-01-Project-Analysis.md) | Structural weaknesses of the first version and corrections |
| [Phase 0 and 1 playbook](analysis/VELORA-02-Phase-0-1-Playbook.md) | Scaffold details and work order |
| [ADRs](adr/README.md) | Architecture decisions and their status |
| [Definition of Done](definition-of-done.md) | Done criteria for a PR, capability and phase |
| [Risk Register](risk-register.md) | Risks, owners, mitigations and triggers |
| [Search PoC](poc/search-poc.md) | Execution plan for search-engine selection |
| [SEO/SSR PoC](poc/seo-ssr-poc.md) | Execution plan for frontend architecture selection |
| [Data guide](../data/README.md) | Intake template, validation and seed pipeline |
| [Brand identity and logo](brand/logo.md) | Concepts A–E, interactive VELORA mark, assets and brand rules |
| [Brand asset usage guide](brand/usage-guide.md) | Choosing lockup/monogram/favicon/watermark for product, print and email; transactional email template, print system, exhibition kit (QR label/business card/envelope) and Brand Playground |
| [Document print system](brand/print.md) | Brochure, inspection report, A4 letterhead and exhibition kit print architecture (A5 vehicle QR label, 85×48 mm business card, A4 envelope): `printDocument`, `@page` A4/named `label`/`card`, page separation, single-colour letterhead, watermark, inline QR, Brand Playground and tests |
| [Brand book](brand/brand-book.md) | Executive summary of visual identity, usage and undelivered scope |
| [Colour themes](brand/themes.md) | Catalogue of 42 themes (23 earlier + 14 dark + 5 light), 7 light recipes, surface finish/halo/angle controls, automatic system theme and Theme Studio |
| [Quality gates](security/quality-gates.md) | Test coverage gate, security headers and DAST-lite |
| [Frontend quality](engineering/frontend-quality.md) | Storybook, visual regression, axe, View Transitions, PWA/offline and print tests |
| [G0 decision pack](discovery/g0-decision-pack.md) | Options, numerical recommendations and dependencies of open G0 decisions |
| [G0 open decisions register](governance/open-decisions.md) | Live log of 11 open G0 decisions with options, proposed owners, deadlines, dependencies, status and references |
| [Step 1 closeout report](governance/step1-closeout-report.md) | Explicit separation of implemented/locally verified/partial/unverified/blocked outputs for F0 and governance |
| [Legal Gate brief](compliance/legal-gate-brief.md) | Ready questions for US/EU legal counsel (consultation not yet performed) |
| [Media licensing register](data/media-licensing.md) | Template for recording image/video licences and data SLAs |
| [IaC (Terraform)](../infra/README.md) | Proposed AWS infrastructure, validation runs and limitations |

### Documentation rules

- Every irreversible decision → a new ADR (from `adr/template.md`).
- Every phase → update DoD, Risk Register and numerical exit criteria.
- Code documentation (OpenAPI, XML Doc on public surfaces) is part of DoD.
- Historical analysis documents are not deleted; new versions are added alongside them.

---

## فارسی

| سند | توضیح |
|---|---|
| [نقشه راه v4.2](roadmap/VELORA-Roadmap-v4.2.txt) | سند مرجع محصول، معماری و فازبندی (اصلاح‌شده) |
| [تحلیل و ارتقای تجربه‌ی وب پریمیوم](roadmap/premium-web-experience-upgrade.md) | تحلیل ۱۲۷ قابلیت سند Premium Web Experience، تطبیق با VELORA، کاتالوگ اولویت‌دار، ایده‌های تکمیلی و نقشه راه E0–E9 |
| [نقشه راه جامع توسعه و زیباسازی](roadmap/premium-web-experience-master-roadmap.md) | نقشه راه اجرایی F0–F7 بر مبنای ۱۲۷ قابلیت + ۲۰ ایده: MVP+، ماتریس کامل تخصیص، معماری/API، کیفیت، ریسک و توالی اجرا |
| [راهنمای پیاده‌سازی تجربه‌ی وب پریمیوم](roadmap/premium-web-experience-implementation-guide.md) | جزئیات فنی پیاده‌سازی: معماری، الگوهای مشترک، فاز F0–F7، اقدام فنی و تست همه‌ی بخش‌های الف/ب/و/ح و ۲۰ ایده، داده/API/امنیت |
| [تحلیل پروژه](analysis/VELORA-01-Project-Analysis.md) | ضعف‌های ساختاری نسخه‌ی اول و اصلاحات |
| [پلی‌بوک فاز ۰ و ۱](analysis/VELORA-02-Phase-0-1-Playbook.md) | جزئیات اسکافولد و ترتیب کار |
| [ADRها](adr/README.md) | تصمیم‌های معماری و وضعیت آن‌ها |
| [Definition of Done](definition-of-done.md) | معیار تمام‌شدن PR، قابلیت و فاز |
| [Risk Register](risk-register.md) | ریسک‌ها، مالک، Mitigation و Trigger |
| [PoC جستجو](poc/search-poc.md) | برنامه‌ی اجرایی انتخاب موتور جستجو |
| [PoC SEO/SSR](poc/seo-ssr-poc.md) | برنامه‌ی اجرایی انتخاب معماری فرانت |
| [راهنمای داده](../data/README.md) | قالب ورودی، اعتبارسنجی و Seed |
| [هویت بصری و لوگو](brand/logo.md) | کانسپت‌های A–E، نشان تعاملی VELORA، دارایی‌ها و قواعد برند |
| [راهنمای کاربرد دارایی‌های برند](brand/usage-guide.md) | انتخاب لاک‌آپ/مونوگرام/فاوآیکن/واترمارک برای محصول، چاپ و ایمیل، قالب ایمیل تراکنشی، سیستم چاپ، کیت نمایشگاهی (برچسب QR/کارت ویزیت/پاکت‌نامه) و Brand Playground |
| [سیستم چاپ اسناد](brand/print.md) | معماری چاپ بروشور، گزارش بازرسی، سربرگ A4 و کیت نمایشگاهی (برچسب QR خودرو A5، کارت ویزیت ۸۵×۴۸mm، پاکت‌نامه A4): `printDocument`، `@page` A4/نام‌دار `label`/`card`، جداسازی برگه، سربرگ تک‌رنگ، واترمارک، QR درون‌خطی، Brand Playground و تست‌ها |
| [کتاب برند](brand/brand-book.md) | خلاصهٔ اجرایی هویت بصری، کاربرد و محدوده‌های تحویل‌نشده |
| [تم‌های رنگ](brand/themes.md) | کاتالوگ ۴۲ تم (۲۳ تم قبلی + ۱۴ تیره + ۵ روشن)، ۷ Light Recipe، کنترل‌های جلای سطح/هاله/زاویه، تم خودکار سیستم و Theme Studio |
| [گیت‌های کیفیت](security/quality-gates.md) | گیت پوشش تست، هدرهای امنیتی و DAST-lite |
| [کیفیت فرانت‌اند](engineering/frontend-quality.md) | Storybook، Visual Regression، axe، View Transitions، PWA/آفلاین و تست‌های چاپ |
| [بسته‌ی تصمیم‌های G0](discovery/g0-decision-pack.md) | گزینه‌ها، پیشنهاد عددی و وابستگی‌های تصمیم‌های باز G0 |
| [رجیستر تصمیم‌های باز G0](governance/open-decisions.md) | لاگ زندهٔ ۱۱ تصمیم باز G0 با گزینه‌ها، مالک پیشنهادی، موعد، وابستگی، وضعیت و مرجع |
| [گزارش بستن Step 1](governance/step1-closeout-report.md) | تفکیک صریح پیاده‌شده/تأیید محلی/جزئی/تأییدنشده/مسدود برای خروجی‌های F0 و حاکمیت |
| [بریف Legal Gate](compliance/legal-gate-brief.md) | پرسش‌های آماده برای مشاور حقوقی US/EU (مشاوره انجام نشده) |
| [رجیستر مجوز رسانه](data/media-licensing.md) | قالب ثبت مجوز تصاویر/ویدئو و SLA داده |
| [IaC (Terraform)](../infra/README.md) | زیرساخت AWS پیشنهادی، اجرای validate و محدودیت‌ها |

### قواعد مستندسازی

- هر تصمیم برگشت‌ناپذیر → ADR جدید (از `adr/template.md`).
- هر فاز → به‌روزرسانی DoD، Risk Register و معیار خروج عددی.
- مستندات کد (OpenAPI، XML Doc در نقاط عمومی) بخشی از DoD است.
- اسناد تحلیلی تاریخی حذف نمی‌شوند؛ نسخه‌ی جدید در کنار آن‌ها اضافه می‌شود.
