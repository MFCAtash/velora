# مستندات VELORA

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

## قواعد مستندسازی

- هر تصمیم برگشت‌ناپذیر → ADR جدید (از `adr/template.md`).
- هر فاز → به‌روزرسانی DoD، Risk Register و معیار خروج عددی.
- مستندات کد (OpenAPI، XML Doc در نقاط عمومی) بخشی از DoD است.
- اسناد تحلیلی تاریخی حذف نمی‌شوند؛ نسخه‌ی جدید در کنار آن‌ها اضافه می‌شود.
